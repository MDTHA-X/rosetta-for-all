// server/controllers/authController.js
const bcrypt = require('bcryptjs');
const Admin = require('../models/Admin');
const { generateToken } = require('../middleware/auth');
const { checkName, checkEmail, checkUsername, checkPassword, collect, sendFieldErrors } = require('../utils/validation');

// Sign-up is open unless ALLOW_REGISTRATION=0. New accounts are arbiters with no tournaments,
// so they can't change anything until a super admin gives them a tournament.
function registrationOpen() {
  return process.env.ALLOW_REGISTRATION !== '0';
}

// A username made from the email address, for sign-ups that don't choose one.
async function usernameFromEmail(email) {
  const base = (email.split('@')[0].replace(/[^A-Za-z0-9._-]/g, '') || 'user').slice(0, 40).padEnd(3, '0');
  let candidate = base;
  for (let n = 2; await Admin.findByUsername(candidate); n += 1) candidate = `${base}${n}`;
  return candidate;
}

class AuthController {
  static async register(req, res) {
    if (!registrationOpen()) {
      return res.status(403).json({ error: 'Sign-up is closed. Ask a super admin for an account.' });
    }

    const { name, email, username, password, confirm_password } = req.body;
    const errors = collect({
      name: checkName(name),
      email: checkEmail(email),
      username: username ? checkUsername(username) : null,
      password: checkPassword(password),
      confirm_password:
        confirm_password !== undefined && confirm_password !== password ? 'The two passwords don\u2019t match' : null,
    });
    if (errors) return sendFieldErrors(res, errors);

    try {
      const cleanEmail = email.trim().toLowerCase();
      if (await Admin.findByEmail(cleanEmail)) {
        return res.status(409).json({ error: 'An account with this email already exists', errors: { email: 'An account with this email already exists' } });
      }
      let cleanUsername = username ? username.trim() : null;
      if (cleanUsername && (await Admin.findByUsername(cleanUsername))) {
        return res.status(409).json({ error: 'That username is taken', errors: { username: 'That username is taken' } });
      }
      if (!cleanUsername) cleanUsername = await usernameFromEmail(cleanEmail);

      const user = await Admin.create({
        username: cleanUsername,
        name: name.trim(),
        email: cleanEmail,
        password_hash: await bcrypt.hash(password, 10),
        is_super: 0,
      });
      return res.status(201).json({
        success: true,
        message: 'Account created. Log in to continue. A super admin has to give you a tournament before you can manage one.',
        user,
      });
    } catch (err) {
      // Two sign-ups racing for the same email or username end up here.
      if (/unique|duplicate/i.test(err.message)) {
        return res.status(409).json({ error: 'An account with this email or username already exists' });
      }
      console.error('[AuthController.register]', err);
      return res.status(500).json({ error: 'Could not create the account' });
    }
  }

  static async login(req, res) {
    // `username` takes a username or an email address; `email` is accepted too.
    const identifier = req.body.username ?? req.body.email;
    const { password } = req.body;

    if (!identifier || !password) {
      return res.status(400).json({ error: 'Username (or email) and password are required' });
    }
    if (typeof identifier !== 'string' || typeof password !== 'string') {
      return res.status(400).json({ error: 'Username and password must be text' });
    }

    try {
      const admin = await Admin.findForLogin(identifier);
      // Same answer for an unknown account and a wrong password, so logins can't be used to
      // find out which accounts exist.
      if (!admin || !(await bcrypt.compare(password, admin.password_hash))) {
        return res.status(401).json({ error: 'Invalid credentials' });
      }

      const user = Admin.toPublic(admin);
      const token = generateToken({ id: user.id, username: user.username, role: user.role, is_super: user.is_super });
      return res.json({ success: true, token, user });
    } catch (err) {
      console.error('[AuthController.login]', err);
      return res.status(500).json({ error: 'Server error during authentication' });
    }
  }

  static async getCurrentUser(req, res) {
    if (req.user && req.user.id) {
      return res.json({ logged_in: true, ...req.user });
    }
    return res.json({ logged_in: false, ...(req.authError ? { reason: req.authError } : {}) });
  }

  static async logout(req, res) {
    return res.json({ success: true, message: 'Logged out successfully' });
  }

  static async changePassword(req, res) {
    const adminId = req.user.id;
    const { old_password, new_password, confirm_password } = req.body;

    if (!old_password) {
      return res.status(400).json({ error: 'Current password is required' });
    }
    if (!new_password) {
      return res.status(400).json({ error: 'New password cannot be empty' });
    }
    if (String(new_password).length < 8) {
      return res.status(400).json({ error: 'Use at least 8 characters for the new password' });
    }
    if (new_password !== (confirm_password || new_password)) {
      return res.status(400).json({ error: 'New passwords do not match' });
    }

    try {
      const admin = await Admin.findById(adminId);
      if (!admin) {
        return res.status(404).json({ error: 'User not found' });
      }

      // Fetch password hash
      const fullAdmin = await Admin.findByUsername(admin.username);
      const isMatch = await bcrypt.compare(old_password, fullAdmin.password_hash);
      if (!isMatch) {
        return res.status(400).json({ error: 'Current password is incorrect' });
      }

      const newHash = await bcrypt.hash(new_password, 10);
      await Admin.updatePassword(adminId, newHash);

      return res.json({ success: true, message: 'Password updated successfully' });
    } catch (err) {
      console.error('[AuthController.changePassword]', err);
      return res.status(500).json({ error: 'Failed to update password' });
    }
  }
}

module.exports = AuthController;

