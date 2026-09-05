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

// Vet-only restricted routes (Phase 5 Decision & Issue A4 Lab Workflow)
router.post('/:id/claim', requireRole('vet', 'admin'), reportController.claimReport);
router.patch('/:id/status', requireRole('vet', 'admin'), reportController.updateReportStatus);
router.patch('/:id/lab-sample', requireRole('vet', 'admin'), reportController.recordLabSample);
router.patch('/:id/lab-referral', requireRole('vet', 'admin'), reportController.recordLabReferral);
router.patch('/:id/lab-result', requireRole('vet', 'admin'), reportController.recordLabResult);
router.get('/:id/events', reportController.getCaseEvents);
router.delete('/:id', requireRole('vet', 'admin'), reportController.deleteReport);

module.exports = router;

