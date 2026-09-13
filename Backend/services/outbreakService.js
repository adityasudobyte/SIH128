const db = require('../config/db');
const Outbreak = require('../models/outbreak.model');
const { canonicalizeDisease } = require('./mlService');

const OutbreakService = {
  
  async checkAndTriggerOutbreak(report) {
    const rawDisease = report.predicted_disease || report.confirmed_disease;
    const predicted_disease = canonicalizeDisease(rawDisease);
    const { latitude, longitude, district, block, village } = report;

    if (!predicted_disease || predicted_disease === 'unknown') {
      return { outbreak_detected: false, reason: 'Disease is unknown or not specified' };
    }

    let caseCount = 0;
    let clusterReports = [];

    if (latitude !== undefined && longitude !== undefined && latitude !== null && longitude !== null) {
      const spatialQuery = `
        SELECT id, animal_type, predicted_disease, district, block, village, created_at,
               ST_Y(location::geometry) AS latitude, ST_X(location::geometry) AS longitude
        FROM reports
        WHERE (
          LOWER(predicted_disease) = LOWER($1) 
          OR LOWER(COALESCE(confirmed_disease, '')) = LOWER($1)
          OR (LOWER($1) LIKE 'lumpy%' AND (LOWER(predicted_disease) LIKE 'lumpy%' OR LOWER(COALESCE(confirmed_disease, '')) LIKE 'lumpy%'))
          OR (LOWER($1) LIKE '%foot%' AND (LOWER(predicted_disease) LIKE '%foot%' OR LOWER(COALESCE(confirmed_disease, '')) LIKE '%foot%'))
        )
          AND location IS NOT NULL
          AND status != 'resolved'
          AND COALESCE(lab_result, '') != 'negative'
          AND created_at >= NOW() - INTERVAL '14 days'
          AND (
            ST_DWithin(location, ST_SetSRID(ST_MakePoint($2, $3), 4326)::geography, 45000)
            OR (LOWER(district) = LOWER($4) AND ($5::text IS NULL OR LOWER(block) = LOWER($5)))
          )
        ORDER BY created_at DESC;
      `;
      const { rows } = await db.query(spatialQuery, [predicted_disease, longitude, latitude, district || '', block || null]);
      clusterReports = rows;
      caseCount = rows.length;
    } else if (district) {
      
      const fallbackQuery = `
        SELECT id, animal_type, predicted_disease, district, block, village, created_at
        FROM reports
        WHERE (
          LOWER(predicted_disease) = LOWER($1) 
          OR LOWER(COALESCE(confirmed_disease, '')) = LOWER($1)
          OR (LOWER($1) LIKE 'lumpy%' AND (LOWER(predicted_disease) LIKE 'lumpy%' OR LOWER(COALESCE(confirmed_disease, '')) LIKE 'lumpy%'))
          OR (LOWER($1) LIKE '%foot%' AND (LOWER(predicted_disease) LIKE '%foot%' OR LOWER(COALESCE(confirmed_disease, '')) LIKE '%foot%'))
        )
          AND district = $2
          ${block ? 'AND block = $3' : ''}
          AND created_at >= NOW() - INTERVAL '14 days'
        ORDER BY created_at DESC;
      `;
      const params = block ? [predicted_disease, district, block] : [predicted_disease, district];
      const { rows } = await db.query(fallbackQuery, params);
      clusterReports = rows;
      caseCount = rows.length;
    }

    if (caseCount >= 3) {
      
      let resolvedDiseaseId = null;
      try {
        const dRes = await db.query(`
          SELECT id FROM diseases 
          WHERE LOWER(name) = LOWER($1) 
             OR (LOWER($1) LIKE 'lumpy%' AND LOWER(name) LIKE 'lumpy%')
             OR (LOWER($1) LIKE '%foot%' AND LOWER(name) LIKE '%foot%')
          ORDER BY CASE WHEN LOWER(name) = 'lumpy_skin_disease' THEN 0 ELSE 1 END, id ASC 
          LIMIT 1;
        `, [predicted_disease]);
        if (dRes.rows.length > 0) {
          resolvedDiseaseId = dRes.rows[0].id;
        }
      } catch (err) {
        console.warn(`[Outbreak Service] Disease ID lookup skipped: ${err.message}`);
      }

      const activeOutbreak = await Outbreak.findActiveByLocation({
        district: district || (clusterReports[0] && clusterReports[0].district),
        block: block || (clusterReports[0] && clusterReports[0].block),
        disease_id: resolvedDiseaseId
      });

      let outbreakRecord;
      if (activeOutbreak) {
        outbreakRecord = await Outbreak.update(activeOutbreak.id, {
          case_count: Math.max(activeOutbreak.case_count, caseCount),
          status: 'active'
        });
      } else {
        outbreakRecord = await Outbreak.create({
          disease_id: resolvedDiseaseId,
          district: district || (clusterReports[0] && clusterReports[0].district),
          block: block || (clusterReports[0] && clusterReports[0].block),
          case_count: caseCount,
          first_reported_at: clusterReports[clusterReports.length - 1]?.created_at || new Date(),
          status: 'active'
        });
      }

      return {
        outbreak_detected: true,
        case_count: caseCount,
        radius_km: 10,
        outbreak: outbreakRecord,
        cluster_reports: clusterReports
      };
    }

    return {
      outbreak_detected: false,
      case_count: caseCount,
      threshold: 3
    };
  },

  async recalculateOutbreakOnCaseResolution(report) {
    if (!report) return null;
    const rawDisease = report.confirmed_disease || report.predicted_disease;
    const disease = canonicalizeDisease(rawDisease);
    const district = report.district;
    if (!disease || !district) return null;

    const countQuery = `
      SELECT COUNT(1)::int AS active_count
      FROM reports
      WHERE (LOWER(district) = LOWER($1) OR district ILIKE $1)
        AND (
          LOWER(predicted_disease) = LOWER($2) 
          OR LOWER(COALESCE(confirmed_disease, '')) = LOWER($2)
          OR (LOWER($2) LIKE 'lumpy%' AND (LOWER(predicted_disease) LIKE 'lumpy%' OR LOWER(COALESCE(confirmed_disease, '')) LIKE 'lumpy%'))
          OR (LOWER($2) LIKE '%foot%' AND (LOWER(predicted_disease) LIKE '%foot%' OR LOWER(COALESCE(confirmed_disease, '')) LIKE '%foot%'))
        )
        AND status != 'resolved'
        AND COALESCE(lab_result, '') != 'negative'
    `;
    const { rows } = await db.query(countQuery, [district, disease]);
    const remainingActive = rows[0]?.active_count || 0;

    if (remainingActive < 3) {
      const updateQuery = `
        UPDATE outbreaks
        SET status = 'resolved'
        WHERE (LOWER(district) = LOWER($1) OR district ILIKE $1)
          AND (
            disease_id IN (
              SELECT id FROM diseases 
              WHERE LOWER(name) = LOWER($2) 
                 OR (LOWER($2) LIKE 'lumpy%' AND LOWER(name) LIKE 'lumpy%')
                 OR (LOWER($2) LIKE '%foot%' AND LOWER(name) LIKE '%foot%')
            )
          )
          AND status = 'active'
        RETURNING id, district, status;
      `;
      const resOut = await db.query(updateQuery, [district, disease]);
      if (resOut.rows.length > 0) {
        console.log(`[Outbreak Service] Outbreak for ${disease} in ${district} automatically resolved (remaining active cases: ${remainingActive} < 3 threshold).`);
        return { resolved: true, remainingActive, outbreaksResolved: resOut.rows };
      }
    } else {
      
      await db.query(`
        UPDATE outbreaks
        SET case_count = $1
        WHERE (LOWER(district) = LOWER($2) OR district ILIKE $2)
          AND (
            disease_id IN (
              SELECT id FROM diseases 
              WHERE LOWER(name) = LOWER($3) 
                 OR (LOWER($3) LIKE 'lumpy%' AND LOWER(name) LIKE 'lumpy%')
                 OR (LOWER($3) LIKE '%foot%' AND LOWER(name) LIKE '%foot%')
            )
          )
          AND status = 'active';
      `, [remainingActive, district, disease]);
    }
    return { resolved: false, remainingActive };
  }
};

module.exports = OutbreakService;
