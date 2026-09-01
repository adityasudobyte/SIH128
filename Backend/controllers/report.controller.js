const { Report, ALLOWED_STATUSES } = require('../models/report.model');
const mlService = require('../services/mlService');
const outbreakService = require('../services/outbreakService');
const cloudinaryService = require('../services/cloudinaryService');

// Submit a new health report (Farmer-facing core endpoint)
exports.createReport = async (req, res, next) => {
  try {
    const {
      reporter_id,
      herd_id,
      animal_id,
      animal_type,
      species,
      symptoms,
      age_years,
      days_since_onset,
      vaccination_status,
      onset_date,
      latitude,
      longitude,
      lat,
      lng,
      village,
      block,
      taluka,
      district,
      photo_url,
      photo_base64
    } = req.body;

    const chosenAnimalType = animal_type || species;
    if (!chosenAnimalType) {
      return res.status(400).json({ error: 'animal_type or species is required' });
    }

    // Extract symptoms from explicit field or top-level boolean properties
    let rawSymptoms = symptoms;
    if (!rawSymptoms || (Array.isArray(rawSymptoms) && rawSymptoms.length === 0) || (typeof rawSymptoms === 'object' && Object.keys(rawSymptoms).length === 0)) {
      // Check top-level boolean fields
      const topLevelSymptoms = {};
      mlService.ALL_ML_SYMPTOMS.forEach(s => {
        if (req.body[s] !== undefined) {
          topLevelSymptoms[s] = Boolean(req.body[s]);
        }
      });
      if (Object.keys(topLevelSymptoms).length > 0) {
        rawSymptoms = topLevelSymptoms;
      }
    }

    if (!rawSymptoms || (Array.isArray(rawSymptoms) && rawSymptoms.length === 0)) {
      return res.status(400).json({ error: 'symptoms are required (either as an array, object, or boolean flags)' });
    }

    const reportLat = latitude !== undefined ? latitude : lat;
    const reportLng = longitude !== undefined ? longitude : lng;
    const reportBlock = block || taluka;

    // Step 1: Optional Computer Vision inference & Cloudinary upload if photo is provided
    let visionPrediction = null;
    let visionResult = null;
    let finalPhotoUrl = photo_url || null;

    if (photo_base64) {
      try {
        const cleanBase64 = photo_base64.replace(/^data:image\/\w+;base64,/, '');
        const imageBuffer = Buffer.from(cleanBase64, 'base64');

        // Run Cloudinary permanent upload and ML vision prediction in parallel
        const [cloudSecureUrl, vResult] = await Promise.all([
          cloudinaryService.uploadImage(photo_base64).catch(uploadErr => {
            console.warn(`[Report Controller] Cloudinary upload failed (failing gracefully): ${uploadErr.message}`);
            return null;
          }),
          mlService.predictImage(imageBuffer, 'upload.png', 'image/png').catch(predErr => {
            console.warn(`[Report Controller] ML vision prediction failed (failing gracefully): ${predErr.message}`);
            return null;
          })
        ]);

        if (cloudSecureUrl) {
          finalPhotoUrl = cloudSecureUrl;
        }

        visionResult = vResult;
        if (visionResult && visionResult.predicted_disease && visionResult.predicted_disease !== 'unknown') {
          visionPrediction = visionResult.predicted_disease;
        }
      } catch (imgErr) {
        console.warn(`[Report Controller] Image processing error (failing gracefully): ${imgErr.message}`);
      }
    }

    // Step 2: Symptom + Urgency + Advisory analysis via mlService
    const mlAnalysis = await mlService.analyzeSymptoms({
      species: chosenAnimalType,
      age_years,
      days_since_onset,
      vaccination_status,
      symptoms: rawSymptoms,
      vision_prediction: visionPrediction,
      lat: reportLat,
      lng: reportLng,
      village,
      taluka: reportBlock,
      district
    });

    // Convert symptoms into clean array of keys for DB storage
    const dbSymptoms = Array.isArray(rawSymptoms)
      ? rawSymptoms
      : Object.keys(rawSymptoms).filter(k => rawSymptoms[k]);

    // Step 3: Persist health report in PostgreSQL with authenticated reporter_id
    const effectiveReporterId = req.user ? req.user.id : null;

    const newReport = await Report.create({
      reporter_id: effectiveReporterId,
      herd_id,
      animal_id,
      animal_type: chosenAnimalType,
      symptoms: dbSymptoms,
      days_since_onset: days_since_onset || null,
      vaccination_status: mlAnalysis.db_vaccination_status,
      onset_date: onset_date || null,
      latitude: reportLat,
      longitude: reportLng,
      village,
      block: reportBlock,
      district,
      photo_url: finalPhotoUrl,
      predicted_disease: mlAnalysis.predicted_disease,
      disease_confidence: mlAnalysis.disease_confidence,
      predicted_urgency: mlAnalysis.predicted_urgency, // Node authoritative urgency
      status: 'pending'
    });

    // Step 4: Spatial Outbreak Cluster Check
    let outbreakTrigger = null;
    try {
      outbreakTrigger = await outbreakService.checkAndTriggerOutbreak(newReport);
    } catch (outbreakErr) {
      console.warn(`[Report Controller] Outbreak clustering warning: ${outbreakErr.message}`);
    }

    res.status(201).json({
      message: 'Health report created successfully',
      data: newReport,
      ml_analysis: {
        predicted_disease: mlAnalysis.predicted_disease,
        disease_confidence: mlAnalysis.disease_confidence,
        predicted_urgency: mlAnalysis.predicted_urgency,
        urgency_source: mlAnalysis.urgency_source,
        advisory: mlAnalysis.advisory,
        geospatial_trigger_required: mlAnalysis.geospatial_trigger_required,
        vision_result: visionResult
      },
      outbreak_status: outbreakTrigger
    });
  } catch (error) {
    next(error);
  }
};

// Get all reports with role-based filtering
exports.getReports = async (req, res, next) => {
  try {
    const { reporter_id, herd_id, animal_id, status, district, disease, limit, offset } = req.query;

    let effectiveReporterId = reporter_id;
    let effectiveDistrict = district;

    // Role-based data access rules (Phase 5 Decision)
    if (req.user) {
      if (req.user.role === 'farmer') {
        // Farmers only see their own reports
        effectiveReporterId = req.user.id;
      } else if (req.user.role === 'vet') {
        // Vets see all reports within their district jurisdiction
        effectiveDistrict = district || req.user.district;
      }
    }

    const reports = await Report.findAll({
      reporter_id: effectiveReporterId,
      herd_id,
      animal_id,
      status,
      district: effectiveDistrict,
      disease,
      limit: limit ? parseInt(limit, 10) : 50,
      offset: offset ? parseInt(offset, 10) : 0
    });

    res.status(200).json({
      count: reports.length,
      data: reports
    });
  } catch (error) {
    next(error);
  }
};

// Get a single report by ID with ownership verification
exports.getReportById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const report = await Report.findById(id);

    if (!report) {
      return res.status(404).json({ error: `Report with ID ${id} not found` });
    }

    // Role access guard for single report
    if (req.user && req.user.role === 'farmer' && report.reporter_id !== req.user.id) {
      return res.status(403).json({ error: 'Forbidden: You do not have permission to view this report.' });
    }

    res.status(200).json({ data: report });
  } catch (error) {
    next(error);
  }
};

// Update report status (Vet workflow pipeline)
exports.updateReportStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!status) {
      return res.status(400).json({
        error: `status is required. Allowed values: ${ALLOWED_STATUSES.join(', ')}`
      });
    }

    const updated = await Report.updateStatus(id, status);

    if (!updated) {
      return res.status(404).json({ error: `Report with ID ${id} not found` });
    }

    res.status(200).json({
      message: `Report status updated to '${updated.status}'`,
      data: updated
    });
  } catch (error) {
    next(error);
  }
};

// Delete a report
exports.deleteReport = async (req, res, next) => {
  try {
    const { id } = req.params;
    const deleted = await Report.delete(id);

    if (!deleted) {
      return res.status(404).json({ error: `Report with ID ${id} not found` });
    }

    res.status(200).json({
      message: `Report with ID ${id} deleted successfully`
    });
  } catch (error) {
    next(error);
  }
};
