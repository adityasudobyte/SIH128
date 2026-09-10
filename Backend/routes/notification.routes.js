const express = require('express');
const router = express.Router();
const notificationController = require('../controllers/notification.controller');
const { authenticateToken, requireRole } = require('../middleware/auth.middleware');

router.use(authenticateToken);

router.post('/farmer-sms', requireRole('vet', 'admin'), notificationController.sendFarmerSms);
router.post('/outbreak-broadcast', requireRole('vet', 'admin'), notificationController.broadcastOutbreakSms);

module.exports = router;
