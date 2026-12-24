// server/controllers/adminController.js
const bcrypt = require('bcryptjs');
const Admin = require('../models/Admin');
const Tournament = require('../models/Tournament');
const { checkName, checkEmail, checkUsername, checkPassword, collect, sendFieldErrors } = require('../utils/validation');

class AdminController {
  static async getAllAdmins(req, res) {
    try {
      const rows = await Admin.findAll();
      const admins = [];
      for (const row of rows) {
        admins.push({ ...Admin.toPublic(row), tournaments: await Admin.getAssignedTournaments(row.id) });
      }
      return res.json(admins);
    } catch (err) {
      console.error('[AdminController.getAllAdmins]', err);
      return res.status(500).json({ error: 'Failed to fetch admins' });
    }
  }

  static async createAdmin(req, res) {
    const { username, password, is_super, tournament_ids, name, email } = req.body;

    const errors = collect({
      username: checkUsername(username),
      password: checkPassword(password),
      name: checkName(name, { required: false }),
      email: checkEmail(email, { required: false }),
    });
    if (errors) return sendFieldErrors(res, errors);
    const trimmedUsername = username.trim();

    try {
      const existing = await Admin.findByUsername(trimmedUsername);
      if (existing) {
        return res.status(409).json({ error: 'An admin with this username already exists' });
      }
      if (email && (await Admin.findByEmail(email))) {
        return res.status(409).json({ error: 'An account with this email already exists' });
      }

      const hash = await bcrypt.hash(password, 10);
      const newAdmin = await Admin.create({
        username: trimmedUsername,
        password_hash: hash,
        is_super: is_super === true || is_super === 1 || is_super === '1' || is_super === 'true' ? 1 : 0,
        name: name ? name.trim() : null,
        email: email || null,
      });

      if (Array.isArray(tournament_ids)) {
        for (const tId of tournament_ids) {
          const id = parseInt(tId, 10);
          if (id && (await Tournament.findById(id))) await Tournament.assignAdmin(id, newAdmin.id);
        }
      }

      return res.status(201).json({ success: true, ...newAdmin });
    } catch (err) {
      console.error('[AdminController.createAdmin]', err);
      return res.status(500).json({ error: 'Failed to create admin' });
    }
  }

  static async deleteAdmin(req, res) {
    const id = parseInt(req.params.id || req.query.id, 10);

    if (!id) {
      return res.status(400).json({ error: 'Admin ID is required' });
    }

    if (id === req.user.id) {
      return res.status(400).json({ error: 'You cannot delete your own logged-in account' });
    }

    try {
      const target = await Admin.findById(id);
      if (!target) {
        return res.status(404).json({ error: 'Admin not found' });
      }

      if (Number(target.is_super) === 1) {
        const superCount = await Admin.countSuperAdmins();
        if (superCount <= 1) {
          return res.status(400).json({ error: 'Cannot delete the last remaining Super Admin account' });
        }
      }

      await Admin.delete(id);
      return res.json({ success: true });
    } catch (err) {
      console.error('[AdminController.deleteAdmin]', err);
      return res.status(500).json({ error: 'Failed to delete admin' });
    }
  }
}

module.exports = AdminController;

