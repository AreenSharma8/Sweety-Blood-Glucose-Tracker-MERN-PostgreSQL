// Applies all Prisma migrations to the database in TEST_DATABASE_URL.
const path = require('path');
const { execSync } = require('child_process');
require('dotenv').config({ path: path.join(__dirname, '..', '.env'), quiet: true });

if (!process.env.TEST_DATABASE_URL) {
  console.error('TEST_DATABASE_URL is not set (see .env.example).');
  process.exit(1);
}

execSync('npx prisma migrate deploy', {
  stdio: 'inherit',
  cwd: path.join(__dirname, '..'),
  env: { ...process.env, DATABASE_URL: process.env.TEST_DATABASE_URL },
});
