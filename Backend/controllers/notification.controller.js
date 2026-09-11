const notificationService = require('../services/notificationService');
const { Report } = require('../models/report.model');
const Outbreak = require('../models/outbreak.model');

exports.sendFarmerSms = async (req, res, next) => {
  try {
    const { report_id, phone, disease, advisory, farmer_name } = req.body;

    let recipientPhone = phone;
    let diseaseName = disease;
    let advisoryText = advisory;

    if (report_id) {
      const cleanId = parseInt(String(report_id).replace(/^MH-2026-REP-/, ''), 10);
      const report = await Report.findById(cleanId);
      if (report) {
        // Enforce vet case ownership: a vet cannot message farmers of cases assigned to another vet
        if (req.user && req.user.role === 'vet' && report.assigned_vet_id && Number(report.assigned_vet_id) !== Number(req.user.id)) {
          return res.status(403).json({
            error: `Access Denied: Case #${report_id} is assigned to another veterinarian (${report.assigned_vet_name || 'Dr. Assigned Vet'}). You cannot dispatch SMS or clinical advisories to their assigned farmers.`
          });
        }
        diseaseName = diseaseName || report.predicted_disease;
        advisoryText = advisoryText || (report.vet_notes || 'Follow prescribed quarantine and hydration protocols.');
        recipientPhone = recipientPhone || report.farmer_phone;
      }
    }

    const result = await notificationService.sendFarmerAdvisorySms({
      phone: recipientPhone,
      reportId: report_id,
      disease: diseaseName,
      advisory: advisoryText,
      farmerName: farmer_name
    });

    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
};

exports.broadcastOutbreakSms = async (req, res, next) => {
  try {
    const { outbreak_id, disease, district, block, radius_km, stage = 'declare' } = req.body;

    let targetDistrict = district;
    let targetBlock = block;
    let diseaseName = disease;

    if (outbreak_id) {
      const cleanOutbreakId = String(outbreak_id).replace(/^OB-/, '');
      if (!isNaN(cleanOutbreakId)) {
        const outbreak = await Outbreak.findById(parseInt(cleanOutbreakId, 10));
        if (outbreak) {
          targetDistrict = targetDistrict || outbreak.district;
          targetBlock = targetBlock || outbreak.block;
          diseaseName = diseaseName || outbreak.disease_name;
        }
      }
    }

    const result = await notificationService.sendOutbreakContainmentBroadcast({
      outbreakId: outbreak_id,
      disease: diseaseName,
      district: targetDistrict,
      block: targetBlock,
      radiusKm: radius_km || 5,
      stage
    });

    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
};
