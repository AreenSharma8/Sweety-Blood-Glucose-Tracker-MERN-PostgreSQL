const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env'), quiet: true });

// Tests run against a separate database so they can wipe tables freely.
if (process.env.NODE_ENV === 'test') {
  if (!process.env.TEST_DATABASE_URL) {
    throw new Error('TEST_DATABASE_URL must be set to run tests');
  }
  process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
}

const config = {
  port: Number(process.env.PORT) || 4000,
  jwtSecret: process.env.JWT_SECRET || (process.env.NODE_ENV === 'production' ? null : 'dev-only-secret'),
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  timeZone: process.env.TZ || 'Asia/Kolkata',
  isProduction: process.env.NODE_ENV === 'production',
  cookieName: 'sweety_token',
  tokenTtlSeconds: 7 * 24 * 60 * 60, // after sign-up
  rememberMeTtlSeconds: 30 * 24 * 60 * 60, // login with "Remember me"
  sessionTtlSeconds: 24 * 60 * 60, // login without it (cookie also ends with the browser session)
};

if (!config.jwtSecret) {
  throw new Error('JWT_SECRET must be set in production');
}

module.exports = config;
