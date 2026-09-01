const Herd = require('../models/herd.model');

// Create a new herd
exports.createHerd = async (req, res, next) => {
  try {
    const { owner_id, animal_type, animal_count, village, block, district, latitude, longitude } = req.body;

    if (!animal_type) {
      return res.status(400).json({ error: 'animal_type is required' });
    }

    const effectiveOwnerId = req.user ? req.user.id : owner_id;

    const herd = await Herd.create({
      owner_id: effectiveOwnerId,
      animal_type,
      animal_count,
      village,
      block,
      district,
      latitude,
      longitude
    });

    res.status(201).json({
      message: 'Herd created successfully',
      data: herd
    });
  } catch (error) {
    next(error);
  }
};

// Get all herds (role-based: farmer sees only own herds, vet sees herds in district)
exports.getHerds = async (req, res, next) => {
  try {
    const { owner_id, district } = req.query;

    let effectiveOwnerId = owner_id;
    let effectiveDistrict = district;

    if (req.user) {
      if (req.user.role === 'farmer') {
        effectiveOwnerId = req.user.id;
      } else if (req.user.role === 'vet') {
        effectiveDistrict = district || req.user.district;
      }
    }

    const herds = await Herd.findAll({ owner_id: effectiveOwnerId, district: effectiveDistrict });
    res.status(200).json({
      count: herds.length,
      data: herds
    });
  } catch (error) {
    next(error);
  }
};

// Get a single herd by ID
exports.getHerdById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const herd = await Herd.findById(id);

    if (!herd) {
      return res.status(404).json({ error: `Herd with ID ${id} not found` });
    }

    if (req.user && req.user.role === 'farmer' && herd.owner_id !== req.user.id) {
      return res.status(403).json({ error: 'Forbidden: You do not have permission to view this herd.' });
    }

    res.status(200).json({ data: herd });
  } catch (error) {
    next(error);
  }
};

// Update a herd
exports.updateHerd = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { animal_type, animal_count, village, block, district, latitude, longitude } = req.body;

    const updatedHerd = await Herd.update(id, {
      animal_type,
      animal_count,
      village,
      block,
      district,
      latitude,
      longitude
    });

    if (!updatedHerd) {
      return res.status(404).json({ error: `Herd with ID ${id} not found` });
    }

    res.status(200).json({
      message: 'Herd updated successfully',
      data: updatedHerd
    });
  } catch (error) {
    next(error);
  }
};

// Delete a herd
exports.deleteHerd = async (req, res, next) => {
  try {
    const { id } = req.params;
    const deleted = await Herd.delete(id);

    if (!deleted) {
      return res.status(404).json({ error: `Herd with ID ${id} not found` });
    }

    res.status(200).json({
      message: `Herd with ID ${id} deleted successfully`
    });
  } catch (error) {
    next(error);
  }
};
