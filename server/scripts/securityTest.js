// server/scripts/securityTest.js
//
// Automated checks for every security measure in the API (Labs 5 and 6):
// HTTPS and the HTTP redirect, Helmet headers, CORS allowlist, input sanitising and injection,
// tokens (missing, bad, expired, forged), sign-up and login, role-based access, and the login
// rate limit.
//
//   npm run test:security                        run the checks
//   npm run test:security -- --report ../docs/security-test-results.md
//                                                also write the results as a Markdown table
//
// It starts its own server on SQLite (NODE_ENV=test) with a fresh self-signed certificate, so it
// doesn't touch a running server. Needs the openssl command for the certificate.

const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const https = require('https');
const crypto = require('crypto');

process.env.NODE_ENV = 'test';
process.env.PORT = process.env.SEC_HTTP_PORT || '5102';
process.env.HTTPS_PORT = process.env.SEC_HTTPS_PORT || '5543';
process.env.JWT_SECRET = crypto.randomBytes(32).toString('hex');
delete process.env.CLIENT_URL;
delete process.env.TRUST_PROXY;
delete process.env.FORCE_HTTPS;

const makeCert = require('./makeCert');
const certDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rosetta-cert-'));
const { keyFile, certFile } = makeCert(certDir, { quiet: true });
process.env.SSL_KEY_FILE = keyFile;
process.env.SSL_CERT_FILE = certFile;

const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const db = require('../config/db');
const { startServer } = require('../server');

const HTTP_PORT = Number(process.env.PORT);
const HTTPS_PORT = Number(process.env.HTTPS_PORT);
const CA = fs.readFileSync(certFile);

// ---- tiny HTTP client --------------------------------------------------------------------------

function call(method, url, { body, token, headers = {}, raw, plain } = {}) {
  const lib = plain ? http : https;
  const port = plain ? HTTP_PORT : HTTPS_PORT;
  const data = raw !== undefined ? raw : body !== undefined ? JSON.stringify(body) : null;
  const h = { ...headers };
  if (data !== null) {
    h['Content-Type'] = h['Content-Type'] || 'application/json';
    h['Content-Length'] = Buffer.byteLength(data);
  }
  if (token) h.Authorization = `Bearer ${token}`;
  return new Promise((resolve, reject) => {
    const req = lib.request(
      { host: 'localhost', port, path: url, method, headers: h, ...(plain ? {} : { ca: CA, servername: 'localhost' }) },
      (res) => {
        let text = '';
        res.on('data', (c) => (text += c));
        res.on('end', () => {
          let json = null;
          try {
            json = JSON.parse(text);
          } catch (e) {
            /* not JSON */
          }
          resolve({ status: res.statusCode, headers: res.headers, json, text });
        });
      }
    );
    req.on('error', reject);
    if (data !== null) req.write(data);
    req.end();
  });
}

// ---- results -----------------------------------------------------------------------------------

const results = [];
function check(area, name, pass, detail) {
  results.push({ area, name, pass: !!pass, detail });
  console.log(`${pass ? '  PASS' : '  FAIL'}  [${area}] ${name}${detail ? `  (${detail})` : ''}`);
}

// ---- the checks --------------------------------------------------------------------------------

async function run() {
  const stamp = Date.now().toString(36);
  const superName = `sec_super_${stamp}`;
  const superPass = crypto.randomBytes(15).toString('base64url');
  await db.query('INSERT INTO admins (username, password_hash, is_super, created_at) VALUES (?, ?, 1, ?)', [
    superName,
    await bcrypt.hash(superPass, 10),
    Math.floor(Date.now() / 1000),
  ]);
  const made = { tournaments: [], admins: [] };

  try {
    // HTTPS ---------------------------------------------------------------------------------------
    let r = await call('GET', '/api/health', { plain: true });
    check('HTTPS', 'HTTP request is redirected to HTTPS', r.status === 308 && r.headers.location === `https://localhost:${HTTPS_PORT}/api/health`, `${r.status} → ${r.headers.location}`);
    r = await call('POST', '/api/auth/login', { plain: true, body: { username: 'x', password: 'y' } });
    check('HTTPS', 'HTTP POST is redirected with 308, which keeps the method and body', r.status === 308, String(r.status));
    r = await call('GET', '/api/health');
    check('HTTPS', 'API answers over HTTPS with a valid certificate for localhost', r.status === 200 && r.json?.status === 'ok', String(r.status));

    // Helmet ----------------------------------------------------------------------------------------
    const hd = r.headers;
    check('Headers', 'Strict-Transport-Security is set', /max-age=31536000/.test(hd['strict-transport-security'] || ''), hd['strict-transport-security']);
    check('Headers', 'Content-Security-Policy blocks everything (JSON API)', /default-src 'none'/.test(hd['content-security-policy'] || ''), hd['content-security-policy']);
    check('Headers', 'X-Content-Type-Options is nosniff', hd['x-content-type-options'] === 'nosniff', hd['x-content-type-options']);
    check('Headers', 'X-Frame-Options is set', !!hd['x-frame-options'], hd['x-frame-options']);
    check('Headers', 'Referrer-Policy is set', !!hd['referrer-policy'], hd['referrer-policy']);
    check('Headers', 'Cross-Origin-Opener-Policy is set', !!hd['cross-origin-opener-policy'], hd['cross-origin-opener-policy']);
    check('Headers', 'X-Powered-By is removed', hd['x-powered-by'] === undefined, hd['x-powered-by'] || 'absent');

    // CORS ------------------------------------------------------------------------------------------
    r = await call('GET', '/api/health', { headers: { Origin: 'http://localhost:3000' } });
    check('CORS', 'Allowed origin (http://localhost:3000) gets Access-Control-Allow-Origin', r.headers['access-control-allow-origin'] === 'http://localhost:3000', r.headers['access-control-allow-origin']);
    r = await call('GET', '/api/health', { headers: { Origin: 'https://evil.example' } });
    check('CORS', 'Unknown origin gets no Access-Control-Allow-Origin', r.headers['access-control-allow-origin'] === undefined, r.headers['access-control-allow-origin'] || 'absent');
    r = await call('OPTIONS', '/api/tournaments', { headers: { Origin: 'https://evil.example', 'Access-Control-Request-Method': 'POST' } });
    check('CORS', 'Preflight from an unknown origin is not allowed', r.headers['access-control-allow-origin'] === undefined, `${r.status}, ${r.headers['access-control-allow-origin'] || 'no allow-origin'}`);

    // Log in as the super admin (one of the 10 logins the rate limit allows) ----------------------
    r = await call('POST', '/api/auth/login', { body: { username: superName, password: superPass } });
    const superToken = r.json?.token;
    check('Auth', 'Super admin logs in and gets a token', r.status === 200 && !!superToken && r.json.user.role === 'super_admin', `${r.status}, role ${r.json?.user?.role}`);

    // Tokens ----------------------------------------------------------------------------------------
    const create = { name: `Sec ${stamp}`, slug: `sec-${stamp}`, type: 'open', time_control: '10+5', rounds_count: 5 };
    r = await call('POST', '/api/tournaments', { body: create });
    check('Tokens', 'No token: protected endpoint answers 401', r.status === 401 && /Authentication required/.test(r.json?.error), `${r.status} ${r.json?.error}`);
    r = await call('POST', '/api/tournaments', { body: create, token: 'not-a-jwt' });
    check('Tokens', 'Malformed token: 401', r.status === 401 && /Invalid token/.test(r.json?.error), `${r.status} ${r.json?.error}`);
    const forged = jwt.sign({ id: 1, username: superName, is_super: true }, 'some-other-secret');
    r = await call('POST', '/api/tournaments', { body: create, token: forged });
    check('Tokens', 'Token signed with another secret (forged super admin): 401', r.status === 401, `${r.status} ${r.json?.error}`);
    const header = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url');
    const payload = Buffer.from(JSON.stringify({ id: 1, is_super: true })).toString('base64url');
    r = await call('POST', '/api/tournaments', { body: create, token: `${header}.${payload}.` });
    check('Tokens', 'Unsigned token (alg "none"): 401', r.status === 401, `${r.status} ${r.json?.error}`);
    const expired = jwt.sign({ id: 1 }, process.env.JWT_SECRET, { expiresIn: -10 });
    r = await call('POST', '/api/tournaments', { body: create, token: expired });
    check('Tokens', 'Expired token: 401 that says it expired', r.status === 401 && /expired/i.test(r.json?.error), `${r.status} ${r.json?.error}`);
    r = await call('GET', '/api/auth/me', { token: superToken });
    check('Tokens', 'Valid token: /auth/me returns the account', r.status === 200 && r.json?.logged_in === true && r.json?.username === superName, String(r.status));
    r = await call('POST', '/api/tournaments', { body: create, token: superToken });
    const tA = r.json?.id;
    check('Tokens', 'Valid super admin token: create tournament 201', r.status === 201 && !!tA, String(r.status));
    if (tA) made.tournaments.push(tA);
    r = await call('POST', '/api/tournaments', { body: { ...create, name: `Sec B ${stamp}`, slug: `sec-b-${stamp}` }, token: superToken });
    const tB = r.json?.id;
    if (tB) made.tournaments.push(tB);

    // Sign-up ---------------------------------------------------------------------------------------
    const email = `Arbiter.${stamp}@Example.com`;
    const password = 'correct-horse-9';
    r = await call('POST', '/api/auth/register', { body: { name: 'Sam Arbiter', email, password, confirm_password: password } });
    const userId = r.json?.user?.id;
    if (userId) made.admins.push(userId);
    check('Sign-up', 'Valid sign-up: 201, role arbiter, email stored in lower case', r.status === 201 && r.json.user.role === 'arbiter' && r.json.user.email === email.toLowerCase(), `${r.status} ${r.json?.user?.role} ${r.json?.user?.email}`);
    check('Sign-up', 'Response has no password or hash', r.text && !/password_hash|correct-horse/.test(r.text));
    const row = userId ? await db.fetch('SELECT password_hash FROM admins WHERE id = ?', [userId]) : null;
    check('Sign-up', 'Password is stored as a bcrypt hash', !!row && /^\$2[aby]\$10\$/.test(row.password_hash) && row.password_hash !== password, row ? row.password_hash.slice(0, 7) + '…' : 'no row');
    r = await call('POST', '/api/auth/register', { body: { name: 'Copy', email: email.toUpperCase(), password } });
    check('Sign-up', 'Same email again (any case): 409', r.status === 409, `${r.status} ${r.json?.error}`);
    r = await call('POST', '/api/auth/register', { body: { name: 'Bad', email: 'not-an-email', password } });
    check('Sign-up', 'Invalid email: 400', r.status === 400 && !!r.json?.errors?.email, `${r.status} ${r.json?.error}`);
    r = await call('POST', '/api/auth/register', { body: { name: 'Short', email: `s.${stamp}@example.com`, password: 'short' } });
    check('Sign-up', 'Password under 8 characters: 400', r.status === 400 && !!r.json?.errors?.password, `${r.status} ${r.json?.error}`);
    r = await call('POST', '/api/auth/register', { body: { email: `n.${stamp}@example.com`, password } });
    check('Sign-up', 'Missing name: 400', r.status === 400 && !!r.json?.errors?.name, `${r.status} ${r.json?.error}`);

    // Login -----------------------------------------------------------------------------------------
    r = await call('POST', '/api/auth/login', { body: { username: email, password } });
    const userToken = r.json?.token;
    check('Login', 'Login with email and password: 200 and a token', r.status === 200 && !!userToken, String(r.status));
    r = await call('POST', '/api/auth/login', { body: { username: email, password: 'wrong-password' } });
    const wrong = r.json?.error;
    check('Login', 'Wrong password: 401', r.status === 401, `${r.status} ${wrong}`);
    r = await call('POST', '/api/auth/login', { body: { username: `nobody.${stamp}@example.com`, password } });
    check('Login', 'Unknown account gets the same answer as a wrong password', r.status === 401 && r.json?.error === wrong, `${r.status} ${r.json?.error}`);

    // Injection and sanitising (some of these use up logins too) ---------------------------------
    r = await call('POST', '/api/auth/login', { body: { username: "' OR '1'='1' -- ", password: "' OR '1'='1" } });
    check('Injection', 'SQL injection in login is just a wrong login: 401', r.status === 401, `${r.status} ${r.json?.error}`);
    r = await call('POST', '/api/auth/login', { body: { username: { $gt: '' }, password: { $gt: '' } } });
    check('Injection', 'Object in place of text (operator injection): 400', r.status === 400, `${r.status} ${r.json?.error}`);
    r = await call('POST', '/api/auth/register', { raw: `{"name":"P","email":"p.${stamp}@example.com","password":"long-enough-1","__proto__":{"is_super":1}}` });
    check('Injection', '__proto__ key (prototype pollution): 400', r.status === 400, `${r.status} ${r.json?.error}`);
    r = await call('POST', '/api/tournaments', { raw: '{"name": "broken', token: superToken });
    check('Injection', 'Broken JSON: 400 without internals', r.status === 400 && /not valid JSON/.test(r.json?.error), `${r.status} ${r.json?.error}`);
    r = await call('POST', '/api/tournaments', { body: { name: 'x'.repeat(200 * 1024) }, token: superToken });
    check('Injection', 'Body over 100 KB: 413', r.status === 413, `${r.status} ${r.json?.error}`);
    r = await call('GET', '/api/players?tournament_id[$gt]=0');
    check('Injection', 'Query-string object (?tournament_id[$gt]=0) is not expanded: 400, no data', r.status === 400 && !Array.isArray(r.json), `${r.status} ${r.json?.error}`);

    const sqlName = "Robert'); DROP TABLE players;--";
    r = await call('POST', '/api/players', { body: { tournament_id: tA, name: sqlName, rating: 1500 }, token: superToken });
    const list = await call('GET', `/api/players?tournament_id=${tA}`);
    check('Injection', 'SQL in a player name is saved as plain text; players table intact', r.status === 201 && list.status === 200 && list.json.some((p) => p.name === sqlName), `${r.status}, list ${list.status}`);
    r = await call('POST', '/api/players', { body: { tournament_id: tA, name: '<script>alert(1)</script>', rating: 1500 }, token: superToken });
    check('Injection', 'HTML in a name comes back as JSON text, not a page', r.status === 201 && /application\/json/.test(r.headers['content-type'] || ''), r.headers['content-type']);
    r = await call('POST', '/api/players', { body: { tournament_id: tA, name: 'Ann\u0000a\u0007', rating: 1500 }, token: superToken });
    check('Injection', 'Control characters are removed (Ann\\0a\\a → Anna)', r.status === 201 && r.json?.name === 'Anna', `${r.status} ${JSON.stringify(r.json?.name)}`);
    r = await call('POST', '/api/players', { body: { tournament_id: tA, name: 'Too strong', rating: 99999 }, token: superToken });
    check('Injection', 'Out-of-range rating: 400', r.status === 400, `${r.status} ${r.json?.error}`);

    // Role-based access ---------------------------------------------------------------------------
    r = await call('POST', '/api/tournaments', { body: { ...create, slug: `sec-c-${stamp}` }, token: userToken });
    check('Roles', 'Arbiter cannot create a tournament: 403', r.status === 403, `${r.status} ${r.json?.error}`);
    r = await call('GET', '/api/admins', { token: userToken });
    check('Roles', 'Arbiter cannot list accounts: 403', r.status === 403, `${r.status} ${r.json?.error}`);
    r = await call('POST', '/api/players', { body: { tournament_id: tA, name: 'Before assignment' }, token: userToken });
    check('Roles', 'New arbiter cannot add players before a super admin gives them a tournament: 403', r.status === 403, `${r.status} ${r.json?.error}`);
    r = await call('POST', '/api/tournaments/assign-admin', { body: { tournament_id: tA, admin_id: userId }, token: userToken });
    check('Roles', 'Arbiter cannot give themselves a tournament: 403', r.status === 403, `${r.status} ${r.json?.error}`);
    r = await call('POST', '/api/tournaments/assign-admin', { body: { tournament_id: tA, admin_id: userId }, token: superToken });
    check('Roles', 'Super admin gives the arbiter tournament A: 200', r.status === 200, String(r.status));
    r = await call('POST', '/api/players', { body: { tournament_id: tA, name: 'After assignment', rating: 1400 }, token: userToken });
    const ownPlayer = r.json?.id;
    check('Roles', 'Arbiter can now add players to tournament A: 201', r.status === 201, `${r.status} ${r.json?.error || ''}`);
    r = await call('POST', '/api/players', { body: { tournament_id: tB, name: 'Other tournament' }, token: userToken });
    check('Roles', 'Arbiter still cannot touch tournament B: 403', r.status === 403, `${r.status} ${r.json?.error}`);
    r = await call('POST', '/api/players', { body: { tournament_id: tB, name: 'B player', rating: 1300 }, token: superToken });
    const bPlayer = r.json?.id;
    r = await call('PUT', `/api/players/${bPlayer}`, { body: { tournament_id: tA, name: 'Hijacked', rating: 1300, active: 1 }, token: userToken });
    check('Roles', 'Arbiter naming tournament A to edit a player of B: 400', r.status === 400, `${r.status} ${r.json?.error}`);
    r = await call('PUT', `/api/players/${ownPlayer}`, { body: { tournament_id: tA, name: 'After assignment', rating: 1450, active: 1 }, token: userToken });
    check('Roles', 'Arbiter can edit a player in their own tournament: 200', r.status === 200, `${r.status} ${r.json?.error || ''}`);
    r = await call('GET', '/api/admins', { token: superToken });
    check('Roles', 'Super admin can list accounts: 200, without password hashes', r.status === 200 && Array.isArray(r.json) && !/password_hash/.test(r.text), String(r.status));

    // Rate limit (last: it uses up the remaining logins from this address) -----------------------
    let hit = 0;
    let last = null;
    for (let i = 1; i <= 12 && !hit; i += 1) {
      last = await call('POST', '/api/auth/login', {
        body: { username: 'rate_test', password: 'bad-password' },
        headers: { 'X-Forwarded-For': `203.0.113.${i}` },
      });
      if (last.status === 429) hit = i;
    }
    check('Rate limit', 'Login is limited to 10 tries per 3 minutes: 429', !!hit, hit ? `429 on try ${hit} of this batch` : 'never 429');
    check('Rate limit', 'A new X-Forwarded-For on every try does not reset the limit', !!hit, 'TRUST_PROXY not set');
    check('Rate limit', '429 says when to try again', !!last?.json?.retryAfterSeconds, `retryAfterSeconds ${last?.json?.retryAfterSeconds}`);
  } finally {
    for (const id of made.tournaments) await db.query('DELETE FROM tournaments WHERE id = ?', [id]).catch(() => {});
    for (const id of made.admins) await db.query('DELETE FROM admins WHERE id = ?', [id]).catch(() => {});
    await db.query('DELETE FROM admins WHERE username = ?', [superName]).catch(() => {});
  }
}

function writeReport(file) {
  const passed = results.filter((r) => r.pass).length;
  const esc = (s) => String(s ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ');
  const lines = [
    '# Security test results',
    '',
    `Run on ${new Date().toISOString().slice(0, 10)} with \`npm run test:security\` (Node ${process.version}, SQLite, HTTPS with a self-signed certificate).`,
    '',
    `**${passed} of ${results.length} checks passed.**`,
    '',
    '| Area | Check | Result | Detail |',
    '|---|---|---|---|',
    ...results.map((r) => `| ${r.area} | ${esc(r.name)} | ${r.pass ? 'Pass' : '**Fail**'} | ${esc(r.detail)} |`),
    '',
  ];
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, lines.join('\n'));
  console.log(`\nWrote ${file}`);
}

(async () => {
  const server = await startServer();
  let code = 0;
  try {
    await run();
  } catch (err) {
    console.error('Security test crashed:', err);
    code = 1;
  }
  const failed = results.filter((r) => !r.pass);
  console.log(`\n${results.length - failed.length} of ${results.length} security checks passed.`);
  if (failed.length) code = 1;
  const at = process.argv.indexOf('--report');
  if (at > -1 && process.argv[at + 1]) writeReport(path.resolve(process.cwd(), process.argv[at + 1]));
  fs.rmSync(certDir, { recursive: true, force: true });
  server.close(() => process.exit(code));
})();
