const express = require('express');
const router = express.Router();
const herdController = require('../controllers/herd.controller');
const { authenticateToken } = require('../middleware/auth.middleware');

// All herd routes require authentication
router.use(authenticateToken);

router.post('/', herdController.createHerd);
router.get('/', herdController.getHerds);
router.get('/:id', herdController.getHerdById);
router.patch('/:id', herdController.updateHerd);
router.put('/:id', herdController.updateHerd);
router.delete('/:id', herdController.deleteHerd);

module.exports = router;
