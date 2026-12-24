// server/middleware/auth.js
const jwt = require('jsonwebtoken');
const db = require('../config/db');

const crypto = require('crypto');

// The signing secret must come from the environment. A built-in default would let anyone who
// has read the source forge a super admin token.
function resolveSecret() {
  if (process.env.JWT_SECRET) return process.env.JWT_SECRET;
  if (process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET is not set. Set it to a long random value before starting the server in production.');
  }
  console.warn('[Auth] JWT_SECRET is not set: using a random secret, so logins end when the server restarts.');
  return crypto.randomBytes(48).toString('hex');
}

const JWT_SECRET = resolveSecret();

function generateToken(payload) {
  return jwt.sign(payload, JWT_SECRET, { algorithm: 'HS256', expiresIn: '7d' });
}

async function verifyToken(req, res, next) {
  const authHeader = req.headers['authorization'] || req.headers['x-access-token'];
  req.user = null;
  req.authError = null;
  if (!authHeader) return next();

  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : authHeader.trim();

  // A bad token doesn't stop public pages from loading: req.user stays empty, and the routes that
  // need a login answer 401 with the reason below.
  try {
    const decoded = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] });
    // Refresh user's is_super status from DB
    const admin = await db.fetch('SELECT id, username, name, email, is_super FROM admins WHERE id = ?', [decoded.id]);
    if (admin) {
      // Role is read fresh from the database on every request, so a demoted admin loses access at once.
      const isSuper = Number(admin.is_super) === 1;
      req.user = {
        id: admin.id,
        username: admin.username,
        name: admin.name || null,
        email: admin.email || null,
        is_super: isSuper,
        role: isSuper ? 'super_admin' : 'arbiter',
      };
    } else {
      req.authError = 'This account no longer exists';
    }
  } catch (err) {
    req.authError = err.name === 'TokenExpiredError' ? 'Your login has expired. Log in again.' : 'Invalid token';
  }
  next();
}

// 401 for a request with no usable login, saying whether the token was missing or bad.
function unauthorized(req, res) {
  return res.status(401).json({ error: req.authError ? `Unauthorized: ${req.authError}` : 'Unauthorized: Authentication required' });
}

function requireLogin(req, res, next) {
  if (!req.user || !req.user.id) return unauthorized(req, res);
  next();
}

function requireSuperAdmin(req, res, next) {
  if (!req.user || !req.user.id) return unauthorized(req, res);
  if (!req.user.is_super) {
    return res.status(403).json({ error: 'Forbidden: Super Admin access required' });
  }
  next();
}

async function canManageTournament(adminId, tournamentId) {
  if (!adminId) return false;
  const admin = await db.fetch('SELECT is_super FROM admins WHERE id = ?', [adminId]);
  if (admin && Number(admin.is_super) === 1) return true;

  const t = await db.fetch('SELECT admin_id FROM tournaments WHERE id = ?', [tournamentId]);
  if (t && Number(t.admin_id) === Number(adminId)) return true;

  const assigned = await db.fetch(
    'SELECT id FROM tournament_admins WHERE tournament_id = ? AND admin_id = ?',
    [tournamentId, adminId]
  );
  return !!assigned;
}

// The tournament a request really touches, read from the pairing, round or player it names.
// Returns { ids: [tournament ids found], missing: 'message' }.
async function resourceTournaments(req) {
  const ids = [];
  const pick = (...keys) => {
    for (const k of keys) {
      const v = (req.params && req.params[k]) ?? (req.body && req.body[k]) ?? (req.query && req.query[k]);
      if (v !== undefined && v !== null && v !== '') return v;
    }
    return null;
  };

  const pairingId = pick('pairing_id');
  if (pairingId) {
    const row = await db.fetch(
      'SELECT r.tournament_id FROM pairings p JOIN rounds r ON p.round_id = r.id WHERE p.id = ?',
      [pairingId]
    );
    if (!row) return { ids, missing: 'Pairing not found' };
    ids.push(Number(row.tournament_id));
  }

  const roundId = pick('round_id');
  if (roundId) {
    const row = await db.fetch('SELECT tournament_id FROM rounds WHERE id = ?', [roundId]);
    if (!row) return { ids, missing: 'Round not found' };
    ids.push(Number(row.tournament_id));
  }

  if ((req.baseUrl || '').endsWith('/players')) {
    const playerId = pick('id');
    if (playerId) {
      const row = await db.fetch('SELECT tournament_id FROM players WHERE id = ?', [playerId]);
      if (!row) return { ids, missing: 'Player not found' };
      ids.push(Number(row.tournament_id));
    }
  }
  return { ids };
}

async function requireTournamentAdmin(req, res, next) {
  if (!req.user || !req.user.id) return unauthorized(req, res);

  try {
    const claimed = req.params.tournament_id || req.body.tournament_id || req.query.tournament_id;
    const { ids, missing } = await resourceTournaments(req);
    if (missing) return res.status(404).json({ error: missing });

    // Everything named in the request has to belong to one tournament, and to the one claimed.
    // Otherwise an arbiter could name their own tournament and change another one's data.
    const all = claimed ? [Number(claimed), ...ids] : ids;
    if (all.some((id) => id !== all[0])) {
      return res.status(400).json({ error: 'That item belongs to a different tournament' });
    }

    const tournamentId = all[0];
    if (!tournamentId) {
      return res.status(400).json({ error: 'tournament_id is required' });
    }
    req.tournamentId = tournamentId;

    if (req.user.is_super) return next();

    const canManage = await canManageTournament(req.user.id, tournamentId);
    if (!canManage) {
      return res.status(403).json({ error: 'Forbidden: You are not assigned to manage this tournament' });
    }
    return next();
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  JWT_SECRET,
  generateToken,
  verifyToken,
  requireLogin,
  requireSuperAdmin,
  canManageTournament,
  requireTournamentAdmin,
};
