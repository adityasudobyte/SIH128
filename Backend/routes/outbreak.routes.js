const express = require('express');
const router = express.Router();
const outbreakController = require('../controllers/outbreak.controller');
const { authenticateToken, requireRole } = require('../middleware/auth.middleware');

router.use(authenticateToken);
router.use(requireRole('vet', 'admin'));

router.get('/', outbreakController.getOutbreaks);
router.get('/:id', outbreakController.getOutbreakById);
router.patch('/:id/status', outbreakController.updateOutbreakStatus);

module.exports = router;
