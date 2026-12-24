// server/models/Admin.js
const db = require('../config/db');

const PUBLIC_FIELDS = 'id, username, name, email, is_super, created_at';

class Admin {
  // The role names used in API responses. is_super stores the role: 1 is a super admin, 0 an
  // arbiter, who can manage only the tournaments a super admin gives them.
  static roleOf(row) {
    return Number(row.is_super) === 1 ? 'super_admin' : 'arbiter';
  }

  // The fields that are safe to send back: never the password hash.
  static toPublic(row) {
    if (!row) return null;
    return {
      id: row.id,
      username: row.username,
      name: row.name || null,
      email: row.email || null,
      is_super: Number(row.is_super) === 1,
      role: Admin.roleOf(row),
      created_at: row.created_at,
    };
  }

  static async findByUsername(username) {
    return await db.fetch('SELECT * FROM admins WHERE username = ?', [username]);
  }

  static async findByEmail(email) {
    return await db.fetch('SELECT * FROM admins WHERE email = ?', [String(email).trim().toLowerCase()]);
  }

  // Login takes a username or an email address.
  static async findForLogin(identifier) {
    const value = String(identifier).trim();
    if (value.includes('@')) {
      const byEmail = await Admin.findByEmail(value);
      if (byEmail) return byEmail;
    }
    return await Admin.findByUsername(value);
  }

  static async findById(id) {
    return await db.fetch(`SELECT ${PUBLIC_FIELDS} FROM admins WHERE id = ?`, [id]);
  }

  static async findAll() {
    return await db.fetchAll(`SELECT ${PUBLIC_FIELDS} FROM admins ORDER BY id ASC`);
  }

  static async create({ username, password_hash, is_super = 0, name = null, email = null }) {
    const timestamp = Math.floor(Date.now() / 1000);
    const cleanEmail = email ? String(email).trim().toLowerCase() : null;
    const result = await db.query(
      'INSERT INTO admins (username, name, email, password_hash, is_super, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      [username, name || null, cleanEmail, password_hash, is_super ? 1 : 0, timestamp]
    );
    const id = result.insertId || (await db.fetch('SELECT id FROM admins WHERE username = ?', [username]))?.id;
    return Admin.toPublic({ id, username, name, email: cleanEmail, is_super: is_super ? 1 : 0, created_at: timestamp });
  }

  static async updatePassword(id, password_hash) {
    return await db.query('UPDATE admins SET password_hash = ? WHERE id = ?', [password_hash, id]);
  }

  static async delete(id) {
    return await db.query('DELETE FROM admins WHERE id = ?', [id]);
  }

  static async countSuperAdmins() {
    const row = await db.fetch('SELECT COUNT(*) as cnt FROM admins WHERE is_super = 1');
    return row ? Number(row.cnt) : 0;
  }

  static async getAssignedTournaments(adminId) {
    return await db.fetchAll(
      `SELECT t.id, t.name, t.slug 
       FROM tournament_admins ta 
       JOIN tournaments t ON ta.tournament_id = t.id 
       WHERE ta.admin_id = ?`,
      [adminId]
    );
  }
}

module.exports = Admin;

