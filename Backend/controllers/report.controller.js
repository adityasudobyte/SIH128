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

    const ALLOWED_SPECIES = ['cattle', 'cow', 'buffalo', 'goat', 'sheep'];
    const cleanSpecies = String(chosenAnimalType).trim().toLowerCase();
    if (!ALLOWED_SPECIES.includes(cleanSpecies)) {
      return res.status(400).json({
        error: `Species '${chosenAnimalType}' is not supported under ruminant syndromic surveillance.`,
        supported_species: ['Cattle', 'Buffalo', 'Goat', 'Sheep'],
        advisory: 'PashuRaksha syndromic AI is specifically calibrated for cloven-hoofed ruminants (Cattle, Buffalo, Goat, Sheep) against FMD, LSD, PPR, and Blackleg. For avian, equine, or companion animals, please contact the 24x7 Emergency Helpline at 1962 (पशु संजीवनी).'
      });
    }

    // Step 1: Check if photo is attached (via photo_base64 or photo_url)
    let visionPrediction = null;
    let visionResult = null;
    let finalPhotoUrl = photo_url || null;
    const hasPhotoInput = Boolean(photo_base64 || photo_url);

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

    // Step 2: Extract symptoms from explicit field or top-level boolean properties
    let rawSymptoms = symptoms;
    if (!rawSymptoms || (Array.isArray(rawSymptoms) && rawSymptoms.length === 0) || (typeof rawSymptoms === 'object' && Object.keys(rawSymptoms).length === 0)) {
      // Check top-level boolean fields using strict isTruthy evaluation
      const topLevelSymptoms = {};
      mlService.ALL_ML_SYMPTOMS.forEach(s => {
        if (req.body[s] !== undefined && mlService.isTruthy(req.body[s])) {
          topLevelSymptoms[s] = true;
        }
      });
      if (Object.keys(topLevelSymptoms).length > 0) {
        rawSymptoms = topLevelSymptoms;
      }
    }

    // Convert symptoms into clean array of keys for DB storage and ML analysis
    const dbSymptoms = rawSymptoms
      ? (Array.isArray(rawSymptoms)
          ? rawSymptoms.filter(s => typeof s === 'string' && s.trim().length > 0)
          : Object.keys(rawSymptoms).filter(k => mlService.isTruthy(rawSymptoms[k])))
      : [];

    // Validation: Require either at least one symptom OR an animal photograph
    if (dbSymptoms.length === 0 && !hasPhotoInput && !finalPhotoUrl) {
      return res.status(400).json({ 
        error: 'Please provide either observed clinical symptoms or upload an animal photograph for diagnostic assessment.' 
      });
    }

    let reportLat = latitude !== undefined ? latitude : lat;
    let reportLng = longitude !== undefined ? longitude : lng;
    let reportVillage = village;
    let reportBlock = block || taluka;
    let reportDistrict = district;

    // Inherit location from authenticated user profile if not provided in payload
    if (req.user) {
      if (!reportVillage && req.user.village) reportVillage = req.user.village;
      if (!reportBlock && req.user.block) reportBlock = req.user.block;
      if (!reportDistrict && req.user.district) reportDistrict = req.user.district;
    }

    // Default geographic centroid for known blocks/villages if no GPS provided
    if ((reportLat === undefined || reportLat === null) && (reportLng === undefined || reportLng === null)) {
      const locKey = `${reportVillage || ''} ${reportBlock || ''} ${reportDistrict || ''}`.toLowerCase();
      if (locKey.includes('khadakwasla') || locKey.includes('haveli')) {
        reportLat = 18.4350;
        reportLng = 73.7650;
      } else if (locKey.includes('bally')) {
        reportLat = 22.6500;
        reportLng = 88.3400;
      } else if (locKey.includes('howrah')) {
        reportLat = 22.5958;
        reportLng = 88.2636;
      } else if (locKey.includes('baramati')) {
        reportLat = 18.1519;
        reportLng = 74.5778;
      } else if (locKey.includes('daund')) {
        reportLat = 18.4650;
        reportLng = 74.5820;
      } else if (locKey.includes('shirur')) {
        reportLat = 18.8256;
        reportLng = 74.3789;
      }
    }

    // Step 3: Multimodal Symptom + Vision + Urgency + Advisory analysis via mlService
    const mlAnalysis = await mlService.analyzeSymptoms({
      species: chosenAnimalType,
      age_years,
      days_since_onset,
      vaccination_status,
      symptoms: dbSymptoms,
      vision_prediction: visionPrediction,
      lat: reportLat,
      lng: reportLng,
      village: reportVillage,
      taluka: reportBlock,
      district: reportDistrict
    });

    // Step 3: Persist health report in PostgreSQL with authenticated reporter_id
    const effectiveReporterId = req.user ? req.user.id : null;
    const cleanAgeYears = (age_years !== undefined && age_years !== null && !isNaN(Number(age_years)))
      ? Number(age_years)
      : null;

    const newReport = await Report.create({
      reporter_id: effectiveReporterId,
      herd_id,
      animal_id,
      animal_type: chosenAnimalType,
      symptoms: dbSymptoms,
      age_years: cleanAgeYears,
      days_since_onset: days_since_onset || null,
      vaccination_status: mlAnalysis.db_vaccination_status,
      onset_date: onset_date || null,
      latitude: reportLat,
      longitude: reportLng,
      village: reportVillage,
      block: reportBlock,
      district: reportDistrict,
      photo_url: finalPhotoUrl,
      predicted_disease: mlAnalysis.predicted_disease,
      disease_confidence: mlAnalysis.disease_confidence,
      predicted_urgency: mlAnalysis.predicted_urgency, // Node authoritative urgency
      status: 'pending'
    });

    if (req.user) {
      newReport.farmer_name = req.user.name;
      newReport.farmer_phone = req.user.phone;
    }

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
        display_disease: mlAnalysis.predicted_disease === 'unknown' ? 'Clinical Review Needed' : mlAnalysis.predicted_disease,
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

    const parsedLimit = limit !== undefined ? parseInt(limit, 10) : 50;
    const parsedOffset = offset !== undefined ? parseInt(offset, 10) : 0;
    if (isNaN(parsedLimit) || parsedLimit < 0 || isNaN(parsedOffset) || parsedOffset < 0) {
      return res.status(400).json({ error: 'limit and offset must be non-negative integers.' });
    }

    let effectiveReporterId = reporter_id;
    let effectiveDistrict = district;

    // Sector / Role-based data access rules (Strict District Jurisdiction)
    if (req.user) {
      if (req.user.role === 'farmer') {
        // Farmers only see their own reports
        effectiveReporterId = req.user.id;
      } else if (req.user.role === 'vet') {
        // Vets are strictly scoped to their assigned district sector
        effectiveDistrict = req.user.district || district || null;
      } else if (req.user.role === 'admin') {
        // State admins can view all sectors or filter by district
        effectiveDistrict = district || null;
      }
    }

    const reports = await Report.findAll({
      reporter_id: effectiveReporterId,
      herd_id,
      animal_id,
      status,
      district: effectiveDistrict,
      disease,
      limit: parsedLimit,
      offset: parsedOffset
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
    const cleanId = parseInt(id, 10);
    if (isNaN(cleanId) || cleanId <= 0) {
      return res.status(400).json({ error: `Invalid report ID '${id}'. ID must be a positive integer.` });
    }

    const report = await Report.findById(cleanId);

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

// Claim primary case authority by on-duty veterinarian (Model A First-to-Claim)
exports.claimReport = async (req, res, next) => {
  try {
    const { id } = req.params;
    const cleanId = parseInt(id, 10);
    if (isNaN(cleanId) || cleanId <= 0) {
      return res.status(400).json({ error: `Invalid report ID '${id}'. ID must be a positive integer.` });
    }

    const currentReport = await Report.findById(cleanId);
    if (!currentReport) {
      return res.status(404).json({ error: `Report with ID ${id} not found` });
    }

    // Check if case is already resolved
    const currentStatus = (currentReport.status || '').toLowerCase();
    if (currentStatus === 'resolved' || currentStatus === 'treated') {
      return res.status(400).json({
        error: 'This case is already resolved and closed. It cannot be claimed.'
      });
    }

    // Check if already claimed by someone else
    if (currentReport.assigned_vet_id && currentReport.assigned_vet_id !== req.user?.id) {
      if (req.user?.role !== 'admin') {
        return res.status(409).json({
          error: `Case is already assigned to Dr. ${currentReport.assigned_vet_name || 'another officer'} (${currentReport.assigned_vet_phone || 'N/A'}).`,
          assigned_vet_name: currentReport.assigned_vet_name,
          assigned_vet_id: currentReport.assigned_vet_id
        });
      }
    }

    const updated = await Report.claim(cleanId, req.user?.id, req.user?.name);

    res.status(200).json({
      message: `Case authority claimed successfully. Dr. ${req.user?.name || 'Veterinary Officer'} is now the attending doctor.`,
      data: updated
    });
  } catch (error) {
    next(error);
  }
};

// Helper to verify vet authority and auto-claim unassigned cases
async function verifyVetAuthority(cleanId, req, res) {
  const currentReport = await Report.findById(cleanId);
  if (!currentReport) {
    res.status(404).json({ error: `Report with ID ${cleanId} not found` });
    return null;
  }

  // Guard against modifying closed/resolved cases
  const reportStatus = (currentReport.status || '').toLowerCase();
  if ((reportStatus === 'resolved' || reportStatus === 'treated') && req.user?.role !== 'admin') {
    res.status(400).json({
      error: 'Forbidden: This case has already been resolved and closed. Clinical records cannot be modified.'
    });
    return null;
  }

  const actingUserId = req.user?.id ? Number(req.user.id) : null;
  const assignedVetId = currentReport.assigned_vet_id ? Number(currentReport.assigned_vet_id) : null;

  // Authority Guard: Only the assigned vet or an admin can modify case records
  if (assignedVetId && req.user && req.user.role !== 'admin') {
    if (assignedVetId !== actingUserId) {
      res.status(403).json({
        error: `Forbidden: Case is assigned to Dr. ${currentReport.assigned_vet_name || 'another doctor'}. Only the attending veterinarian or an administrator can modify this case.`,
        assigned_vet_name: currentReport.assigned_vet_name,
        assigned_vet_id: currentReport.assigned_vet_id
      });
      return null;
    }
  }

  // If unassigned, automatically assign the acting vet as the primary attending doctor
  if (!assignedVetId && req.user && req.user.role === 'vet') {
    await Report.claim(cleanId, actingUserId, req.user.name);
    currentReport.assigned_vet_id = actingUserId;
    currentReport.assigned_vet_name = req.user.name;
  }

  return currentReport;
}

// Update report status (Vet workflow pipeline with Authority Guard)
exports.updateReportStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const cleanId = parseInt(id, 10);
    if (isNaN(cleanId) || cleanId <= 0) {
      return res.status(400).json({ error: `Invalid report ID '${id}'. ID must be a positive integer.` });
    }

    const currentReport = await verifyVetAuthority(cleanId, req, res);
    if (!currentReport) return;

    const { status, vet_notes, vetNotes } = req.body;
    const effectiveNotes = vet_notes !== undefined ? vet_notes : vetNotes;

    if (!status && effectiveNotes === undefined) {
      return res.status(400).json({
        error: `At least one of 'status' or 'vet_notes' is required. Allowed statuses: ${ALLOWED_STATUSES.join(', ')}`
      });
    }

    const updated = await Report.updateStatus(cleanId, {
      status,
      vet_notes: effectiveNotes,
      actor_id: req.user?.id
    });

    // If case is resolved, automatically check if cluster active cases drop below 3 (outbreak disappearance rule)
    if (status === 'resolved' || status === 'escalated') {
      try {
        await outbreakService.recalculateOutbreakOnCaseResolution(updated);
      } catch (obErr) {
        console.warn(`[Report Controller] Outbreak recalculation notice: ${obErr.message}`);
      }
    }

    res.status(200).json({
      message: `Report updated successfully`,
      data: updated
    });
  } catch (error) {
    next(error);
  }
};

// Record Clinical Laboratory Sample Collection
exports.recordLabSample = async (req, res, next) => {
  try {
    const { id } = req.params;
    const cleanId = parseInt(id, 10);
    if (isNaN(cleanId) || cleanId <= 0) {
      return res.status(400).json({ error: `Invalid report ID '${id}'. ID must be a positive integer.` });
    }

    const currentReport = await verifyVetAuthority(cleanId, req, res);
    if (!currentReport) return;

    const { sample_id, sample_type, collection_date, notes } = req.body;
    const updated = await Report.recordLabSample(cleanId, {
      sample_id,
      sample_type,
      collection_date,
      collected_by_id: req.user?.id,
      notes,
      actor_id: req.user?.id
    });

    res.status(200).json({
      message: 'Laboratory clinical sample recorded successfully',
      data: updated
    });
  } catch (error) {
    next(error);
  }
};

// Record Laboratory Referral
exports.recordLabReferral = async (req, res, next) => {
  try {
    const { id } = req.params;
    const cleanId = parseInt(id, 10);
    if (isNaN(cleanId) || cleanId <= 0) {
      return res.status(400).json({ error: `Invalid report ID '${id}'. ID must be a positive integer.` });
    }

    const currentReport = await verifyVetAuthority(cleanId, req, res);
    if (!currentReport) return;

    const { lab_name, referral_number, referral_date, notes } = req.body;
    if (!lab_name) {
      return res.status(400).json({ error: 'lab_name is required for laboratory referral' });
    }

    const updated = await Report.recordLabReferral(cleanId, {
      lab_name,
      referral_number,
      referral_date,
      referred_by_id: req.user?.id,
      notes,
      actor_id: req.user?.id
    });

    res.status(200).json({
      message: 'Laboratory referral recorded successfully',
      data: updated
    });
  } catch (error) {
    next(error);
  }
};

// Record Official Laboratory Diagnosis Result
exports.recordLabResult = async (req, res, next) => {
  try {
    const { id } = req.params;
    const cleanId = parseInt(id, 10);
    if (isNaN(cleanId) || cleanId <= 0) {
      return res.status(400).json({ error: `Invalid report ID '${id}'. ID must be a positive integer.` });
    }

    const currentReport = await verifyVetAuthority(cleanId, req, res);
    if (!currentReport) return;

    const { lab_result, confirmed_disease, result_date, result_notes } = req.body;
    if (!lab_result) {
      return res.status(400).json({ error: "lab_result is required ('positive', 'negative', or 'inconclusive')" });
    }

    // Maintain consistent attending officer attribution
    const effEnteredBy = currentReport.assigned_vet_id || req.user?.id;

    const updated = await Report.recordLabResult(cleanId, {
      lab_result,
      confirmed_disease,
      result_date,
      entered_by_id: effEnteredBy,
      result_notes,
      actor_id: req.user?.id
    });

    if (lab_result === 'negative') {
      try {
        await outbreakService.recalculateOutbreakOnCaseResolution(updated);
      } catch (obErr) {
        console.warn(`[Report Controller] Outbreak recalculation notice: ${obErr.message}`);
      }
    }

    res.status(200).json({
      message: 'Laboratory diagnostic result recorded successfully',
      data: updated
    });
  } catch (error) {
    next(error);
  }
};

// Get Audit Trail Events for a Case
exports.getCaseEvents = async (req, res, next) => {
  try {
    const { id } = req.params;
    const cleanId = parseInt(id, 10);
    if (isNaN(cleanId) || cleanId <= 0) {
      return res.status(400).json({ error: `Invalid report ID '${id}'. ID must be a positive integer.` });
    }

    const events = await Report.getCaseEvents(cleanId);
    res.status(200).json({ data: events });
  } catch (error) {
    next(error);
  }
};

// Delete a report
exports.deleteReport = async (req, res, next) => {
  try {
    const { id } = req.params;
    const cleanId = parseInt(id, 10);
    if (isNaN(cleanId) || cleanId <= 0) {
      return res.status(400).json({ error: `Invalid report ID '${id}'. ID must be a positive integer.` });
    }

    const deleted = await Report.delete(cleanId);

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
