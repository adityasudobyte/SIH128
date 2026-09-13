const Outbreak = require('../models/outbreak.model');
const { calculateOutbreakRisk } = require('../services/mlService');

exports.getOutbreaks = async (req, res, next) => {
  try {
    const { status, district, disease_id } = req.query;
    const effectiveDistrict = district || (req.user?.role === 'vet' ? req.user.district : undefined);
    const outbreaks = await Outbreak.findAll({ status, district: effectiveDistrict, disease_id });

    const enrichedOutbreaks = await Promise.all(
      outbreaks.map(async (ob) => {
        try {
          const mlRisk = await calculateOutbreakRisk({
            latitude: Number(ob.latitude),
            longitude: Number(ob.longitude),
            district: ob.district,
            disease: ob.disease_name,
            local_cases_reported: Number(ob.case_count) || 1
          });

          const calculatedRadius = Math.max(mlRisk.metrics?.containment_radius_km ?? (mlRisk.metrics?.risk_zone === 'Red' ? 10 : 5), 5);
          return {
            ...ob,
            latitude: Number(ob.latitude),
            longitude: Number(ob.longitude),
            radius_km: calculatedRadius,
            ml_source: mlRisk.source,
            live_weather: mlRisk.live_weather,
            environmental_score: mlRisk.engine_breakdown?.environmental_ml_score ?? 30,
            surveillance_score: mlRisk.engine_breakdown?.surveillance_density_score ?? 50,
            final_risk_score: mlRisk.metrics?.final_risk_score ?? 50,
            risk_zone: mlRisk.metrics?.risk_zone ?? 'Orange',
            ml_advisory: mlRisk.advisory
          };
        } catch (err) {
          return {
            ...ob,
            latitude: Number(ob.latitude),
            longitude: Number(ob.longitude),
            radius_km: 5,
            live_weather: { temperature: '30°C', humidity: '75%', rainfall: '0mm' },
            risk_zone: 'Orange',
            final_risk_score: 50
          };
        }
      })
    );

    res.status(200).json({
      count: enrichedOutbreaks.length,
      data: enrichedOutbreaks
    });
  } catch (error) {
    next(error);
  }
};

exports.getOutbreakById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const cleanId = parseInt(id, 10);
    if (isNaN(cleanId) || cleanId <= 0) {
      return res.status(400).json({ error: `Invalid outbreak ID '${id}'. ID must be a positive integer.` });
    }

    const outbreak = await Outbreak.findById(cleanId);

    if (!outbreak) {
      return res.status(404).json({ error: `Outbreak with ID ${id} not found` });
    }

    const mlRisk = await calculateOutbreakRisk({
      latitude: Number(outbreak.latitude),
      longitude: Number(outbreak.longitude),
      district: outbreak.district,
      disease: outbreak.disease_name,
      local_cases_reported: Number(outbreak.case_count) || 1
    });

    const calculatedRadius = Math.max(mlRisk.metrics?.containment_radius_km ?? (mlRisk.metrics?.risk_zone === 'Red' ? 10 : 5), 5);
    const enriched = {
      ...outbreak,
      latitude: Number(outbreak.latitude),
      longitude: Number(outbreak.longitude),
      radius_km: calculatedRadius,
      ml_source: mlRisk.source,
      live_weather: mlRisk.live_weather,
      environmental_score: mlRisk.engine_breakdown?.environmental_ml_score ?? 30,
      surveillance_score: mlRisk.engine_breakdown?.surveillance_density_score ?? 50,
      final_risk_score: mlRisk.metrics?.final_risk_score ?? 50,
      risk_zone: mlRisk.metrics?.risk_zone ?? 'Orange',
      ml_advisory: mlRisk.advisory
    };

    res.status(200).json({ data: enriched });
  } catch (error) {
    next(error);
  }
};

exports.updateOutbreakStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    const allowed = ['active', 'contained', 'resolved'];
    if (!status || !allowed.includes(status)) {
      return res.status(400).json({
        error: `status must be one of: ${allowed.join(', ')}`
      });
    }

    const updated = await Outbreak.updateStatus(id, status);
    if (!updated) {
      return res.status(404).json({ error: `Outbreak with ID ${id} not found` });
    }

    res.status(200).json({
      message: `Outbreak status updated to '${status}'`,
      data: updated
    });
  } catch (error) {
    next(error);
  }
};
