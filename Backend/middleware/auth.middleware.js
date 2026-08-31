const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'pashuraksha_super_secret_jwt_key_2026_sih';

/**
 * Generates a signed JWT token for an authenticated user.
 */
function generateToken(user) {
  const payload = {
    id: user.id,
    role: user.role,
    name: user.name,
    phone: user.phone,
    email: user.email || null,
    district: user.district || null
  };

  return jwt.sign(payload, JWT_SECRET, { expiresIn: '30d' });
}

/**
 * Middleware: Verifies the JWT from Authorization: Bearer <token> header.
 */
function authenticateToken(req, res, next) {
  const authHeader = req.headers.authorization;
  const token = authHeader && authHeader.startsWith('Bearer ')
    ? authHeader.split(' ')[1]
    : req.query.token; // Also support query param for testing / OAuth redirect flows

  if (!token) {
    return res.status(401).json({ error: 'Access denied. No authentication token provided.' });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (error) {
    return res.status(401).json({ error: 'Invalid or expired authentication token.' });
  }
}

/**
 * Middleware: Restricts route access to specified roles.
 * Example: requireRole('vet', 'admin')
 */
function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required.' });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        error: `Forbidden: Access restricted to roles [${allowedRoles.join(', ')}]. Your role is '${req.user.role}'.`
      });
    }

    next();
  };
}

module.exports = {
  generateToken,
  authenticateToken,
  requireRole,
  JWT_SECRET
};
