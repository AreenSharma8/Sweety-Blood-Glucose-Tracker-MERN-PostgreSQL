const express = require('express');
const cookieParser = require('cookie-parser');
const cors = require('cors');
const config = require('./config');
const errorHandler = require('./middleware/errorHandler');
const requireAuth = require('./middleware/requireAuth');
const authRoutes = require('./routes/auth');
const readingRoutes = require('./routes/readings');
const reportRoutes = require('./routes/reports');

function createApp() {
  const app = express();

  app.use(cors({ origin: config.clientOrigin, credentials: true }));
  app.use(express.json());
  app.use(cookieParser());

  app.get('/api/health', (req, res) => res.json({ ok: true }));
  app.use('/api/auth', authRoutes);
  app.use('/api/readings', requireAuth, readingRoutes);
  app.use('/api/reports', requireAuth, reportRoutes);

  app.use('/api', (req, res) => res.status(404).json({ errors: { general: 'Not found.' } }));
  app.use(errorHandler);

  return app;
}

module.exports = createApp;
