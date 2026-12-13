/**
 * Seeds a demo patient with realistic readings for the previous 45 days.
 * Idempotent: re-running resets the demo user's password and replaces their readings.
 *
 *   npm run db:seed      (or: npx prisma db seed)
 */
const bcrypt = require('bcrypt');
const prisma = require('../src/db');
const { BCRYPT_ROUNDS } = require('../src/services/authService');
const { todayIso, addDays, toDbDate } = require('../src/lib/dates');
const { SLOT_KEYS } = require('../src/lib/slots');

const DEMO = { email: 'demo@sweety.test', password: 'Demo@12345', name: 'Demo Patient' };
const DAYS = 45;

// Typical ranges per slot (mg/dl), all inside 70-220.
const RANGES = {
  FASTING: [78, 135],
  AFTER_BREAKFAST: [110, 205],
  AFTER_LUNCH: [115, 220],
  AFTER_DINNER: [105, 210],
};

// Small deterministic PRNG so every run produces the same data.
function mulberry32(seed) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

async function main() {
  const passwordHash = await bcrypt.hash(DEMO.password, BCRYPT_ROUNDS);
  const user = await prisma.user.upsert({
    where: { email: DEMO.email },
    update: { name: DEMO.name, passwordHash },
    create: { email: DEMO.email, name: DEMO.name, passwordHash },
  });

  const random = mulberry32(42);
  const today = todayIso();
  const readings = [];

  for (let daysAgo = DAYS; daysAgo >= 1; daysAgo -= 1) {
    const date = addDays(today, -daysAgo);
    for (const slot of SLOT_KEYS) {
      if (random() < 0.12) continue; // a missed reading now and then
      const [min, max] = RANGES[slot];
      const value = Math.round(min + random() * (max - min));
      readings.push({ userId: user.id, readingDate: toDbDate(date), slot, valueMgDl: value });
    }
  }

  await prisma.$transaction([
    prisma.reading.deleteMany({ where: { userId: user.id } }),
    prisma.reading.createMany({ data: readings }),
  ]);

  console.log(
    `Seeded ${DEMO.email} / ${DEMO.password} with ${readings.length} readings ` +
      `from ${addDays(today, -DAYS)} to ${addDays(today, -1)}.`,
  );
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
