/**
 * Seeds demo data (all names are fictional):
 *   - Ananya Iyer     demo@sweety.test / Demo@12345          45 days, steady readings
 *   - Rahul Verma     rahul.verma@sweety.test / Demo@12345   60 days, higher after meals
 *   - Meera Nair      meera.nair@sweety.test / Demo@12345    30 days, lower values, irregular logging
 *   - 50 more patients (firstname.lastname@sweety.test / Demo@12345) with varied patterns,
 *     history lengths and logging habits, including two new patients with no readings yet
 *   - Dr. Kavita Rao  doctor@sweety.test / Doctor@12345      all patients assigned (read-only)
 * Idempotent: re-running resets these users' passwords and replaces only their readings.
 *
 *   npm run db:seed      (or: npx prisma db seed)
 */
const bcrypt = require('bcrypt');
const prisma = require('../src/db');
const { connectCache, disconnectCache, invalidatePatient } = require('../src/lib/cache');
const { BCRYPT_ROUNDS } = require('../src/services/authService');
const { todayIso, addDays, toDbDate } = require('../src/lib/dates');
const { SLOT_KEYS } = require('../src/lib/slots');

// Typical ranges per slot (mg/dl) for each demo profile, all inside 40-600.
const PROFILES = {
  steady: { skip: 0.12, ranges: null }, // uses RANGES below
  postMealHigh: {
    skip: 0.1,
    ranges: { FASTING: [95, 150], AFTER_BREAKFAST: [140, 235], AFTER_LUNCH: [150, 245], AFTER_DINNER: [135, 230] },
  },
  lowIrregular: {
    skip: 0.4,
    ranges: { FASTING: [72, 112], AFTER_BREAKFAST: [95, 160], AFTER_LUNCH: [100, 165], AFTER_DINNER: [92, 155] },
  },
  wellControlled: {
    skip: 0.06,
    ranges: { FASTING: [80, 110], AFTER_BREAKFAST: [105, 150], AFTER_LUNCH: [110, 160], AFTER_DINNER: [100, 150] },
  },
  highFasting: {
    skip: 0.15,
    ranges: { FASTING: [130, 190], AFTER_BREAKFAST: [160, 250], AFTER_LUNCH: [150, 240], AFTER_DINNER: [145, 230] },
  },
  occasional: {
    skip: 0.6,
    ranges: { FASTING: [85, 150], AFTER_BREAKFAST: [120, 215], AFTER_LUNCH: [125, 225], AFTER_DINNER: [115, 210] },
  },
};

const PATIENTS = [
  { email: 'demo@sweety.test', password: 'Demo@12345', name: 'Ananya Iyer', days: 45, seed: 42, profile: 'steady' },
  { email: 'rahul.verma@sweety.test', password: 'Demo@12345', name: 'Rahul Verma', days: 60, seed: 7, profile: 'postMealHigh' },
  { email: 'meera.nair@sweety.test', password: 'Demo@12345', name: 'Meera Nair', days: 30, seed: 99, profile: 'lowIrregular' },
];
// The wider roster (fictional names). Profile, history length and logging gaps are derived
// from the position in the list so every run produces the same data.
const ROSTER_NAMES = [
  'Aarav Sharma', 'Priya Menon', 'Vikram Singh', 'Sneha Kulkarni', 'Arjun Reddy',
  'Kavya Pillai', 'Rohan Gupta', 'Divya Krishnan', 'Aditya Joshi', 'Pooja Desai',
  'Karthik Subramanian', 'Neha Agarwal', 'Siddharth Rao', 'Ishita Banerjee', 'Manish Patel',
  'Lakshmi Narayanan', 'Varun Malhotra', 'Anjali Bhat', 'Harish Iyengar', 'Ritu Chawla',
  'Suresh Babu', 'Deepa Hegde', 'Nikhil Saxena', 'Swati Mishra', 'Rajesh Pandey',
  'Shalini Das', 'Amit Chatterjee', 'Gayatri Shetty', 'Prakash Naidu', 'Tanvi Kapoor',
  'Imran Qureshi', 'Farah Siddiqui', 'Gurpreet Kaur', 'Harpreet Gill', 'Joseph Thomas',
  'Mary Varghese', 'Sanjay Mehta', 'Bhavana Rao', 'Naveen Kumar', 'Revathi Sundaram',
  'Abhishek Tiwari', 'Madhuri Joshi', 'Kiran Shenoy', 'Sunita Yadav', 'Rakesh Jain',
  'Asha Ramesh', 'Vivek Bhatt', 'Nandini Ghosh', 'Ashok Venkatesh', 'Zoya Khan',
];
const ROSTER_PROFILES = ['steady', 'postMealHigh', 'wellControlled', 'lowIrregular', 'highFasting', 'occasional'];
const ROSTER_DAYS = [30, 45, 60, 90, 21, 75];

const ROSTER = ROSTER_NAMES.map((name, i) => {
  const email = `${name.toLowerCase().replace(/[^a-z ]/g, '').trim().replace(/\s+/g, '.')}@sweety.test`;
  const isNew = i === 24 || i === 49; // two recently registered patients with nothing logged yet
  return {
    email,
    password: 'Demo@12345',
    name,
    days: isNew ? 0 : ROSTER_DAYS[i % ROSTER_DAYS.length],
    // every 7th patient stopped logging about a week ago (5-8 days)
    gapDays: i % 7 === 3 ? 5 + (i % 4) : 0,
    seed: 1000 + i * 17,
    profile: ROSTER_PROFILES[i % ROSTER_PROFILES.length],
  };
});

const ALL_PATIENTS = [...PATIENTS, ...ROSTER];

const DOCTOR = { email: 'doctor@sweety.test', password: 'Doctor@12345', name: 'Dr. Kavita Rao' };

// Demo accounts created by earlier versions of this seed; removed so they don't linger.
const RETIRED_DEMO_EMAILS = ['second.patient@sweety.test'];

// Default ranges per slot (mg/dl) for the 'steady' profile.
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

const hashes = new Map();
async function hashOnce(password) {
  if (!hashes.has(password)) hashes.set(password, await bcrypt.hash(password, BCRYPT_ROUNDS));
  return hashes.get(password);
}

async function upsertUser({ email, password, name }, role) {
  const passwordHash = await hashOnce(password);
  return prisma.user.upsert({
    where: { email },
    update: { name, passwordHash, role },
    create: { email, name, passwordHash, role },
  });
}

/** Realistic readings for the previous `days` days (deterministic per seed). */
function generateReadings(userId, days, seed, profile = PROFILES.steady, gapDays = 0) {
  const random = mulberry32(seed);
  const ranges = profile.ranges ?? RANGES;
  const today = todayIso();
  const readings = [];
  for (let daysAgo = days; daysAgo >= 1 + gapDays; daysAgo -= 1) {
    const date = addDays(today, -daysAgo);
    for (const slot of SLOT_KEYS) {
      if (random() < profile.skip) continue; // a missed reading now and then
      const [min, max] = ranges[slot];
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
  await connectCache(); // only when REDIS_URL is set: drop cached results for the re-seeded accounts
  await prisma.user.deleteMany({ where: { email: { in: RETIRED_DEMO_EMAILS } } });
  const doctor = await upsertUser(DOCTOR, 'DOCTOR');

  let total = 0;
  for (const [i, p] of ALL_PATIENTS.entries()) {
    const user = await upsertUser(p, 'PATIENT');
    const readings = generateReadings(user.id, p.days, p.seed, PROFILES[p.profile], p.gapDays);
    total += readings.length;
    await prisma.$transaction([
      prisma.reading.deleteMany({ where: { userId: user.id } }),
      ...(readings.length ? [prisma.reading.createMany({ data: readings })] : []),
      prisma.doctorPatient.upsert({
        where: { doctorId_patientId: { doctorId: doctor.id, patientId: user.id } },
        update: {},
        create: { doctorId: doctor.id, patientId: user.id },
      }),
    ]);
    await invalidatePatient(user.id, [doctor.id]);
    // name the three featured accounts; summarise the rest
    if (i < PATIENTS.length) {
      console.log(`Patient ${p.email} / ${p.password}: ${readings.length} readings over the last ${p.days} days`);
    }
  }
  console.log(`+ ${ROSTER.length} more patients (firstname.lastname@sweety.test / Demo@12345)`);
  console.log(`${ALL_PATIENTS.length} patients, ${total} readings in total`);
  console.log(`Doctor  ${DOCTOR.email} / ${DOCTOR.password}: assigned to ${ALL_PATIENTS.length} patients`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await disconnectCache();
    await prisma.$disconnect();
  });
