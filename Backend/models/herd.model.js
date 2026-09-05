const db = require('../config/db');

const Herd = {
  // Create a new herd record
  async create({ owner_id, animal_type, animal_count, village, block, district, latitude, longitude }) {
    let queryText;
    let params;

    if (latitude !== undefined && longitude !== undefined && latitude !== null && longitude !== null) {
      queryText = `
        INSERT INTO herds (owner_id, animal_type, animal_count, village, block, district, location)
        VALUES ($1, $2, $3, $4, $5, $6, ST_SetSRID(ST_MakePoint($7, $8), 4326))
        RETURNING id, owner_id, animal_type, animal_count, village, block, district,
                  ST_Y(location::geometry) AS latitude, ST_X(location::geometry) AS longitude, created_at;
      `;
      params = [owner_id || null, animal_type, animal_count || 0, village || null, block || null, district || null, longitude, latitude];
    } else {
      queryText = `
        INSERT INTO herds (owner_id, animal_type, animal_count, village, block, district)
        VALUES ($1, $2, $3, $4, $5, $6)
        RETURNING id, owner_id, animal_type, animal_count, village, block, district, NULL AS latitude, NULL AS longitude, created_at;
      `;
      params = [owner_id || null, animal_type, animal_count || 0, village || null, block || null, district || null];
    }

    const { rows } = await db.query(queryText, params);
    return rows[0];
  },

  // Get all herds, optionally filtered by owner_id, district, or search query (q)
  async findAll({ owner_id, district, q } = {}) {
    let queryText = `
      SELECT h.id, h.owner_id, h.animal_type, h.animal_count, h.village, h.block, h.district,
             u.name AS owner_name, u.phone AS owner_phone,
             ST_Y(h.location::geometry) AS latitude, ST_X(h.location::geometry) AS longitude, h.created_at
      FROM herds h
      LEFT JOIN users u ON h.owner_id = u.id
    `;
    const conditions = [];
    const params = [];

    if (owner_id) {
      params.push(owner_id);
      conditions.push(`h.owner_id = $${params.length}`);
    }

    if (district) {
      params.push(district);
      conditions.push(`h.district = $${params.length}`);
    }

    if (q && String(q).trim()) {
      params.push(`%${String(q).trim()}%`);
      conditions.push(`(
        h.village ILIKE $${params.length} OR 
        h.block ILIKE $${params.length} OR 
        h.district ILIKE $${params.length} OR 
        h.animal_type ILIKE $${params.length} OR 
        u.name ILIKE $${params.length} OR 
        u.phone ILIKE $${params.length}
      )`);
    }

    if (conditions.length > 0) {
      queryText += ` WHERE ${conditions.join(' AND ')}`;
    }

    queryText += ` ORDER BY h.created_at DESC;`;

    const { rows } = await db.query(queryText, params);
    return rows;
  },

  // Get a single herd by ID
  async findById(id) {
    const queryText = `
      SELECT id, owner_id, animal_type, animal_count, village, block, district,
             ST_Y(location::geometry) AS latitude, ST_X(location::geometry) AS longitude, created_at
      FROM herds
      WHERE id = $1;
    `;
    const { rows } = await db.query(queryText, [id]);
    return rows[0] || null;
  },

  // Update a herd
  async update(id, { animal_type, animal_count, village, block, district, latitude, longitude }) {
    let queryText;
    let params;

    if (latitude !== undefined && longitude !== undefined && latitude !== null && longitude !== null) {
      queryText = `
        UPDATE herds
        SET animal_type = COALESCE($2, animal_type),
            animal_count = COALESCE($3, animal_count),
            village = COALESCE($4, village),
            block = COALESCE($5, block),
            district = COALESCE($6, district),
            location = ST_SetSRID(ST_MakePoint($7, $8), 4326)
        WHERE id = $1
        RETURNING id, owner_id, animal_type, animal_count, village, block, district,
                  ST_Y(location::geometry) AS latitude, ST_X(location::geometry) AS longitude, created_at;
      `;
      params = [id, animal_type, animal_count, village, block, district, longitude, latitude];
    } else {
      queryText = `
        UPDATE herds
        SET animal_type = COALESCE($2, animal_type),
            animal_count = COALESCE($3, animal_count),
            village = COALESCE($4, village),
            block = COALESCE($5, block),
            district = COALESCE($6, district)
        WHERE id = $1
        RETURNING id, owner_id, animal_type, animal_count, village, block, district,
                  ST_Y(location::geometry) AS latitude, ST_X(location::geometry) AS longitude, created_at;
      `;
      params = [id, animal_type, animal_count, village, block, district];
    }

    const { rows } = await db.query(queryText, params);
    return rows[0] || null;
  },

  // Delete a herd
  async delete(id) {
    const queryText = `DELETE FROM herds WHERE id = $1 RETURNING id;`;
    const { rows } = await db.query(queryText, [id]);
    return rows[0] || null;
  }
};

module.exports = Herd;
