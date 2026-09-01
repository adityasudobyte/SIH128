const express = require('express');
const router = express.Router();
const outbreakController = require('../controllers/outbreak.controller');
const { authenticateToken, requireRole } = require('../middleware/auth.middleware');

// All outbreak surveillance routes require Vet / Admin authorization
router.use(authenticateToken);
router.use(requireRole('vet', 'admin'));

// Outbreak routes
router.get('/', outbreakController.getOutbreaks);
router.get('/:id', outbreakController.getOutbreakById);
router.patch('/:id/status', outbreakController.updateOutbreakStatus);

module.exports = router;
