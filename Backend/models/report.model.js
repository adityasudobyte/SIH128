const db = require('../config/db');

const ALLOWED_STATUSES = [
  'pending',
  'reviewed',
  'sample_collected',
  'lab_referred',
  'awaiting_lab_report',
  'lab_confirmed',
  'lab_report_received',
  'escalated',
  'resolved'
];

const ALLOWED_LAB_RESULTS = ['pending', 'positive', 'negative', 'inconclusive'];
const ALLOWED_VACCINATION = ['yes', 'no', 'unsure'];

const Report = {
  // Create a new health report record
  async create({
    reporter_id,
    herd_id,
    animal_id,
    animal_type,
    symptoms,
    age_years = null,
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
    status = 'pending',
    vet_notes = null
  }) {
    // Validate required fields
    if (!animal_type) {
      throw new Error('animal_type is required');
    }
    const symptomsArray = Array.isArray(symptoms) 
      ? symptoms 
      : (symptoms && typeof symptoms === 'object') ? Object.keys(symptoms).filter(k => symptoms[k]) : [];

    if (symptomsArray.length === 0 && !photo_url) {
      throw new Error('At least symptoms or a photo must be provided');
    }

    const cleanVaccination = ALLOWED_VACCINATION.includes(vaccination_status)
      ? vaccination_status
      : 'unsure';

    const cleanStatus = ALLOWED_STATUSES.includes(status)
      ? status
      : 'pending';

    const cleanAgeYears = (age_years !== undefined && age_years !== null && !isNaN(Number(age_years)))
      ? Number(age_years)
      : null;

    let queryText;
    let params;

    if (latitude !== undefined && longitude !== undefined && latitude !== null && longitude !== null) {
      queryText = `
        INSERT INTO reports (
          reporter_id, herd_id, animal_id, animal_type, symptoms,
          age_years, days_since_onset, vaccination_status, onset_date, location,
          village, block, district, photo_url, predicted_disease,
          disease_confidence, predicted_urgency, status, vet_notes, created_at
        )
        VALUES (
          $1, $2, $3, $4, $5,
          $6, $7, $8, $9, ST_SetSRID(ST_MakePoint($10, $11), 4326),
          $12, $13, $14, $15, $16,
          $17, $18, $19, $20, NOW()
        )
        RETURNING id, reporter_id, herd_id, animal_id, animal_type, symptoms,
                  age_years, days_since_onset, vaccination_status, onset_date,
                  ST_Y(location::geometry) AS latitude, ST_X(location::geometry) AS longitude,
                  village, block, district, photo_url, predicted_disease,
                  disease_confidence, predicted_urgency, status, vet_notes, created_at;
      `;
      params = [
        reporter_id || null,
        herd_id || null,
        animal_id || null,
        animal_type,
        symptomsArray,
        cleanAgeYears,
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
        cleanStatus,
        vet_notes || null
      ];
    } else {
      queryText = `
        INSERT INTO reports (
          reporter_id, herd_id, animal_id, animal_type, symptoms,
          age_years, days_since_onset, vaccination_status, onset_date,
          village, block, district, photo_url, predicted_disease,
          disease_confidence, predicted_urgency, status, vet_notes, created_at
        )
        VALUES (
          $1, $2, $3, $4, $5,
          $6, $7, $8, $9,
          $10, $11, $12, $13, $14,
          $15, $16, $17, $18, NOW()
        )
        RETURNING id, reporter_id, herd_id, animal_id, animal_type, symptoms,
                  age_years, days_since_onset, vaccination_status, onset_date,
                  NULL AS latitude, NULL AS longitude,
                  village, block, district, photo_url, predicted_disease,
                  disease_confidence, predicted_urgency, status, vet_notes, created_at;
      `;
      params = [
        reporter_id || null,
        herd_id || null,
        animal_id || null,
        animal_type,
        symptomsArray,
        cleanAgeYears,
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
        cleanStatus,
        vet_notes || null
      ];
    }

    const { rows } = await db.query(queryText, params);
    return rows[0];
  },

  // Get all reports with filtering
  async findAll({ reporter_id, herd_id, animal_id, status, district, disease, limit = 50, offset = 0 } = {}) {
    let queryText = `
      SELECT r.id, r.reporter_id, r.herd_id, r.animal_id, r.animal_type, r.symptoms,
             r.age_years, r.days_since_onset, r.vaccination_status, r.onset_date,
             ST_Y(r.location::geometry) AS latitude, ST_X(r.location::geometry) AS longitude,
             r.village, r.block, r.district, r.photo_url, r.predicted_disease,
             r.disease_confidence, r.predicted_urgency, r.status, r.vet_notes, r.created_at,
             r.assigned_vet_id, r.assigned_at,
             r.lab_result, r.confirmed_disease, r.sample_id, r.sample_type,
             r.collection_date, r.collected_by_id, r.lab_name, r.referral_number,
             r.referral_date, r.referred_by_id, r.result_date, r.entered_by_id,
             r.result_notes,
             u.name AS farmer_name, u.phone AS farmer_phone,
             u_vet.name AS assigned_vet_name, u_vet.phone AS assigned_vet_phone,
             u_col.name AS collected_by_name,
             u_ref.name AS referred_by_name,
             u_ent.name AS entered_by_name
      FROM reports r
      LEFT JOIN users u ON r.reporter_id = u.id
      LEFT JOIN users u_vet ON r.assigned_vet_id = u_vet.id
      LEFT JOIN users u_col ON r.collected_by_id = u_col.id
      LEFT JOIN users u_ref ON r.referred_by_id = u_ref.id
      LEFT JOIN users u_ent ON r.entered_by_id = u_ent.id
    `;
    const conditions = [];
    const params = [];

    if (reporter_id) {
      params.push(reporter_id);
      conditions.push(`r.reporter_id = $${params.length}`);
    }
    if (herd_id) {
      params.push(herd_id);
      conditions.push(`r.herd_id = $${params.length}`);
    }
    if (animal_id) {
      params.push(animal_id);
      conditions.push(`r.animal_id = $${params.length}`);
    }
    if (status) {
      params.push(status);
      conditions.push(`r.status = $${params.length}`);
    }
    if (district) {
      params.push(district);
      conditions.push(`r.district = $${params.length}`);
    }
    if (disease) {
      params.push(disease);
      conditions.push(`r.predicted_disease = $${params.length}`);
    }

    if (conditions.length > 0) {
      queryText += ` WHERE ${conditions.join(' AND ')}`;
    }

    queryText += ` ORDER BY r.created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2};`;
    params.push(limit, offset);

    const { rows } = await db.query(queryText, params);
    return rows;
  },

  // Get single report by ID with full laboratory telemetry & audit history
  async findById(id) {
    const queryText = `
      SELECT r.id, r.reporter_id, r.herd_id, r.animal_id, r.animal_type, r.symptoms,
             r.age_years, r.days_since_onset, r.vaccination_status, r.onset_date,
             ST_Y(r.location::geometry) AS latitude, ST_X(r.location::geometry) AS longitude,
             r.village, r.block, r.district, r.photo_url, r.predicted_disease,
             r.disease_confidence, r.predicted_urgency, r.status, r.vet_notes, r.created_at,
             r.assigned_vet_id, r.assigned_at,
             r.lab_result, r.confirmed_disease, r.sample_id, r.sample_type,
             r.collection_date, r.collected_by_id, r.lab_name, r.referral_number,
             r.referral_date, r.referred_by_id, r.result_date, r.entered_by_id,
             r.result_notes,
             a.tag_id AS animal_tag, a.species AS animal_species,
             h.animal_count AS herd_size,
             u.name AS farmer_name, u.phone AS farmer_phone,
             u_vet.name AS assigned_vet_name, u_vet.phone AS assigned_vet_phone,
             u_col.name AS collected_by_name,
             u_ref.name AS referred_by_name,
             u_ent.name AS entered_by_name
      FROM reports r
      LEFT JOIN animals a ON r.animal_id = a.id
      LEFT JOIN herds h ON r.herd_id = h.id
      LEFT JOIN users u ON r.reporter_id = u.id
      LEFT JOIN users u_vet ON r.assigned_vet_id = u_vet.id
      LEFT JOIN users u_col ON r.collected_by_id = u_col.id
      LEFT JOIN users u_ref ON r.referred_by_id = u_ref.id
      LEFT JOIN users u_ent ON r.entered_by_id = u_ent.id
      WHERE r.id = $1;
    `;
    const { rows } = await db.query(queryText, [id]);
    const report = rows[0] || null;
    if (!report) return null;

    // Fetch case events audit trail
    const eventsResult = await db.query(`
      SELECT ce.id, ce.report_id, ce.actor_id, ce.event_type, ce.from_status,
             ce.to_status, ce.notes, ce.payload, ce.created_at,
             u.name AS actor_name, u.role AS actor_role
      FROM case_events ce
      LEFT JOIN users u ON ce.actor_id = u.id
      WHERE ce.report_id = $1
      ORDER BY ce.created_at ASC;
    `, [id]);
    report.events = eventsResult.rows;

    return report;
  },

  // Claim case authority by on-duty veterinarian
  async claim(id, vetId, actorName = null) {
    const report = await this.findById(id);
    if (!report) throw new Error(`Report with ID ${id} not found`);

    // Advance status to 'reviewed' if currently 'pending'
    const newStatus = report.status === 'pending' ? 'reviewed' : report.status;

    await db.query(`
      UPDATE reports
      SET assigned_vet_id = $1,
          assigned_at = NOW(),
          status = $2
      WHERE id = $3;
    `, [vetId, newStatus, id]);

    // Record in case_events audit log
    await db.query(`
      INSERT INTO case_events (report_id, actor_id, event_type, from_status, to_status, notes)
      VALUES ($1, $2, 'case_claimed', $3, $4, $5);
    `, [
      id,
      vetId,
      report.status,
      newStatus,
      `Case authority claimed by ${actorName || `Veterinary Officer #${vetId}`}. Primary attending doctor assigned.`
    ]);

    return this.findById(id);
  },

  // Release case authority (reassign back to pool)
  async release(id, actorId, reason = 'Released back to open triage pool') {
    const report = await this.findById(id);
    if (!report) throw new Error(`Report with ID ${id} not found`);

    await db.query(`
      UPDATE reports
      SET assigned_vet_id = NULL,
          assigned_at = NULL
      WHERE id = $1;
    `, [id]);

    await db.query(`
      INSERT INTO case_events (report_id, actor_id, event_type, from_status, to_status, notes)
      VALUES ($1, $2, 'case_released', $3, $4, $5);
    `, [
      id,
      actorId,
      report.status,
      report.status,
      reason
    ]);

    return this.findById(id);
  },

  // Update status and/or vet_notes with case_events audit logging
  async updateStatus(id, statusOrOptions, optionalVetNotes, optionalActorId = null) {
    let status = null;
    let vetNotes = null;
    let actorId = optionalActorId;

    if (typeof statusOrOptions === 'object' && statusOrOptions !== null) {
      status = statusOrOptions.status;
      vetNotes = statusOrOptions.vet_notes !== undefined ? statusOrOptions.vet_notes : statusOrOptions.vetNotes;
      if (statusOrOptions.actor_id || statusOrOptions.actorId) {
        actorId = statusOrOptions.actor_id || statusOrOptions.actorId;
      }
    } else {
      status = statusOrOptions;
      vetNotes = optionalVetNotes;
    }

    const currentReport = await this.findById(id);
    if (!currentReport) throw new Error(`Report with ID ${id} not found`);

    const setClauses = [];
    const params = [id];
    let normalizedStatus = null;

    if (status) {
      normalizedStatus = String(status).trim().toLowerCase().replace(/[\s-]/g, '_');
      if (!ALLOWED_STATUSES.includes(normalizedStatus)) {
        throw new Error(`Invalid status '${status}'. Must be one of: ${ALLOWED_STATUSES.join(', ')}`);
      }
      params.push(normalizedStatus);
      setClauses.push(`status = $${params.length}`);
    }

    if (vetNotes !== undefined && vetNotes !== null) {
      params.push(vetNotes);
      setClauses.push(`vet_notes = $${params.length}`);
    }

    if (setClauses.length > 0) {
      const queryText = `
        UPDATE reports
        SET ${setClauses.join(', ')}
        WHERE id = $1;
      `;
      await db.query(queryText, params);

      // Audit status transition in case_events
      await db.query(`
        INSERT INTO case_events (report_id, actor_id, event_type, from_status, to_status, notes)
        VALUES ($1, $2, 'status_change', $3, $4, $5);
      `, [
        id,
        actorId || null,
        currentReport.status,
        normalizedStatus || currentReport.status,
        vetNotes || `Status transitioned to ${normalizedStatus || currentReport.status}`
      ]);
    }

    return this.findById(id);
  },

  // 1. Record Clinical Sample Collection
  async recordLabSample(id, {
    sample_id,
    sample_type = 'blood',
    collection_date,
    collected_by_id,
    notes = null,
    actor_id = null
  }) {
    const report = await this.findById(id);
    if (!report) throw new Error(`Report with ID ${id} not found`);

    const effSampleId = sample_id || `SMP-${new Date().getFullYear()}-${String(id).padStart(4, '0')}`;
    const effDate = collection_date ? new Date(collection_date) : new Date();
    const effCollectedBy = collected_by_id || actor_id || null;

    const queryText = `
      UPDATE reports
      SET status = 'sample_collected',
          sample_id = $1,
          sample_type = $2,
          collection_date = $3,
          collected_by_id = $4,
          vet_notes = COALESCE($5, vet_notes)
      WHERE id = $6;
    `;
    await db.query(queryText, [
      effSampleId,
      sample_type,
      effDate,
      effCollectedBy,
      notes,
      id
    ]);

    // Record Case Event Audit
    await db.query(`
      INSERT INTO case_events (report_id, actor_id, event_type, from_status, to_status, notes, payload)
      VALUES ($1, $2, 'sample_collected', $3, 'sample_collected', $4, $5);
    `, [
      id,
      actor_id || effCollectedBy || null,
      report.status,
      notes || `Clinical sample collected (${sample_type}) with ID: ${effSampleId}`,
      JSON.stringify({ sample_id: effSampleId, sample_type, collection_date: effDate })
    ]);

    return this.findById(id);
  },

  // 2. Record Lab Referral
  async recordLabReferral(id, {
    lab_name,
    referral_number,
    referral_date,
    referred_by_id,
    notes = null,
    actor_id = null
  }) {
    const report = await this.findById(id);
    if (!report) throw new Error(`Report with ID ${id} not found`);
    if (!lab_name) throw new Error('lab_name is required for laboratory referral');

    const effRefNum = referral_number || `REF-${new Date().getFullYear()}-${String(id).padStart(4, '0')}`;
    const effDate = referral_date ? new Date(referral_date) : new Date();
    const effReferredBy = referred_by_id || actor_id || null;

    const queryText = `
      UPDATE reports
      SET status = 'awaiting_lab_report',
          lab_name = $1,
          referral_number = $2,
          referral_date = $3,
          referred_by_id = $4,
          lab_result = 'pending',
          vet_notes = COALESCE($5, vet_notes)
      WHERE id = $6;
    `;
    await db.query(queryText, [
      lab_name,
      effRefNum,
      effDate,
      effReferredBy,
      notes,
      id
    ]);

    // Record Case Event Audit
    await db.query(`
      INSERT INTO case_events (report_id, actor_id, event_type, from_status, to_status, notes, payload)
      VALUES ($1, $2, 'lab_referred', $3, 'awaiting_lab_report', $4, $5);
    `, [
      id,
      actor_id || effReferredBy || null,
      report.status,
      notes || `Sample referred to ${lab_name} under Ref #${effRefNum}`,
      JSON.stringify({ lab_name, referral_number: effRefNum, referral_date: effDate })
    ]);

    return this.findById(id);
  },

  // 3. Record Lab Result
  async recordLabResult(id, {
    lab_result,
    confirmed_disease = null,
    result_date,
    entered_by_id,
    result_notes = null,
    actor_id = null
  }) {
    const report = await this.findById(id);
    if (!report) throw new Error(`Report with ID ${id} not found`);

    const normalizedResult = String(lab_result || '').trim().toLowerCase();
    if (!ALLOWED_LAB_RESULTS.includes(normalizedResult)) {
      throw new Error(`Invalid lab_result '${lab_result}'. Must be one of: ${ALLOWED_LAB_RESULTS.join(', ')}`);
    }

    const effDisease = normalizedResult === 'positive'
      ? (confirmed_disease || report.predicted_disease || 'foot_and_mouth')
      : (normalizedResult === 'negative' ? 'unconfirmed' : null);

    const effDate = result_date ? new Date(result_date) : new Date();
    const effEnteredBy = entered_by_id || actor_id || null;

    // If case is already resolved or escalated, do not revert status backwards
    const targetStatus = (report.status === 'resolved' || report.status === 'escalated')
      ? report.status
      : 'lab_report_received';

    const queryText = `
      UPDATE reports
      SET status = $1,
          lab_result = $2,
          confirmed_disease = $3,
          result_date = $4,
          entered_by_id = $5,
          result_notes = $6
      WHERE id = $7;
    `;
    await db.query(queryText, [
      targetStatus,
      normalizedResult,
      effDisease,
      effDate,
      effEnteredBy,
      result_notes,
      id
    ]);

    // Record Case Event Audit
    await db.query(`
      INSERT INTO case_events (report_id, actor_id, event_type, from_status, to_status, notes, payload)
      VALUES ($1, $2, 'lab_result_entered', $3, $4, $5, $6);
    `, [
      id,
      actor_id || effEnteredBy || null,
      report.status,
      targetStatus,
      result_notes || `Official laboratory result: ${normalizedResult.toUpperCase()} (${effDisease || 'N/A'})`,
      JSON.stringify({ lab_result: normalizedResult, confirmed_disease: effDisease, result_date: effDate })
    ]);

    return this.findById(id);
  },

  // Get Case Events for Audit Trail
  async getCaseEvents(report_id) {
    const { rows } = await db.query(`
      SELECT ce.id, ce.report_id, ce.actor_id, ce.event_type, ce.from_status,
             ce.to_status, ce.notes, ce.payload, ce.created_at,
             u.name AS actor_name, u.role AS actor_role
      FROM case_events ce
      LEFT JOIN users u ON ce.actor_id = u.id
      WHERE ce.report_id = $1
      ORDER BY ce.created_at ASC;
    `, [report_id]);
    return rows;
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
