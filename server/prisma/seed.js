/**
 * Seeds demo data:
 *   - Demo Patient     demo@sweety.test / Demo@12345        45 days of readings
 *   - Second Patient   second.patient@sweety.test / Demo@12345   20 days of readings
 *   - Dr. Demo Doctor  doctor@sweety.test / Doctor@12345    both patients assigned (read-only)
 * Idempotent: re-running resets these users' passwords and replaces only their readings.
 *
 *   npm run db:seed      (or: npx prisma db seed)
 */
const bcrypt = require('bcrypt');
const prisma = require('../src/db');
const { BCRYPT_ROUNDS } = require('../src/services/authService');
const { todayIso, addDays, toDbDate } = require('../src/lib/dates');
const { SLOT_KEYS } = require('../src/lib/slots');

const PATIENTS = [
  { email: 'demo@sweety.test', password: 'Demo@12345', name: 'Demo Patient', days: 45, seed: 42 },
  { email: 'second.patient@sweety.test', password: 'Demo@12345', name: 'Second Patient', days: 20, seed: 7 },
];
const DOCTOR = { email: 'doctor@sweety.test', password: 'Doctor@12345', name: 'Dr. Demo Doctor' };

// Typical ranges per slot (mg/dl), all inside 70-220.
const RANGES = {
  FASTING: [78, 135],
  AFTER_BREAKFAST: [110, 205],
  AFTER_LUNCH: [115, 220],
  AFTER_DINNER: [105, 210],
};

// Typical time each slot is logged (minutes after local midnight in Asia/Kolkata, UTC+5:30),
// so the app shows realistic 'logged at' times instead of the moment the seed ran.
const LOGGED_AT = { FASTING: 7 * 60 + 45, AFTER_BREAKFAST: 10 * 60 + 15, AFTER_LUNCH: 14 * 60 + 15, AFTER_DINNER: 20 * 60 + 45 };
const IST_OFFSET_MINUTES = 330;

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

async function upsertUser({ email, password, name }, role) {
  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  return prisma.user.upsert({
    where: { email },
    update: { name, passwordHash, role },
    create: { email, name, passwordHash, role },
  });
}

/** Realistic readings for the previous `days` days (deterministic per seed). */
function generateReadings(userId, days, seed) {
  const random = mulberry32(seed);
  const today = todayIso();
  const readings = [];
  for (let daysAgo = days; daysAgo >= 1; daysAgo -= 1) {
    const date = addDays(today, -daysAgo);
    for (const slot of SLOT_KEYS) {
      if (random() < 0.12) continue; // a missed reading now and then
      const [min, max] = RANGES[slot];
      const value = Math.round(min + random() * (max - min));
      const minutes = LOGGED_AT[slot] + Math.round(random() * 40) - IST_OFFSET_MINUTES;
      const loggedAt = new Date(toDbDate(date).getTime() + minutes * 60_000);
      readings.push({
        userId,
        readingDate: toDbDate(date),
        slot,
        valueMgDl: value,
        createdAt: loggedAt,
        updatedAt: loggedAt,
      });
    }
  }
  return readings;
}

async function main() {
  const doctor = await upsertUser(DOCTOR, 'DOCTOR');

  for (const p of PATIENTS) {
    const user = await upsertUser(p, 'PATIENT');
    const readings = generateReadings(user.id, p.days, p.seed);
    await prisma.$transaction([
      prisma.reading.deleteMany({ where: { userId: user.id } }),
      prisma.reading.createMany({ data: readings }),
      prisma.doctorPatient.upsert({
        where: { doctorId_patientId: { doctorId: doctor.id, patientId: user.id } },
        update: {},
        create: { doctorId: doctor.id, patientId: user.id },
      }),
    ]);
    console.log(`Patient ${p.email} / ${p.password}: ${readings.length} readings over the last ${p.days} days`);
  }
  console.log(`Doctor  ${DOCTOR.email} / ${DOCTOR.password}: assigned to ${PATIENTS.length} patients`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
