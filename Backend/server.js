const express = require('express');
const cors = require('cors');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const db = require('./config/db');
const errorHandler = require('./middleware/errorHandler');

// Route imports
const authRoutes = require('./routes/auth.routes');
const herdRoutes = require('./routes/herd.routes');
const animalRoutes = require('./routes/animal.routes');
const vaccinationRoutes = require('./routes/vaccination.routes');
const reportRoutes = require('./routes/report.routes');
const outbreakRoutes = require('./routes/outbreak.routes');
const notificationRoutes = require('./routes/notification.routes');
const passport = require('./config/passport');

const app = express();
const PORT = process.env.PORT || 5000;

// Trust reverse proxy (Vercel / Cloudflare)
app.set('trust proxy', 1);

// Global Middlewares
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(passport.initialize());

// Health Check Route
app.get('/api/health', async (req, res) => {
  try {
    const result = await db.query('SELECT NOW() AS current_time');
    res.status(200).json({
      status: 'healthy',
      message: 'PashuRaksha Backend is online and connected to Neon PostgreSQL',
      timestamp: result.rows[0].current_time
    });
  } catch (error) {
    res.status(500).json({
      status: 'unhealthy',
      error: error.message
    });
  }
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/herds', herdRoutes);
app.use('/api/animals', animalRoutes);
app.use('/api/vaccinations', vaccinationRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/outbreaks', outbreakRoutes);
app.use('/api/notifications', notificationRoutes);

// 404 Route handler
app.use((req, res) => {
  res.status(404).json({ error: `Route not found: ${req.method} ${req.originalUrl}` });
});

// Centralized Error Handling Middleware
app.use(errorHandler);

// Start server
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`PashuRaksha backend server running on port ${PORT}`);
  });
}

module.exports = app;
