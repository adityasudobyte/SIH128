const db = require('../config/db');

const Vaccination = {
  // Record a vaccination
  async create({ animal_id, vaccine_name, date_given, next_due_date, administered_by }) {
    const queryText = `
      INSERT INTO vaccinations (animal_id, vaccine_name, date_given, next_due_date, administered_by)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING id, animal_id, vaccine_name, date_given, next_due_date, administered_by, created_at;
    `;
    const params = [
      animal_id || null,
      vaccine_name,
      date_given,
      next_due_date || null,
      administered_by || null
    ];
    const { rows } = await db.query(queryText, params);
    return rows[0];
  },

  // Get all vaccinations, optionally filtered by animal_id
  async findAll({ animal_id } = {}) {
    let queryText = `
      SELECT id, animal_id, vaccine_name, date_given, next_due_date, administered_by, created_at
      FROM vaccinations
    `;
    const params = [];

    if (animal_id) {
      params.push(animal_id);
      queryText += ` WHERE animal_id = $1`;
    }

    queryText += ` ORDER BY date_given DESC;`;

    const { rows } = await db.query(queryText, params);
    return rows;
  },

  // Get single vaccination by ID
  async findById(id) {
    const queryText = `
      SELECT id, animal_id, vaccine_name, date_given, next_due_date, administered_by, created_at
      FROM vaccinations
      WHERE id = $1;
    `;
    const { rows } = await db.query(queryText, [id]);
    return rows[0] || null;
  },

  // Update vaccination
  async update(id, { animal_id, vaccine_name, date_given, next_due_date, administered_by }) {
    const queryText = `
      UPDATE vaccinations
      SET animal_id = COALESCE($2, animal_id),
          vaccine_name = COALESCE($3, vaccine_name),
          date_given = COALESCE($4, date_given),
          next_due_date = COALESCE($5, next_due_date),
          administered_by = COALESCE($6, administered_by)
      WHERE id = $1
      RETURNING id, animal_id, vaccine_name, date_given, next_due_date, administered_by, created_at;
    `;
    const params = [id, animal_id, vaccine_name, date_given, next_due_date, administered_by];
    const { rows } = await db.query(queryText, params);
    return rows[0] || null;
  },

  // Delete vaccination
  async delete(id) {
    const queryText = `DELETE FROM vaccinations WHERE id = $1 RETURNING id;`;
    const { rows } = await db.query(queryText, [id]);
    return rows[0] || null;
  }
};

module.exports = Vaccination;
