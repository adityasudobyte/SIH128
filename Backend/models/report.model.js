const db = require('../config/db');

const ALLOWED_STATUSES = [
  'pending',
  'reviewed',
  'sample_collected',
  'lab_confirmed',
  'escalated',
  'resolved'
];

const ALLOWED_VACCINATION = ['yes', 'no', 'unsure'];

const Report = {
  // Create a new health report record
  async create({
    reporter_id,
    herd_id,
    animal_id,
    animal_type,
    symptoms,
    days_since_onset,
    vaccination_status,
    onset_date,
    latitude,
    longitude,
    village,
    block,
    district,
    photo_url,
    predicted_disease,
    disease_confidence,
    predicted_urgency,
    status = 'pending'
  }) {
    // Validate required fields
    if (!animal_type) {
      throw new Error('animal_type is required');
    }
    if (!symptoms || (Array.isArray(symptoms) && symptoms.length === 0)) {
      throw new Error('symptoms array cannot be empty');
    }

    const symptomsArray = Array.isArray(symptoms) 
      ? symptoms 
      : Object.keys(symptoms).filter(k => symptoms[k]);

    const cleanVaccination = ALLOWED_VACCINATION.includes(vaccination_status)
      ? vaccination_status
      : 'unsure';

    const cleanStatus = ALLOWED_STATUSES.includes(status)
      ? status
      : 'pending';

    let queryText;
    let params;

    if (latitude !== undefined && longitude !== undefined && latitude !== null && longitude !== null) {
      queryText = `
        INSERT INTO reports (
          reporter_id, herd_id, animal_id, animal_type, symptoms,
          days_since_onset, vaccination_status, onset_date, location,
          village, block, district, photo_url, predicted_disease,
          disease_confidence, predicted_urgency, status, created_at
        )
        VALUES (
          $1, $2, $3, $4, $5,
          $6, $7, $8, ST_SetSRID(ST_MakePoint($9, $10), 4326),
          $11, $12, $13, $14, $15,
          $16, $17, $18, NOW()
        )
        RETURNING id, reporter_id, herd_id, animal_id, animal_type, symptoms,
                  days_since_onset, vaccination_status, onset_date,
                  ST_Y(location::geometry) AS latitude, ST_X(location::geometry) AS longitude,
                  village, block, district, photo_url, predicted_disease,
                  disease_confidence, predicted_urgency, status, created_at;
      `;
      params = [
        reporter_id || null,
        herd_id || null,
        animal_id || null,
        animal_type,
        symptomsArray,
        days_since_onset || null,
        cleanVaccination,
        onset_date || null,
        longitude,
        latitude,
        village || null,
        block || null,
        district || null,
        photo_url || null,
        predicted_disease || null,
        disease_confidence || null,
        predicted_urgency || null,
        cleanStatus
      ];
    } else {
      queryText = `
        INSERT INTO reports (
          reporter_id, herd_id, animal_id, animal_type, symptoms,
          days_since_onset, vaccination_status, onset_date,
          village, block, district, photo_url, predicted_disease,
          disease_confidence, predicted_urgency, status, created_at
        )
        VALUES (
          $1, $2, $3, $4, $5,
          $6, $7, $8,
          $9, $10, $11, $12, $13,
          $14, $15, $16, NOW()
        )
        RETURNING id, reporter_id, herd_id, animal_id, animal_type, symptoms,
                  days_since_onset, vaccination_status, onset_date,
                  NULL AS latitude, NULL AS longitude,
                  village, block, district, photo_url, predicted_disease,
                  disease_confidence, predicted_urgency, status, created_at;
      `;
      params = [
        reporter_id || null,
        herd_id || null,
        animal_id || null,
        animal_type,
        symptomsArray,
        days_since_onset || null,
        cleanVaccination,
        onset_date || null,
        village || null,
        block || null,
        district || null,
        photo_url || null,
        predicted_disease || null,
        disease_confidence || null,
        predicted_urgency || null,
        cleanStatus
      ];
    }

    const { rows } = await db.query(queryText, params);
    return rows[0];
  },

  // Get all reports with filtering
  async findAll({ reporter_id, herd_id, animal_id, status, district, disease, limit = 50, offset = 0 } = {}) {
    let queryText = `
      SELECT id, reporter_id, herd_id, animal_id, animal_type, symptoms,
             days_since_onset, vaccination_status, onset_date,
             ST_Y(location::geometry) AS latitude, ST_X(location::geometry) AS longitude,
             village, block, district, photo_url, predicted_disease,
             disease_confidence, predicted_urgency, status, created_at
      FROM reports
    `;
    const conditions = [];
    const params = [];

    if (reporter_id) {
      params.push(reporter_id);
      conditions.push(`reporter_id = $${params.length}`);
    }
    if (herd_id) {
      params.push(herd_id);
      conditions.push(`herd_id = $${params.length}`);
    }
    if (animal_id) {
      params.push(animal_id);
      conditions.push(`animal_id = $${params.length}`);
    }
    if (status) {
      params.push(status);
      conditions.push(`status = $${params.length}`);
    }
    if (district) {
      params.push(district);
      conditions.push(`district = $${params.length}`);
    }
    if (disease) {
      params.push(disease);
      conditions.push(`predicted_disease = $${params.length}`);
    }

    if (conditions.length > 0) {
      queryText += ` WHERE ${conditions.join(' AND ')}`;
    }

    queryText += ` ORDER BY created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2};`;
    params.push(limit, offset);

    const { rows } = await db.query(queryText, params);
    return rows;
  },

  // Get single report by ID
  async findById(id) {
    const queryText = `
      SELECT r.id, r.reporter_id, r.herd_id, r.animal_id, r.animal_type, r.symptoms,
             r.days_since_onset, r.vaccination_status, r.onset_date,
             ST_Y(r.location::geometry) AS latitude, ST_X(r.location::geometry) AS longitude,
             r.village, r.block, r.district, r.photo_url, r.predicted_disease,
             r.disease_confidence, r.predicted_urgency, r.status, r.created_at,
             a.tag_id AS animal_tag, a.species AS animal_species,
             h.animal_count AS herd_size
      FROM reports r
      LEFT JOIN animals a ON r.animal_id = a.id
      LEFT JOIN herds h ON r.herd_id = h.id
      WHERE r.id = $1;
    `;
    const { rows } = await db.query(queryText, [id]);
    return rows[0] || null;
  },

  // Update status (6-stage pipeline: pending -> reviewed -> sample_collected -> lab_confirmed -> escalated -> resolved)
  async updateStatus(id, status) {
    const normalizedStatus = String(status).trim().toLowerCase().replace(/[\s-]/g, '_');
    if (!ALLOWED_STATUSES.includes(normalizedStatus)) {
      throw new Error(`Invalid status '${status}'. Must be one of: ${ALLOWED_STATUSES.join(', ')}`);
    }

    const queryText = `
      UPDATE reports
      SET status = $2
      WHERE id = $1
      RETURNING id, reporter_id, herd_id, animal_id, animal_type, symptoms,
                days_since_onset, vaccination_status, onset_date,
                ST_Y(location::geometry) AS latitude, ST_X(location::geometry) AS longitude,
                village, block, district, photo_url, predicted_disease,
                disease_confidence, predicted_urgency, status, created_at;
    `;
    const { rows } = await db.query(queryText, [id, normalizedStatus]);
    return rows[0] || null;
  },

  // Delete a report
  async delete(id) {
    const queryText = `DELETE FROM reports WHERE id = $1 RETURNING id;`;
    const { rows } = await db.query(queryText, [id]);
    return rows[0] || null;
  }
};

module.exports = {
  Report,
  ALLOWED_STATUSES,
  ALLOWED_VACCINATION
};
