const express = require('express');
const cookieParser = require('cookie-parser');
const cors = require('cors');
const config = require('./config');
const errorHandler = require('./middleware/errorHandler');
const prisma = require('./db');
const { cacheStats } = require('./lib/cache');
const requireAuth = require('./middleware/requireAuth');
const requireRole = require('./middleware/requireRole');
const authRoutes = require('./routes/auth');
const readingRoutes = require('./routes/readings');
const reportRoutes = require('./routes/reports');
const doctorRoutes = require('./routes/doctor');

function createApp() {
  const app = express();
  if (config.trustProxy) app.set('trust proxy', config.trustProxy);
  app.disable('x-powered-by');
  app.set('etag', false); // JSON API: hashing every body costs CPU and nothing here uses conditional GETs

  app.use(cors({ origin: config.clientOrigin, credentials: true }));
  app.use(express.json());
  app.use(cookieParser());

  // liveness (cheap, no I/O) with cache counters; readiness checks the database too
  app.get('/api/health', (req, res) => res.json({ ok: true, cache: cacheStats() }));
  app.get('/api/ready', async (req, res) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      res.json({ ok: true, cache: cacheStats().enabled });
    } catch {
      res.status(503).json({ ok: false });
    }
  });
  app.use('/api/auth', authRoutes);
  // patients manage their own readings and reports; doctors get read-only access to assigned patients
  app.use('/api/readings', requireAuth, requireRole('PATIENT'), readingRoutes);
  app.use('/api/reports', requireAuth, requireRole('PATIENT'), reportRoutes);
  app.use('/api/doctor', requireAuth, requireRole('DOCTOR'), doctorRoutes);

  app.use('/api', (req, res) => res.status(404).json({ errors: { general: 'Not found.' } }));
  app.use(errorHandler);

  return app;
}

module.exports = createApp;
