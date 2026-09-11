const db = require('../config/db');

const User = {
  async findById(id) {
    const { rows } = await db.query(
      'SELECT id, name, phone, email, role, village, block, district, is_demo, created_at FROM users WHERE id = $1',
      [id]
    );
    return rows[0] || null;
  },

  async findByPhone(phone) {
    if (!phone) return null;
    const cleanPhone = String(phone).replace(/[\s\-]/g, '').trim();
    const rawPhone = String(phone).trim();
    const { rows } = await db.query(
      `SELECT id, name, phone, email, role, village, block, district, is_demo, created_at 
       FROM users 
       WHERE regexp_replace(phone, '[\\s\\-]', '', 'g') = $1 OR phone = $2 OR phone = $1
       LIMIT 1`,
      [cleanPhone, rawPhone]
    );
    return rows[0] || null;
  },

  async findByEmail(email) {
    if (!email) return null;
    const cleanEmail = String(email).trim().toLowerCase();
    const { rows } = await db.query(
      'SELECT id, name, phone, email, role, village, block, district, is_demo, created_at FROM users WHERE LOWER(email) = $1',
      [cleanEmail]
    );
    return rows[0] || null;
  },

  async createFarmer({ name, phone, village, block, district }) {
    const cleanPhone = String(phone).trim();
    const cleanName = name ? String(name).trim() : `Farmer ${cleanPhone.slice(-4)}`;

    const { rows } = await db.query(
      `INSERT INTO users (name, phone, role, village, block, district)
       VALUES ($1, $2, 'farmer', $3, $4, $5)
       RETURNING id, name, phone, email, role, village, block, district, created_at`,
      [cleanName, cleanPhone, village || null, block || null, district || null]
    );
    return rows[0];
  },

  async createVet({ name, phone, email, district, block }) {
    const { rows } = await db.query(
      `INSERT INTO users (name, phone, email, role, district, block)
       VALUES ($1, $2, $3, 'vet', $4, $5)
       RETURNING id, name, phone, email, role, village, block, district, created_at`,
      [name, phone, email, district || null, block || null]
    );
    return rows[0];
  }
};

module.exports = User;
