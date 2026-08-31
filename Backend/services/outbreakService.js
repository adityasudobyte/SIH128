const db = require('../config/db');
const Outbreak = require('../models/outbreak.model');

/**
 * outbreakService.js — Node-authoritative PostGIS Outbreak Detection
 * Rule: If 3+ reports of the same predicted disease occur within ~10km and ~14 days,
 * flag it as an active outbreak cluster.
 */
const OutbreakService = {
  /**
   * Evaluates spatial cluster for a new report and creates/updates an outbreak record if threshold (>=3) is met.
   */
  async checkAndTriggerOutbreak(report) {
    const { predicted_disease, latitude, longitude, district, block, village } = report;

    if (!predicted_disease || predicted_disease === 'unknown') {
      return { outbreak_detected: false, reason: 'Disease is unknown or not specified' };
    }

    let caseCount = 0;
    let clusterReports = [];

    // Spatial clustering via PostGIS if coordinates are available
    if (latitude !== undefined && longitude !== undefined && latitude !== null && longitude !== null) {
      const spatialQuery = `
        SELECT id, animal_type, predicted_disease, district, block, village, created_at,
               ST_Y(location::geometry) AS latitude, ST_X(location::geometry) AS longitude
        FROM reports
        WHERE predicted_disease = $1
          AND location IS NOT NULL
          AND created_at >= NOW() - INTERVAL '14 days'
          AND ST_DWithin(location, ST_SetSRID(ST_MakePoint($2, $3), 4326)::geography, 10000)
        ORDER BY created_at DESC;
      `;
      const { rows } = await db.query(spatialQuery, [predicted_disease, longitude, latitude]);
      clusterReports = rows;
      caseCount = rows.length;
    } else if (district) {
      // Fallback cluster by district/block if no GPS fix
      const fallbackQuery = `
        SELECT id, animal_type, predicted_disease, district, block, village, created_at
        FROM reports
        WHERE predicted_disease = $1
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

    // Cluster threshold check (3+ cases)
    if (caseCount >= 3) {
      const activeOutbreak = await Outbreak.findActiveByLocation({
        district: district || (clusterReports[0] && clusterReports[0].district),
        block: block || (clusterReports[0] && clusterReports[0].block)
      });

      // Resolve disease_id from diseases table if seeded
      let resolvedDiseaseId = null;
      try {
        const dRes = await db.query('SELECT id FROM diseases WHERE name = $1 LIMIT 1', [predicted_disease]);
        if (dRes.rows.length > 0) {
          resolvedDiseaseId = dRes.rows[0].id;
        }
      } catch (err) {
        console.warn(`[Outbreak Service] Disease ID lookup skipped: ${err.message}`);
      }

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
  }
};

module.exports = OutbreakService;
