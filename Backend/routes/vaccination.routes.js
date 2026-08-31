const express = require('express');
const router = express.Router();
const vaccinationController = require('../controllers/vaccination.controller');
const { authenticateToken } = require('../middleware/auth.middleware');

// All vaccination routes require authentication
router.use(authenticateToken);

router.post('/', vaccinationController.createVaccination);
router.get('/', vaccinationController.getVaccinations);
router.get('/:id', vaccinationController.getVaccinationById);
router.patch('/:id', vaccinationController.updateVaccination);
router.put('/:id', vaccinationController.updateVaccination);
router.delete('/:id', vaccinationController.deleteVaccination);

module.exports = router;
