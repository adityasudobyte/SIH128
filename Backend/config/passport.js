const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const User = require('../models/user.model');

const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID;
const GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET;

const isVercel = process.env.VERCEL || process.env.NODE_ENV === 'production';
const rawCallback = process.env.GOOGLE_CALLBACK_URL;
const GOOGLE_CALLBACK_URL = (rawCallback && !rawCallback.includes('localhost'))
  ? rawCallback
  : (isVercel ? 'https://pashuraksha-pearl.vercel.app/api/auth/google/callback' : (rawCallback || 'http://localhost:5000/api/auth/google/callback'));

if (GOOGLE_CLIENT_ID && GOOGLE_CLIENT_SECRET) {
  passport.use(
    new GoogleStrategy(
      {
        clientID: GOOGLE_CLIENT_ID,
        clientSecret: GOOGLE_CLIENT_SECRET,
        callbackURL: GOOGLE_CALLBACK_URL
      },
      async (accessToken, refreshToken, profile, done) => {
        try {
          const email = profile.emails && profile.emails[0] ? profile.emails[0].value : null;
          if (!email) {
            return done(null, false, { message: 'No email found in Google profile' });
          }

          console.log(`[Google OAuth] Authenticating Google account: ${email}`);

          // Phase 5 Decision 5: Pre-provisioned ONLY for Vet Officials
          const existingVet = await User.findByEmail(email);

          if (!existingVet) {
            console.warn(`[Google OAuth] Access denied for ${email}: No pre-provisioned Vet account found.`);
            return done(null, false, {
              message: `Unauthorized: No pre-provisioned Vet Official account exists for '${email}'. Please contact your district administrator.`
            });
          }

          if (existingVet.role !== 'vet' && existingVet.role !== 'admin') {
            console.warn(`[Google OAuth] Access denied for ${email}: Role is '${existingVet.role}', not 'vet'.`);
            return done(null, false, {
              message: `Unauthorized: This account has role '${existingVet.role}'. Google sign-in is reserved for Vet Officials.`
            });
          }

          console.log(`[Google OAuth] Successfully authorized Vet Official: ${existingVet.name} (${existingVet.email})`);
          return done(null, existingVet);
        } catch (error) {
          console.error('[Google OAuth] Error during authentication:', error);
          return done(error, null);
        }
      }
    )
  );
} else {
  console.warn('[Passport Warning] GOOGLE_CLIENT_ID or GOOGLE_CLIENT_SECRET is missing. Google OAuth disabled.');
}

// Passport serialization for session-less API
passport.serializeUser((user, done) => done(null, user.id));
passport.deserializeUser(async (id, done) => {
  try {
    const user = await User.findById(id);
    done(null, user);
  } catch (err) {
    done(err, null);
  }
});

module.exports = passport;
