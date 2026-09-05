const express = require('express');
const router = express.Router();
const notificationController = require('../controllers/notification.controller');
const { authenticateToken, requireRole } = require('../middleware/auth.middleware');

// Notification endpoints require valid auth
router.use(authenticateToken);

// Vet and Admin only routes
router.post('/farmer-sms', requireRole('vet', 'admin'), notificationController.sendFarmerSms);
router.post('/outbreak-broadcast', requireRole('vet', 'admin'), notificationController.broadcastOutbreakSms);

module.exports = router;
