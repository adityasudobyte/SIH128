const express = require('express');
const router = express.Router();
const reportController = require('../controllers/report.controller');
const { authenticateToken, requireRole } = require('../middleware/auth.middleware');

router.use(authenticateToken);

router.post('/', reportController.createReport);
router.get('/', reportController.getReports);
router.get('/:id', reportController.getReportById);

router.post('/:id/claim', requireRole('vet', 'admin'), reportController.claimReport);
router.patch('/:id/status', requireRole('vet', 'admin'), reportController.updateReportStatus);
router.patch('/:id/lab-sample', requireRole('vet', 'admin'), reportController.recordLabSample);
router.patch('/:id/lab-referral', requireRole('vet', 'admin'), reportController.recordLabReferral);
router.patch('/:id/lab-result', requireRole('vet', 'admin'), reportController.recordLabResult);
router.get('/:id/events', reportController.getCaseEvents);
router.delete('/:id', requireRole('vet', 'admin'), reportController.deleteReport);

module.exports = router;

