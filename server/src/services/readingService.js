const prisma = require('../db');
const { cacheStats, invalidatePatient, patientDoctorsCached } = require('../lib/cache');
const MESSAGES = require('../lib/messages');
const { badRequest, notFound } = require('../lib/httpError');
const { SLOT_KEYS, SLOT_LABELS, MAX_READINGS_PER_DAY } = require('../lib/slots');
const { isValidIsoDate, todayIso, toDbDate, fromDbDate } = require('../lib/dates');

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** API shape of a reading. */
function toReadingDto(r) {
  return {
    id: r.id,
    date: fromDbDate(r.readingDate),
    slot: r.slot,
    slotLabel: SLOT_LABELS[r.slot],
    value: r.valueMgDl,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
  };
}

function parseValue(value) {
  if (value === undefined || value === null || (typeof value === 'string' && value.trim() === '')) {
    return { error: MESSAGES.valueRequired };
  }
  let n = NaN;
  if (typeof value === 'number') n = value;
  else if (typeof value === 'string' && /^-?\d+(\.\d+)?$/.test(value.trim())) n = Number(value.trim());
  if (!Number.isInteger(n) || n < 40 || n > 600) return { error: MESSAGES.valueRange };
  return { value: n };
}

/**
 * Field-level checks (rules 1-4 plus slot). These need no database access, so all
 * failing fields are reported together. Throws a 400 or returns clean input.
 */
function validateReadingInput(body = {}) {
  const errors = {};

  const value = parseValue(body.value);
  if (value.error) errors.value = value.error;

  if (!isValidIsoDate(body.date)) errors.date = MESSAGES.dateInvalid;
  else if (body.date > todayIso()) errors.date = MESSAGES.dateFuture;

  if (!SLOT_KEYS.includes(body.slot)) errors.slot = MESSAGES.slotRequired;

  if (Object.keys(errors).length) throw badRequest(errors);
  return { value: value.value, date: body.date, slot: body.slot };
}

/**
 * Database checks (rules 5-6), run inside the caller's transaction.
 * `excludeId` is the reading being edited, so it never conflicts with itself.
 */
async function assertSlotAvailable(tx, userId, { date, slot }, excludeId) {
  const readingDate = toDbDate(date);
  const notSelf = excludeId ? { NOT: { id: excludeId } } : {};

  const duplicate = await tx.reading.findFirst({ where: { userId, readingDate, slot, ...notSelf } });
  if (duplicate) throw badRequest({ slot: MESSAGES.duplicateSlot(slot) });

  // Defensive: with one reading per slot and four slots this cannot normally be hit.
  const count = await tx.reading.count({ where: { userId, readingDate, ...notSelf } });
  if (count >= MAX_READINGS_PER_DAY) throw badRequest({ general: MESSAGES.maxPerDay });
}

/** The DB unique constraint is the last line of defence against races. */
function mapUniqueViolation(err, slot) {
  if (err.code === 'P2002') return badRequest({ slot: MESSAGES.duplicateSlot(slot) });
  if (err.code === 'P2004' || /readings_value_mg_dl_range/.test(err.message)) {
    return badRequest({ value: MESSAGES.valueRange });
  }
  return err;
}

async function findOwned(tx, userId, id) {
  if (!UUID_RE.test(String(id))) throw notFound('Reading');
  const reading = await tx.reading.findFirst({ where: { id, userId } });
  if (!reading) throw notFound('Reading'); // also covers other users' readings: 404, not 403
  return reading;
}

async function listByDate(userId, date) {
  if (!isValidIsoDate(date)) throw badRequest({ date: MESSAGES.dateInvalid });
  const rows = await prisma.reading.findMany({
    where: { userId, readingDate: toDbDate(date) },
    orderBy: { slot: 'asc' }, // Postgres enums sort in declaration order
  });
  return rows.map(toReadingDto);
}

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

/** Positive integer from a query string, or the fallback. */
function toPositiveInt(raw, fallback) {
  const n = Number(raw);
  return Number.isInteger(n) && n >= 1 ? n : fallback;
}

/** All of a user's readings, newest first, one page at a time. */
async function listPaged(userId, query = {}) {
  const page = toPositiveInt(query.page, 1);
  const limit = Math.min(toPositiveInt(query.limit, DEFAULT_LIMIT), MAX_LIMIT);
  const where = { userId };

  const [total, rows] = await Promise.all([
    prisma.reading.count({ where }),
    prisma.reading.findMany({
      where,
      orderBy: [{ readingDate: 'desc' }, { slot: 'asc' }],
      skip: (page - 1) * limit,
      take: limit,
    }),
  ]);

  return { data: rows.map(toReadingDto), page, limit, total, totalPages: Math.ceil(total / limit) };
}

/** Drop cached results built from this patient's readings (theirs and their doctors' lists). */
async function invalidateCache(userId) {
  if (!cacheStats().enabled) return;
  const doctorIds = await patientDoctorsCached(userId, async () =>
    (await prisma.doctorPatient.findMany({ where: { patientId: userId }, select: { doctorId: true } })).map((l) => l.doctorId),
  );
  await invalidatePatient(userId, doctorIds);
}

async function create(userId, body) {
  const input = validateReadingInput(body);
  try {
    const row = await prisma.$transaction(async (tx) => {
      await assertSlotAvailable(tx, userId, input);
      return tx.reading.create({
        data: { userId, readingDate: toDbDate(input.date), slot: input.slot, valueMgDl: input.value },
      });
    });
    await invalidateCache(userId);
    return toReadingDto(row);
  } catch (err) {
    throw mapUniqueViolation(err, input.slot);
  }
}

async function update(userId, id, body) {
  await findOwned(prisma, userId, id);
  const input = validateReadingInput(body);
  try {
    const row = await prisma.$transaction(async (tx) => {
      await findOwned(tx, userId, id);
      await assertSlotAvailable(tx, userId, input, id);
      return tx.reading.update({
        where: { id },
        data: { readingDate: toDbDate(input.date), slot: input.slot, valueMgDl: input.value },
      });
    });
    await invalidateCache(userId);
    return toReadingDto(row);
  } catch (err) {
    throw mapUniqueViolation(err, input.slot);
  }
}

async function remove(userId, id) {
  await findOwned(prisma, userId, id);
  await prisma.reading.delete({ where: { id } });
  await invalidateCache(userId);
}

module.exports = { validateReadingInput, assertSlotAvailable, listByDate, listPaged, create, update, remove, toReadingDto };
