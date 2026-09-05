const Vaccination = require('../models/vaccination.model');
const Animal = require('../models/animal.model');
const db = require('../config/db');

// Record a new vaccination (Issue P2-18 fix)
exports.createVaccination = async (req, res, next) => {
  try {
    const { animal_id, tag_id, vaccine_name, date_given, next_due_date, administered_by } = req.body;

    if (!vaccine_name || !date_given) {
      return res.status(400).json({ error: 'vaccine_name and date_given are required' });
    }

    let targetAnimalId = animal_id ? parseInt(animal_id, 10) : null;

    // If caller provided tag_id or animal_id is missing, look up animal_id dynamically
    if ((!targetAnimalId || isNaN(targetAnimalId)) && tag_id) {
      const animalRes = await db.query('SELECT id FROM animals WHERE tag_id = $1 LIMIT 1', [tag_id]);
      if (animalRes.rows.length > 0) {
        targetAnimalId = animalRes.rows[0].id;
      }
    }

    if (!targetAnimalId || isNaN(targetAnimalId)) {
      return res.status(400).json({ error: 'A valid animal_id or registered tag_id is required to record a vaccination.' });
    }

    // Verify animal actually exists in registry
    const animal = await Animal.findById(targetAnimalId);
    if (!animal) {
      return res.status(404).json({ error: `Animal with ID ${targetAnimalId} not found in livestock registry.` });
    }

    // Determine who receives clinical attribution / credit
    const effectiveAdministeredBy = administered_by || (
      req.user ? (
        req.user.role === 'vet' ? req.user.name : `${req.user.name} (Livestock Owner)`
      ) : 'Local Veterinary Dispensary'
    );

    const vaccination = await Vaccination.create({
      animal_id: targetAnimalId,
      vaccine_name,
      date_given,
      next_due_date,
      administered_by: effectiveAdministeredBy
    });

    res.status(201).json({
      message: 'Vaccination recorded successfully',
      data: vaccination
    });
  } catch (error) {
    next(error);
  }
};

// Get all vaccinations (optional query filter: animal_id)
exports.getVaccinations = async (req, res, next) => {
  try {
    const { animal_id } = req.query;
    let filterAnimalId = undefined;
    if (animal_id !== undefined) {
      filterAnimalId = parseInt(animal_id, 10);
      if (isNaN(filterAnimalId) || filterAnimalId <= 0) {
        return res.status(400).json({ error: "Query param 'animal_id' must be a positive integer." });
      }
    }

    const vaccinations = await Vaccination.findAll({ animal_id: filterAnimalId });
    res.status(200).json({
      count: vaccinations.length,
      data: vaccinations
    });
  } catch (error) {
    next(error);
  }
};

// Get single vaccination by ID
exports.getVaccinationById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const cleanId = parseInt(id, 10);
    if (isNaN(cleanId) || cleanId <= 0) {
      return res.status(400).json({ error: `Invalid vaccination ID '${id}'. ID must be a positive integer.` });
    }

    const vaccination = await Vaccination.findById(cleanId);

    if (!vaccination) {
      return res.status(404).json({ error: `Vaccination record with ID ${id} not found` });
    }

    res.status(200).json({ data: vaccination });
  } catch (error) {
    next(error);
  }
};

// Update vaccination
exports.updateVaccination = async (req, res, next) => {
  try {
    const { id } = req.params;
    const cleanId = parseInt(id, 10);
    if (isNaN(cleanId) || cleanId <= 0) {
      return res.status(400).json({ error: `Invalid vaccination ID '${id}'. ID must be a positive integer.` });
    }

    const { animal_id, vaccine_name, date_given, next_due_date, administered_by } = req.body;

    const updatedVaccination = await Vaccination.update(cleanId, {
      animal_id,
      vaccine_name,
      date_given,
      next_due_date,
      administered_by
    });

    if (!updatedVaccination) {
      return res.status(404).json({ error: `Vaccination record with ID ${id} not found` });
    }

    res.status(200).json({
      message: 'Vaccination record updated successfully',
      data: updatedVaccination
    });
  } catch (error) {
    next(error);
  }
};

// Delete vaccination
exports.deleteVaccination = async (req, res, next) => {
  try {
    const { id } = req.params;
    const cleanId = parseInt(id, 10);
    if (isNaN(cleanId) || cleanId <= 0) {
      return res.status(400).json({ error: `Invalid vaccination ID '${id}'. ID must be a positive integer.` });
    }

    const deleted = await Vaccination.delete(cleanId);

    if (!deleted) {
      return res.status(404).json({ error: `Vaccination record with ID ${id} not found` });
    }

    res.status(200).json({
      message: `Vaccination record with ID ${id} deleted successfully`
    });
  } catch (error) {
    next(error);
  }
};
