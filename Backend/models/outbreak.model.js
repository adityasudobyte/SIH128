const db = require('../config/db');

const Outbreak = {
  // Create a new outbreak record
  async create({ disease_id, district, block, case_count, first_reported_at, status = 'active' }) {
    const queryText = `
      INSERT INTO outbreaks (disease_id, district, block, case_count, first_reported_at, status, created_at)
      VALUES ($1, $2, $3, $4, COALESCE($5, NOW()), $6, NOW())
      RETURNING id, disease_id, district, block, case_count, first_reported_at, status, created_at;
    `;
    const params = [disease_id || null, district || null, block || null, case_count || 1, first_reported_at || null, status];
    const { rows } = await db.query(queryText, params);
    return rows[0];
  },

  // Get all outbreaks with optional filters
  async findAll({ status, district, disease_id } = {}) {
    let queryText = `
      SELECT o.id, o.disease_id, d.name AS disease_name, o.district, o.block, 
             o.case_count, o.first_reported_at, o.status, o.created_at
      FROM outbreaks o
      LEFT JOIN diseases d ON o.disease_id = d.id
    `;
    const conditions = [];
    const params = [];

    if (status) {
      params.push(status);
      conditions.push(`o.status = $${params.length}`);
    }

    if (district) {
      params.push(district);
      conditions.push(`o.district = $${params.length}`);
    }

    if (disease_id) {
      params.push(disease_id);
      conditions.push(`o.disease_id = $${params.length}`);
    }

    if (conditions.length > 0) {
      queryText += ` WHERE ${conditions.join(' AND ')}`;
    }

    queryText += ` ORDER BY o.created_at DESC;`;

    const { rows } = await db.query(queryText, params);
    return rows;
  },

  // Get single outbreak by ID
  async findById(id) {
    const queryText = `
      SELECT o.id, o.disease_id, d.name AS disease_name, o.district, o.block, 
             o.case_count, o.first_reported_at, o.status, o.created_at
      FROM outbreaks o
      LEFT JOIN diseases d ON o.disease_id = d.id
      WHERE o.id = $1;
    `;
    const { rows } = await db.query(queryText, [id]);
    return rows[0] || null;
  },

  // Find existing active outbreak for same district/block
  async findActiveByLocation({ district, block, disease_id }) {
    let queryText = `
      SELECT id, disease_id, district, block, case_count, first_reported_at, status, created_at
      FROM outbreaks
      WHERE status = 'active'
    `;
    const conditions = [];
    const params = [];

    if (district) {
      params.push(district);
      conditions.push(`district = $${params.length}`);
    }

    if (block) {
      params.push(block);
      conditions.push(`block = $${params.length}`);
    }

    if (disease_id) {
      params.push(disease_id);
      conditions.push(`disease_id = $${params.length}`);
    }

    if (conditions.length > 0) {
      queryText += ` AND ${conditions.join(' AND ')}`;
    }

    queryText += ` ORDER BY created_at DESC LIMIT 1;`;

    const { rows } = await db.query(queryText, params);
    return rows[0] || null;
  },

  // Update case count or status
  async update(id, { case_count, status }) {
    const queryText = `
      UPDATE outbreaks
      SET case_count = COALESCE($2, case_count),
          status = COALESCE($3, status)
      WHERE id = $1
      RETURNING id, disease_id, district, block, case_count, first_reported_at, status, created_at;
    `;
    const { rows } = await db.query(queryText, [id, case_count, status]);
    return rows[0] || null;
  },

  // Update status only
  async updateStatus(id, status) {
    const queryText = `
      UPDATE outbreaks
      SET status = $2
      WHERE id = $1
      RETURNING id, disease_id, district, block, case_count, first_reported_at, status, created_at;
    `;
    const { rows } = await db.query(queryText, [id, status]);
    return rows[0] || null;
  }
};

module.exports = Outbreak;
