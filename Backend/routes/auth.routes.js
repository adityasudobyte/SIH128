const express = require('express');
const router = express.Router();
const passport = require('../config/passport');
const authController = require('../controllers/auth.controller');
const { authenticateToken } = require('../middleware/auth.middleware');

// Phone + OTP routes (Farmer & Vet)
router.post('/otp/send', authController.sendOtp);
router.post('/send-otp', authController.sendOtp);
router.post('/otp/verify', authController.verifyOtp);
router.post('/verify-otp', authController.verifyOtp);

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
  const errMsg = 'Google authentication failed: No pre-provisioned Vet Official account exists for this Google account.';
  if (req.headers.accept && req.headers.accept.includes('application/json')) {
    return res.status(403).json({ error: errMsg });
  }
  res.status(403).send(`
    <!DOCTYPE html>
    <html>
      <head><title>Authentication Failed</title></head>
      <body style="font-family: sans-serif; display: flex; justify-content: center; align-items: center; height: 100vh; margin: 0; background: #0f172a; color: white;">
        <div style="text-align: center; background: #1e293b; padding: 2rem; border-radius: 12px; border: 1px solid #ef4444; max-width: 400px;">
          <h2 style="color: #ef4444; margin-bottom: 0.5rem;">Access Denied</h2>
          <p style="color: #cbd5e1; font-size: 0.95rem;">${errMsg}</p>
          <p style="color: #94a3b8; font-size: 0.85rem;">Closing window...</p>
        </div>
        <script>
          if (window.opener) {
            window.opener.postMessage({ type: 'GOOGLE_AUTH_FAILURE', error: "${errMsg}" }, '*');
            setTimeout(() => window.close(), 1800);
          } else {
            setTimeout(() => { window.location.href = '/login?error=oauth_failed'; }, 2000);
          }
        </script>
      </body>
    </html>
  `);
});

// Dev token route for seamless UI testing
router.post('/dev-token', authController.getDevToken);
router.get('/demo-profiles', authController.getDemoProfiles);

// Current User Profile (Protected)
router.get('/me', authenticateToken, authController.getCurrentUser);

module.exports = router;
