/**
 * Builds the benchmark dataset in a dedicated database (its name must contain "bench").
 *   200 patients x 365 days (~85% of slots filled) ~ 250k readings
 *   1 doctor with the first 50 patients assigned
 * All accounts use the password Bench@12345.
 *
 *   BENCH_DATABASE_URL=... node bench/seed-bench.js
 */
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env'), quiet: true });

const url = process.env.BENCH_DATABASE_URL;
if (!url || !/bench/i.test(new URL(url).pathname)) {
  console.error('Set BENCH_DATABASE_URL to a database whose name contains "bench".');
  process.exit(1);
}
process.env.DATABASE_URL = url;

const bcrypt = require('bcrypt');
const prisma = require('../src/db');
const { todayIso, addDays, toDbDate } = require('../src/lib/dates');
const { SLOT_KEYS } = require('../src/lib/slots');

const PATIENTS = 200;
const DAYS = 365;
const ASSIGNED = 50;
const RANGES = { FASTING: [78, 140], AFTER_BREAKFAST: [110, 210], AFTER_LUNCH: [115, 230], AFTER_DINNER: [105, 220] };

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
  const started = Date.now();
  await prisma.reading.deleteMany();
  await prisma.doctorPatient.deleteMany();
  await prisma.user.deleteMany();

  const passwordHash = await bcrypt.hash('Bench@12345', 10);
  const doctor = await prisma.user.create({
    data: { name: 'Bench Doctor', email: 'bench.doctor@sweety.test', role: 'DOCTOR', passwordHash },
  });
  await prisma.user.createMany({
    data: Array.from({ length: PATIENTS }, (_, i) => ({
      name: `Bench Patient ${i + 1}`,
      email: `bench.patient.${i + 1}@sweety.test`,
      passwordHash,
    })),
  });
  const patients = await prisma.user.findMany({ where: { role: 'PATIENT' }, orderBy: { email: 'asc' }, select: { id: true } });
  await prisma.doctorPatient.createMany({
    data: patients.slice(0, ASSIGNED).map((p) => ({ doctorId: doctor.id, patientId: p.id })),
  });

  const random = mulberry32(2026);
  const today = todayIso();
  let batch = [];
  let total = 0;
  for (const p of patients) {
    for (let d = DAYS; d >= 1; d -= 1) {
      const readingDate = toDbDate(addDays(today, -d));
      for (const slot of SLOT_KEYS) {
        if (random() < 0.15) continue;
        const [min, max] = RANGES[slot];
        batch.push({ userId: p.id, readingDate, slot, valueMgDl: Math.round(min + random() * (max - min)) });
      }
    }
    if (batch.length >= 20000) {
      total += (await prisma.reading.createMany({ data: batch })).count;
      batch = [];
    }
  }
  if (batch.length) total += (await prisma.reading.createMany({ data: batch })).count;
  await prisma.$executeRawUnsafe('ANALYZE');
  console.log(`bench data: ${PATIENTS} patients, ${total} readings, doctor with ${ASSIGNED} patients (${((Date.now() - started) / 1000).toFixed(1)}s)`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
