const Outbreak = require('../models/outbreak.model');

// Get all outbreaks with optional filtering (filtered by vet district if assigned)
exports.getOutbreaks = async (req, res, next) => {
  try {
    const { status, district, disease_id } = req.query;
    const effectiveDistrict = district || (req.user?.role === 'vet' ? req.user.district : undefined);
    const outbreaks = await Outbreak.findAll({ status, district: effectiveDistrict, disease_id });
    res.status(200).json({
      count: outbreaks.length,
      data: outbreaks
    });
  } catch (error) {
    next(error);
  }
};

// Get single outbreak by ID
exports.getOutbreakById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const outbreak = await Outbreak.findById(id);

    if (!outbreak) {
      return res.status(404).json({ error: `Outbreak with ID ${id} not found` });
    }

    res.status(200).json({ data: outbreak });
  } catch (error) {
    next(error);
  }
};

// Update outbreak status (active -> contained -> resolved)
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
