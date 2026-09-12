const db = require('../config/db');
const User = require('../models/user.model');
const otpService = require('../services/otpService');
const { generateToken } = require('../middleware/auth.middleware');

exports.sendOtp = async (req, res, next) => {
  try {
    const { phone, role_intent } = req.body;

    if (!phone) {
      return res.status(400).json({ error: 'phone number is required' });
    }

    const cleanPhone = String(phone).replace(/[\s\-]/g, '').trim();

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

exports.verifyOtp = async (req, res, next) => {
  try {
    const { phone, otp, name, village, block, district } = req.body;

    if (!phone || !otp) {
      return res.status(400).json({ error: 'phone and otp are required' });
    }

    const cleanPhone = String(phone).replace(/[\s\-]/g, '').trim();
    const cleanOtp = String(otp).trim();

    const verification = otpService.verifyOtp(cleanPhone, cleanOtp);
    if (!verification.valid) {
      return res.status(400).json({ error: verification.message });
    }

    let user = await User.findByPhone(cleanPhone);

    if (!user) {
      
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

exports.googleCallback = (req, res, next) => {
  try {
    const user = req.user;
    if (!user) {
      return res.status(401).json({ error: 'Google authentication failed' });
    }

    const token = generateToken(user);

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

exports.getDevToken = async (req, res, next) => {
  try {
    const { role = 'vet', district = null, phone = null } = req.body;
    let user;
    if (role === 'farmer') {
      if (phone) {
        user = await User.findByPhone(phone);
      } else if (district) {
        const { rows } = await db.query(
          "SELECT id, name, phone, email, role, village, block, district, is_demo, created_at FROM users WHERE role = 'farmer' AND is_demo = true AND (district = $1 OR district ILIKE $1) ORDER BY id ASC LIMIT 1",
          [district]
        );
        if (rows.length > 0) user = rows[0];
      }
      if (!user) {
        const { rows } = await db.query(
          "SELECT id, name, phone, email, role, village, block, district, is_demo, created_at FROM users WHERE role = 'farmer' AND is_demo = true ORDER BY id ASC LIMIT 1"
        );
        user = rows[0];
      }
      if (!user) {
        const isHowrah = district && district.toLowerCase() === 'howrah';
        user = await User.createFarmer({
          name: isHowrah ? 'Debabrata Mondal (Bally Dairy Farm)' : 'Livestock Producer',
          phone: isHowrah ? '+919830112233' : '+919800000000',
          village: isHowrah ? 'Bally' : null,
          block: isHowrah ? 'Bally' : null,
          district: district || (isHowrah ? 'Howrah' : 'Pune')
        });
        await db.query(`UPDATE users SET is_demo = true WHERE id = $1`, [user.id]);
        user.is_demo = true;
      }
    } else {
      if (phone) {
        user = await User.findByPhone(phone);
      }
      if (!user && district) {
        const { rows } = await db.query(
          "SELECT id, name, phone, email, role, village, block, district, is_demo, created_at FROM users WHERE role = 'vet' AND is_demo = true AND (district = $1 OR district ILIKE $1) ORDER BY id ASC LIMIT 1",
          [district]
        );
        if (rows.length > 0) user = rows[0];
      }
      if (!user) {
        const { rows: anyVet } = await db.query(
          "SELECT id, name, phone, email, role, village, block, district, is_demo, created_at FROM users WHERE role = 'vet' AND is_demo = true ORDER BY id ASC LIMIT 1"
        );
        user = anyVet[0];
      }
      if (!user) {
        const { rows: createdDemoVet } = await db.query(
          `INSERT INTO users (name, phone, email, role, district, block, is_demo)
           VALUES ($1, $2, $3, 'vet', $4, $5, true)
           RETURNING id, name, phone, email, role, village, block, district, is_demo, created_at`,
          [
            district ? `Dr. Field Vet (${district})` : 'Dr. Sandbox Field Vet',
            '+919999900001',
            'demo.vet@pashuraksha.org',
            district || 'Howrah',
            'Bally'
          ]
        );
        user = createdDemoVet[0];
      }
    }

    // STRICT DEFENSE: Reject any attempt to quick-login into a non-demo (real / pre-provisioned) user!
    if (user && !user.is_demo) {
      console.warn(`[Security Alert] Blocked dev-token login attempt targeting real pre-provisioned account: ${user.name} (${user.email || user.phone})`);
      return res.status(403).json({
        error: 'Forbidden: Quick/Demo login is strictly prohibited for pre-provisioned official accounts. Official veterinarians must authenticate via verified Google Workspace SSO or OTP.'
      });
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

exports.getDemoProfiles = async (req, res, next) => {
  try {
    // Strictly retrieve ONLY accounts explicitly designated as demo (is_demo = true)
    // Any real pre-provisioned veterinarian (Akash, Rajrup, Ishani, Mrigank, Aditya, Priyanshu, etc.) is strictly excluded!
    const vets = await db.query(
      "SELECT id, name, phone, email, role, block, district FROM users WHERE role = 'vet' AND is_demo = true ORDER BY district ASC, id ASC"
    );
    const farmers = await db.query(
      "SELECT id, name, phone, email, role, village, block, district FROM users WHERE role = 'farmer' AND is_demo = true ORDER BY district ASC, id ASC"
    );
    const districtsResult = await db.query(
      "SELECT DISTINCT district FROM users WHERE is_demo = true AND district IS NOT NULL AND district != '' ORDER BY district ASC"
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

