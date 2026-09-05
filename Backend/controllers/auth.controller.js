const db = require('../config/db');
const User = require('../models/user.model');
const otpService = require('../services/otpService');
const { generateToken } = require('../middleware/auth.middleware');

/**
 * Step 1: Send OTP to Phone Number (Farmer or Vet)
 */
exports.sendOtp = async (req, res, next) => {
  try {
    const { phone, role_intent } = req.body;

    if (!phone) {
      return res.status(400).json({ error: 'phone number is required' });
    }

    const cleanPhone = String(phone).replace(/[\s\-]/g, '').trim();

    // Phase 5 Decision 4 & 5: If user claims to be a Vet Official, verify pre-provisioning
    if (role_intent === 'vet') {
      const existingVet = await User.findByPhone(cleanPhone);
      if (!existingVet || (existingVet.role !== 'vet' && existingVet.role !== 'admin')) {
        return res.status(403).json({
          error: `Unauthorized: No pre-provisioned Vet Official account exists for phone number '${cleanPhone}'. Self-registration as Vet is prohibited.`
        });
      }
    }

    const otpResult = await otpService.generateAndSendOtp(cleanPhone);

    res.status(200).json({
      message: otpResult.message,
      phone: cleanPhone,
      expires_in_seconds: otpResult.expires_in_seconds
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Step 2: Verify OTP and Issue JWT Token
 */
exports.verifyOtp = async (req, res, next) => {
  try {
    const { phone, otp, name, village, block, district } = req.body;

    if (!phone || !otp) {
      return res.status(400).json({ error: 'phone and otp are required' });
    }

    const cleanPhone = String(phone).replace(/[\s\-]/g, '').trim();
    const cleanOtp = String(otp).trim();

    // 1. Verify OTP
    const verification = otpService.verifyOtp(cleanPhone, cleanOtp);
    if (!verification.valid) {
      return res.status(400).json({ error: verification.message });
    }

    // 2. Lookup or Provision User
    let user = await User.findByPhone(cleanPhone);

    if (!user) {
      // Auto-register as Farmer (Safe default)
      user = await User.createFarmer({
        name,
        phone: cleanPhone,
        village,
        block,
        district
      });
      console.log(`[Auth Controller] Auto-registered new Farmer: ${user.name} (${user.phone})`);
    } else {
      console.log(`[Auth Controller] Existing user logged in: ${user.name} (Role: ${user.role})`);
    }

    // 3. Generate JWT Token
    const token = generateToken(user);

    res.status(200).json({
      message: 'Authentication successful',
      token,
      user: {
        id: user.id,
        name: user.name,
        phone: user.phone,
        email: user.email || null,
        role: user.role,
        village: user.village || null,
        block: user.block || null,
        district: user.district || null
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Google OAuth Callback handler for Vet Officials
 */
exports.googleCallback = (req, res, next) => {
  try {
    const user = req.user;
    if (!user) {
      return res.status(401).json({ error: 'Google authentication failed' });
    }

    const token = generateToken(user);

    // If client requested JSON response or via API tester
    if (req.headers.accept && req.headers.accept.includes('application/json')) {
      return res.status(200).json({
        message: 'Google authentication successful',
        token,
        user: {
          id: user.id,
          name: user.name,
          phone: user.phone,
          email: user.email,
          role: user.role,
          district: user.district
        }
      });
    }

    // Otherwise render clean success HTML returning token & script to notify parent window / redirect
    res.send(`
      <!DOCTYPE html>
      <html>
        <head><title>PashuRaksha Google Authentication</title></head>
        <body style="font-family: sans-serif; display: flex; justify-content: center; align-items: center; height: 100vh; margin: 0; background: #0f172a; color: white;">
          <div style="text-align: center; background: #1e293b; padding: 2rem; border-radius: 12px; border: 1px solid #334155;">
            <h2 style="color: #22c55e; margin-bottom: 0.5rem;">Vet Authentication Successful!</h2>
            <p>Welcome, ${user.name} (${user.email})</p>
            <p style="color: #94a3b8; font-size: 0.9rem;">Redirecting to Dashboard...</p>
          </div>
          <script>
            const authPayload = {
              token: "${token}",
              user: ${JSON.stringify(user)}
            };
            // Set all standard local storage auth keys
            localStorage.setItem('pashu_token', authPayload.token);
            localStorage.setItem('token', authPayload.token);
            localStorage.setItem('pashu_user', JSON.stringify(authPayload.user));

            if (window.opener) {
              window.opener.postMessage({ type: 'GOOGLE_AUTH_SUCCESS', payload: authPayload }, '*');
              window.close();
            } else {
              window.location.href = '/dashboard';
            }
          </script>
        </body>
      </html>
    `);
  } catch (error) {
    next(error);
  }
};

/**
 * Get current logged in user profile
 */
exports.getCurrentUser = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    const profile = {
      id: user.id,
      name: user.name,
      phone: user.phone,
      email: user.email || null,
      role: user.role,
      village: user.village || null,
      block: user.block || null,
      district: user.district || null,
      created_at: user.created_at
    };

    res.status(200).json({
      user: profile,
      data: profile
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Dev / Demo session token generator for seamless testing
 */
exports.getDevToken = async (req, res, next) => {
  try {
    const { role = 'vet', district = null, phone = null } = req.body;
    let user;
    if (role === 'farmer') {
      if (phone) {
        user = await User.findByPhone(phone);
      } else if (district && district.toLowerCase() === 'howrah') {
        user = await User.findByPhone('+919830112233');
      } else {
        const { rows } = await db.query(
          "SELECT id, name, phone, email, role, village, block, district, created_at FROM users WHERE role = 'farmer' ORDER BY id ASC LIMIT 1"
        );
        user = rows[0];
      }

      if (!user) {
        const isHowrah = district && district.toLowerCase() === 'howrah';
        user = await User.createFarmer({
          name: isHowrah ? 'Debabrata Mondal (Howrah Farmer)' : 'Livestock Farmer',
          phone: isHowrah ? '+919830112233' : '+919800000000',
          village: isHowrah ? 'Bally' : null,
          block: isHowrah ? 'Bally' : null,
          district: district || (isHowrah ? 'Howrah' : null)
        });
      }
    } else {
      if (phone) {
        user = await User.findByPhone(phone);
      }
      if (!user && district) {
        const { rows } = await db.query(
          "SELECT id, name, phone, email, role, village, block, district, created_at FROM users WHERE role = 'vet' AND (district = $1 OR district ILIKE $1) ORDER BY id ASC LIMIT 1",
          [district]
        );
        if (rows.length > 0) user = rows[0];
      }
      if (!user) {
        const { rows: anyVet } = await db.query(
          "SELECT id, name, phone, email, role, village, block, district, created_at FROM users WHERE role = 'vet' ORDER BY id ASC LIMIT 1"
        );
        user = anyVet[0];
      }
      if (!user) {
        user = await User.createVet({
          name: district ? `Veterinary Officer (${district})` : 'Veterinary Officer',
          phone: '+919874470985',
          email: 'vet@pashuraksha.gov.in',
          district: district || null,
          block: null
        });
      }
    }
    const token = generateToken(user);
    res.status(200).json({
      token,
      user: {
        id: user.id,
        name: user.name,
        phone: user.phone,
        email: user.email || null,
        role: user.role,
        village: user.village || null,
        block: user.block || null,
        district: user.district || null
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Dynamic directory of demo profiles & districts strictly from the database
 */
exports.getDemoProfiles = async (req, res, next) => {
  try {
    const vets = await db.query(
      "SELECT id, name, phone, email, role, block, district FROM users WHERE role = 'vet' ORDER BY id ASC"
    );
    const farmers = await db.query(
      "SELECT id, name, phone, email, role, block, district FROM users WHERE role = 'farmer' ORDER BY id ASC LIMIT 6"
    );
    const districtsResult = await db.query(
      "SELECT DISTINCT district FROM users WHERE district IS NOT NULL AND district != '' UNION SELECT DISTINCT district FROM reports WHERE district IS NOT NULL AND district != '' ORDER BY district ASC"
    );
    res.status(200).json({
      vets: vets.rows,
      farmers: farmers.rows,
      districts: districtsResult.rows.map(r => r.district)
    });
  } catch (error) {
    next(error);
  }
};

