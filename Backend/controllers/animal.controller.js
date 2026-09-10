const Animal = require('../models/animal.model');
const Herd = require('../models/herd.model');
const Vaccination = require('../models/vaccination.model');
const db = require('../config/db');

// Create a new animal (with auto-provisioning herd & optional initial vaccine)
exports.createAnimal = async (req, res, next) => {
  try {
    let { herd_id, tag_id, species, age_years, date_of_birth, initial_vaccine, vaccine_name, vaccine_date } = req.body;

    if (!species) {
      return res.status(400).json({ error: 'species is required (e.g. cattle, buffalo, goat, sheep)' });
    }

    const ALLOWED_SPECIES = ['cattle', 'cow', 'buffalo', 'goat', 'sheep'];
    const cleanSpecies = String(species).trim().toLowerCase();
    if (!ALLOWED_SPECIES.includes(cleanSpecies)) {
      return res.status(400).json({
        error: `Species '${species}' is not supported under ruminant livestock registry.`,
        supported_species: ['Cattle', 'Buffalo', 'Goat', 'Sheep'],
        advisory: 'PashuRaksha herd registry is specifically calibrated for cloven-hoofed ruminants (Cattle, Buffalo, Goat, Sheep).'
      });
    }

    // Auto-resolve or create herd for farmer
    if (!herd_id && req.user) {
      const existingHerd = await db.query('SELECT id FROM herds WHERE owner_id = $1 LIMIT 1', [req.user.id]);
      if (existingHerd.rows.length > 0) {
        herd_id = existingHerd.rows[0].id;
      } else {
        const newHerd = await Herd.create({
          owner_id: req.user.id,
          animal_type: species.toLowerCase(),
          animal_count: 1,
          village: req.user.village || null,
          block: req.user.block || null,
          district: req.user.district || null
        });
        herd_id = newHerd.id;
      }
    }

    // If still no herd_id (guest farmer fallback), associate with first available or default herd
    if (!herd_id) {
      const fallbackHerd = await db.query('SELECT id FROM herds LIMIT 1');
      if (fallbackHerd.rows.length > 0) {
        herd_id = fallbackHerd.rows[0].id;
      } else {
        const defaultHerd = await Herd.create({
          animal_type: species.toLowerCase(),
          animal_count: 1,
          village: null,
          block: null,
          district: null
        });
        herd_id = defaultHerd.id;
      }
    }

    const animal = await Animal.create({
      herd_id,
      tag_id: (tag_id && String(tag_id).trim()) ? String(tag_id).trim() : null,
      species,
      age_years,
      date_of_birth
    });

    // Optional Initial Vaccine attachment
    const vacName = initial_vaccine || vaccine_name;
    if (vacName && vacName.trim()) {
      try {
        await Vaccination.create({
          animal_id: animal.id,
          vaccine_name: vacName,
          date_given: vaccine_date || new Date().toISOString().split('T')[0],
          next_due_date: new Date(Date.now() + 180 * 86400000).toISOString().split('T')[0],
          administered_by: 'Dr. Official'
        });
      } catch (vErr) {
        console.warn('[Animal Controller] Initial vaccine creation warning:', vErr.message);
      }
    }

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
    const cleanId = parseInt(id, 10);
    if (isNaN(cleanId) || cleanId <= 0) {
      return res.status(400).json({ error: `Invalid animal ID '${id}'. ID must be a positive integer.` });
    }

    const animal = await Animal.findById(cleanId);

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
    const cleanId = parseInt(id, 10);
    if (isNaN(cleanId) || cleanId <= 0) {
      return res.status(400).json({ error: `Invalid animal ID '${id}'. ID must be a positive integer.` });
    }

    const { herd_id, tag_id, species, age_years, date_of_birth } = req.body;

    const updatedAnimal = await Animal.update(cleanId, {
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
    const cleanId = parseInt(id, 10);
    if (isNaN(cleanId) || cleanId <= 0) {
      return res.status(400).json({ error: `Invalid animal ID '${id}'. ID must be a positive integer.` });
    }

    const deleted = await Animal.delete(cleanId);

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
