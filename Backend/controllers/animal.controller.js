const Animal = require('../models/animal.model');

// Create a new animal
exports.createAnimal = async (req, res, next) => {
  try {
    const { herd_id, tag_id, species, age_years, date_of_birth } = req.body;

    if (!species) {
      return res.status(400).json({ error: 'species is required (e.g. cattle, buffalo, goat, sheep)' });
    }

    const animal = await Animal.create({
      herd_id,
      tag_id,
      species,
      age_years,
      date_of_birth
    });

    res.status(201).json({
      message: 'Animal registered successfully',
      data: animal
    });
  } catch (error) {
    next(error);
  }
};

// Get all animals (role-based: farmer sees only own animals, vet sees animals in district)
exports.getAnimals = async (req, res, next) => {
  try {
    const { herd_id, species, owner_id, district } = req.query;

    let effectiveOwnerId = owner_id;
    let effectiveDistrict = district;

    if (req.user) {
      if (req.user.role === 'farmer') {
        effectiveOwnerId = req.user.id;
      } else if (req.user.role === 'vet') {
        effectiveDistrict = district || req.user.district;
      }
    }

    const animals = await Animal.findAll({
      herd_id,
      species,
      owner_id: effectiveOwnerId,
      district: effectiveDistrict
    });

    res.status(200).json({
      count: animals.length,
      data: animals
    });
  } catch (error) {
    next(error);
  }
};

// Get a single animal by ID with vaccination history
exports.getAnimalById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const animal = await Animal.findById(id);

    if (!animal) {
      return res.status(404).json({ error: `Animal with ID ${id} not found` });
    }

    res.status(200).json({ data: animal });
  } catch (error) {
    next(error);
  }
};

// Update animal
exports.updateAnimal = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { herd_id, tag_id, species, age_years, date_of_birth } = req.body;

    const updatedAnimal = await Animal.update(id, {
      herd_id,
      tag_id,
      species,
      age_years,
      date_of_birth
    });

    if (!updatedAnimal) {
      return res.status(404).json({ error: `Animal with ID ${id} not found` });
    }

    res.status(200).json({
      message: 'Animal updated successfully',
      data: updatedAnimal
    });
  } catch (error) {
    next(error);
  }
};

// Delete animal
exports.deleteAnimal = async (req, res, next) => {
  try {
    const { id } = req.params;
    const deleted = await Animal.delete(id);

    if (!deleted) {
      return res.status(404).json({ error: `Animal with ID ${id} not found` });
    }

    res.status(200).json({
      message: `Animal with ID ${id} deleted successfully`
    });
  } catch (error) {
    next(error);
  }
};
