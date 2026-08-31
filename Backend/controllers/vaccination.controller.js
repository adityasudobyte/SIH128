const Vaccination = require('../models/vaccination.model');

// Record a new vaccination
exports.createVaccination = async (req, res, next) => {
  try {
    const { animal_id, vaccine_name, date_given, next_due_date, administered_by } = req.body;

    if (!vaccine_name || !date_given) {
      return res.status(400).json({ error: 'vaccine_name and date_given are required' });
    }

    const vaccination = await Vaccination.create({
      animal_id,
      vaccine_name,
      date_given,
      next_due_date,
      administered_by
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
    const vaccinations = await Vaccination.findAll({ animal_id });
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
    const vaccination = await Vaccination.findById(id);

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
    const { animal_id, vaccine_name, date_given, next_due_date, administered_by } = req.body;

    const updatedVaccination = await Vaccination.update(id, {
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
    const deleted = await Vaccination.delete(id);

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
