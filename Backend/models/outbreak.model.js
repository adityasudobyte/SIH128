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

  // Get all outbreaks with optional filters, real cluster centroids, and 10 km radius
  async findAll({ status, district, disease_id } = {}) {
    let queryText = `
      SELECT o.id, o.disease_id, d.name AS disease_name, o.district, o.block, 
             COUNT(CASE WHEN r.status != 'resolved' AND COALESCE(r.lab_result, '') != 'negative' THEN 1 END)::int AS case_count,
             COUNT(CASE WHEN r.status != 'resolved' AND COALESCE(r.lab_result, '') != 'negative' THEN 1 END)::int AS active_cases,
             COUNT(CASE WHEN r.status = 'resolved' OR COALESCE(r.lab_result, '') = 'negative' THEN 1 END)::int AS resolved_cases,
             COUNT(r.id)::int AS total_cases,
             o.first_reported_at, 
             CASE 
               WHEN COUNT(CASE WHEN r.status != 'resolved' AND COALESCE(r.lab_result, '') != 'negative' THEN 1 END) < 3 THEN 'resolved'
               ELSE o.status 
             END AS status,
             o.created_at,
             COALESCE(AVG(CASE WHEN r.status != 'resolved' AND COALESCE(r.lab_result, '') != 'negative' THEN ST_Y(r.location::geometry) END), 
                      CASE WHEN LOWER(o.district) = 'howrah' THEN 22.5958 ELSE 18.5204 END) AS latitude,
             COALESCE(AVG(CASE WHEN r.status != 'resolved' AND COALESCE(r.lab_result, '') != 'negative' THEN ST_X(r.location::geometry) END), 
                      CASE WHEN LOWER(o.district) = 'howrah' THEN 88.2636 ELSE 73.8567 END) AS longitude,
             10 AS radius_km
      FROM outbreaks o
      LEFT JOIN diseases d ON o.disease_id = d.id
      LEFT JOIN reports r ON (
        (LOWER(r.district) = LOWER(o.district) OR r.district ILIKE o.district) AND
        (LOWER(r.predicted_disease) = LOWER(d.name) OR LOWER(r.confirmed_disease) = LOWER(d.name))
      )
    `;
    const conditions = [];
    const params = [];

    if (status) {
      params.push(status);
      conditions.push(`(CASE WHEN (SELECT COUNT(1) FROM reports r2 WHERE (LOWER(r2.district) = LOWER(o.district) OR r2.district ILIKE o.district) AND (LOWER(r2.predicted_disease) = LOWER(d.name) OR LOWER(r2.confirmed_disease) = LOWER(d.name)) AND r2.status != 'resolved' AND COALESCE(r2.lab_result, '') != 'negative') < 3 THEN 'resolved' ELSE o.status END) = $${params.length}`);
    }

    if (district) {
      params.push(district);
      conditions.push(`(o.district = $${params.length} OR o.district ILIKE $${params.length})`);
    }

    if (disease_id) {
      params.push(disease_id);
      conditions.push(`o.disease_id = $${params.length}`);
    }

    if (conditions.length > 0) {
      queryText += ` WHERE ${conditions.join(' AND ')}`;
    }

    queryText += `
      GROUP BY o.id, o.disease_id, d.name, o.district, o.block, o.first_reported_at, o.status, o.created_at
      ORDER BY o.created_at DESC;
    `;

    const { rows } = await db.query(queryText, params);
    return rows;
  },

  // Get single outbreak by ID with centroid and radius
  async findById(id) {
    const queryText = `
      SELECT o.id, o.disease_id, d.name AS disease_name, o.district, o.block, 
             COUNT(CASE WHEN r.status != 'resolved' AND COALESCE(r.lab_result, '') != 'negative' THEN 1 END)::int AS case_count,
             COUNT(CASE WHEN r.status != 'resolved' AND COALESCE(r.lab_result, '') != 'negative' THEN 1 END)::int AS active_cases,
             COUNT(CASE WHEN r.status = 'resolved' OR COALESCE(r.lab_result, '') = 'negative' THEN 1 END)::int AS resolved_cases,
             COUNT(r.id)::int AS total_cases,
             o.first_reported_at, 
             CASE 
               WHEN COUNT(CASE WHEN r.status != 'resolved' AND COALESCE(r.lab_result, '') != 'negative' THEN 1 END) < 3 THEN 'resolved'
               ELSE o.status 
             END AS status,
             o.created_at,
             COALESCE(AVG(CASE WHEN r.status != 'resolved' AND COALESCE(r.lab_result, '') != 'negative' THEN ST_Y(r.location::geometry) END), 
                      CASE WHEN LOWER(o.district) = 'howrah' THEN 22.5958 ELSE 18.5204 END) AS latitude,
             COALESCE(AVG(CASE WHEN r.status != 'resolved' AND COALESCE(r.lab_result, '') != 'negative' THEN ST_X(r.location::geometry) END), 
                      CASE WHEN LOWER(o.district) = 'howrah' THEN 88.2636 ELSE 73.8567 END) AS longitude,
             10 AS radius_km
      FROM outbreaks o
      LEFT JOIN diseases d ON o.disease_id = d.id
      LEFT JOIN reports r ON (
        (LOWER(r.district) = LOWER(o.district) OR r.district ILIKE o.district) AND
        (LOWER(r.predicted_disease) = LOWER(d.name) OR LOWER(r.confirmed_disease) = LOWER(d.name))
      )
      WHERE o.id = $1
      GROUP BY o.id, o.disease_id, d.name, o.district, o.block, o.first_reported_at, o.status, o.created_at;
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
      conditions.push(`(district = $${params.length} OR district ILIKE $${params.length})`);
    }

    if (disease_id) {
      params.push(disease_id);
      conditions.push(`disease_id = $${params.length}`);
    }

    if (conditions.length > 0) {
      queryText += ` AND ${conditions.join(' AND ')}`;
    }

    if (block) {
      params.push(block);
      queryText += ` ORDER BY CASE WHEN block = $${params.length} THEN 0 ELSE 1 END, created_at DESC LIMIT 1;`;
    } else {
      queryText += ` ORDER BY created_at DESC LIMIT 1;`;
    }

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
