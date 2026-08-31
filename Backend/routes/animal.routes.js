const express = require('express');
const router = express.Router();
const animalController = require('../controllers/animal.controller');
const { authenticateToken } = require('../middleware/auth.middleware');

// All animal routes require authentication
router.use(authenticateToken);

router.post('/', animalController.createAnimal);
router.get('/', animalController.getAnimals);
router.get('/:id', animalController.getAnimalById);
router.patch('/:id', animalController.updateAnimal);
router.put('/:id', animalController.updateAnimal);
router.delete('/:id', animalController.deleteAnimal);

module.exports = router;
