const db = require('../config/db');
const { validateInaphTag } = require('../utils/tagValidator');

const Animal = {
  // Create a new animal record
  async create({ herd_id, tag_id, species, age_years, date_of_birth }) {
    let cleanTag = null;
    if (tag_id !== undefined && tag_id !== null && String(tag_id).trim() !== '') {
      const validation = validateInaphTag(tag_id);
      if (!validation.isValid) {
        const err = new Error(validation.reason);
        err.statusCode = 400;
        throw err;
      }
      cleanTag = String(tag_id).trim().replace(/[\s-]/g, '');
    }

    const queryText = `
      INSERT INTO animals (herd_id, tag_id, species, age_years, date_of_birth)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING id, herd_id, tag_id, species, age_years, date_of_birth, created_at;
    `;
    const params = [
      herd_id || null,
      cleanTag,
      species,
      age_years || null,
      date_of_birth || null
    ];
    const { rows } = await db.query(queryText, params);
    return rows[0];
  },

  // Get all animals with aggregated vaccination pedigree, optionally filtered
  async findAll({ herd_id, species, owner_id, district } = {}) {
    let queryText = `
      SELECT a.id, a.herd_id, a.tag_id, a.species, a.age_years, a.date_of_birth, a.created_at,
             h.owner_id, h.district, h.village, h.block,
             COALESCE(
               json_agg(
                 json_build_object(
                   'id', v.id,
                   'vaccine_name', v.vaccine_name,
                   'vaccine', v.vaccine_name,
                   'date_given', v.date_given,
                   'date', v.date_given,
                   'next_due_date', v.next_due_date,
                   'administered_by', v.administered_by
                 ) ORDER BY v.date_given DESC
               ) FILTER (WHERE v.id IS NOT NULL), '[]'
             ) AS vaccinations
      FROM animals a
      LEFT JOIN herds h ON a.herd_id = h.id
      LEFT JOIN vaccinations v ON a.id = v.animal_id
    `;
    const conditions = [];
    const params = [];

    if (herd_id) {
      params.push(herd_id);
      conditions.push(`a.herd_id = $${params.length}`);
    }

    if (species) {
      params.push(species);
      conditions.push(`a.species = $${params.length}`);
    }

    if (owner_id) {
      params.push(owner_id);
      conditions.push(`h.owner_id = $${params.length}`);
    }

    if (district) {
      params.push(district);
      conditions.push(`h.district = $${params.length}`);
    }

    if (conditions.length > 0) {
      queryText += ` WHERE ${conditions.join(' AND ')}`;
    }

    queryText += ` GROUP BY a.id, h.owner_id, h.district, h.village, h.block ORDER BY a.created_at DESC;`;

    const { rows } = await db.query(queryText, params);
    return rows;
  },

  // Get an animal by ID (with vaccination history included)
  async findById(id) {
    const queryText = `
      SELECT a.id, a.herd_id, a.tag_id, a.species, a.age_years, a.date_of_birth, a.created_at,
             COALESCE(
               JSON_AGG(
                 JSON_BUILD_OBJECT(
                   'id', v.id,
                   'vaccine_name', v.vaccine_name,
                   'date_given', v.date_given,
                   'next_due_date', v.next_due_date,
                   'administered_by', v.administered_by,
                   'created_at', v.created_at
                 )
               ) FILTER (WHERE v.id IS NOT NULL),
               '[]'::json
             ) AS vaccinations
      FROM animals a
      LEFT JOIN vaccinations v ON a.id = v.animal_id
      WHERE a.id = $1
      GROUP BY a.id;
    `;
    const { rows } = await db.query(queryText, [id]);
    return rows[0] || null;
  },

  // Update animal details
  async update(id, { herd_id, tag_id, species, age_years, date_of_birth }) {
    let cleanTag = tag_id;
    if (tag_id !== undefined && tag_id !== null && String(tag_id).trim() !== '') {
      const validation = validateInaphTag(tag_id);
      if (!validation.isValid) {
        const err = new Error(validation.reason);
        err.statusCode = 400;
        throw err;
      }
      cleanTag = String(tag_id).trim().replace(/[\s-]/g, '');
    }

    const queryText = `
      UPDATE animals
      SET herd_id = COALESCE($2, herd_id),
          tag_id = COALESCE($3, tag_id),
          species = COALESCE($4, species),
          age_years = COALESCE($5, age_years),
          date_of_birth = COALESCE($6, date_of_birth)
      WHERE id = $1
      RETURNING id, herd_id, tag_id, species, age_years, date_of_birth, created_at;
    `;
    const params = [id, herd_id, cleanTag, species, age_years, date_of_birth];
    const { rows } = await db.query(queryText, params);
    return rows[0] || null;
  },

  // Delete animal (with safe cascade)
  async delete(id) {
    await db.query('UPDATE reports SET animal_id = NULL WHERE animal_id = $1;', [id]);
    await db.query('DELETE FROM vaccinations WHERE animal_id = $1;', [id]);
    const { rows } = await db.query('DELETE FROM animals WHERE id = $1 RETURNING id;', [id]);
    return rows[0] || null;
  }
};

module.exports = Animal;
