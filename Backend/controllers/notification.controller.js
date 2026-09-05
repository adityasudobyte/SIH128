const notificationService = require('../services/notificationService');
const { Report } = require('../models/report.model');
const Outbreak = require('../models/outbreak.model');

/**
 * Send Emergency Advisory SMS to a specific farmer (Vet-only)
 */
exports.sendFarmerSms = async (req, res, next) => {
  try {
    const { report_id, phone, disease, advisory, farmer_name } = req.body;

    // Fetch report details if report_id provided
    let recipientPhone = phone;
    let diseaseName = disease;
    let advisoryText = advisory;

    if (report_id) {
      const report = await Report.findById(report_id);
      if (report) {
        diseaseName = diseaseName || report.predicted_disease;
        advisoryText = advisoryText || (report.vet_notes || 'Follow prescribed quarantine and hydration protocols.');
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

/**
 * Broadcast Outbreak Containment SMS to all farmers in containment zone (Vet/Admin only)
 */
exports.broadcastOutbreakSms = async (req, res, next) => {
  try {
    const { outbreak_id, disease, district, block, radius_km } = req.body;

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
      radiusKm: radius_km || 5
    });

    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
};
