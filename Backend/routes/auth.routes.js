const express = require('express');
const router = express.Router();
const passport = require('../config/passport');
const authController = require('../controllers/auth.controller');
const { authenticateToken } = require('../middleware/auth.middleware');

// Phone + OTP routes (Farmer & Vet)
router.post('/otp/send', authController.sendOtp);
router.post('/otp/verify', authController.verifyOtp);

// Google OAuth routes (Vet Officials only)
router.get(
  '/google',
  passport.authenticate('google', {
    scope: ['profile', 'email'],
    session: false
  })
);

router.get(
  '/google/callback',
  passport.authenticate('google', {
    session: false,
    failureRedirect: '/api/auth/google/failure'
  }),
  authController.googleCallback
);

router.get('/google/failure', (req, res) => {
  res.status(403).json({
    error: 'Google authentication failed: Unauthorized. No pre-provisioned Vet Official account exists for this Google account.'
  });
});

// Current User Profile (Protected)
router.get('/me', authenticateToken, authController.getCurrentUser);

module.exports = router;
