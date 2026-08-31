const express = require('express');
const router = express.Router();
const reportController = require('../controllers/report.controller');
const { authenticateToken, requireRole } = require('../middleware/auth.middleware');

// All report routes require valid authentication
router.use(authenticateToken);

// Farmer & Vet routes
router.post('/', reportController.createReport);
router.get('/', reportController.getReports);
router.get('/:id', reportController.getReportById);

// Vet-only restricted routes (Phase 5 Decision)
router.patch('/:id/status', requireRole('vet', 'admin'), reportController.updateReportStatus);
router.delete('/:id', requireRole('vet', 'admin'), reportController.deleteReport);

module.exports = router;

