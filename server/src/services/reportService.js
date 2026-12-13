const prisma = require('../db');
const MESSAGES = require('../lib/messages');
const { badRequest } = require('../lib/httpError');
const { toReadingDto } = require('./readingService');
const {
  isValidIsoDate,
  todayIso,
  toDbDate,
  fromDbDate,
  addDays,
  startOfMonth,
  previousMonthRange,
  monthRange,
  eachDay,
} = require('../lib/dates');
const { SLOTS } = require('../lib/slots');

const RANGES = {
  daily: (date) => ({ from: date, to: date }),
  weekly: (date) => ({ from: addDays(date, -6), to: date }), // the 7 days ending on the selected date
  'month-to-date': (date) => ({ from: startOfMonth(date), to: date }),
  monthly: (date) => previousMonthRange(date),
};

/**
 * Neutral value bands for the distribution chart. These are plain numeric ranges,
 * not clinical categories (no thresholds have been clinically configured).
 */
const BANDS = [
  { key: 'under-100', label: 'Under 100', min: 40, max: 99 },
  { key: '100-139', label: '100–139', min: 100, max: 139 },
  { key: '140-179', label: '140–179', min: 140, max: 179 },
  { key: '180-plus', label: '180 and above', min: 180, max: 600 },
];

const roundTo1 = (n) => Math.round(n * 10) / 10;

function daysBetween(from, to) {
  return Math.round((toDbDate(to) - toDbDate(from)) / 86_400_000) + 1;
}

/** The single highest / lowest reading in the range (earliest wins a tie). */
function extremes(readings) {
  let highest = null;
  let lowest = null;
  for (const r of readings) {
    if (!highest || r.value > highest.value) highest = r;
    if (!lowest || r.value < lowest.value) lowest = r;
  }
  const pick = (r) => r && { date: r.date, slot: r.slot, slotLabel: r.slotLabel, value: r.value };
  return { highestReading: pick(highest), lowestReading: pick(lowest) };
}

function distribution(readings) {
  return BANDS.map((band) => ({
    ...band,
    count: readings.filter((r) => r.value >= band.min && r.value <= band.max).length,
  }));
}

/**
 * Builds a report for the given type and selected date (defaults to today).
 * Totals and the per-day breakdown are aggregated in SQL; the readings are
 * returned for the history list, extremes and distribution.
 */
async function buildReport(userId, type, date = todayIso()) {
  if (!isValidIsoDate(date)) throw badRequest({ date: MESSAGES.dateInvalid });
  const range = RANGES[type](date);
  const where = { userId, readingDate: { gte: toDbDate(range.from), lte: toDbDate(range.to) } };

  const [agg, perDay, rows] = await Promise.all([
    // SELECT COUNT(*), MIN, MAX, SUM ... WHERE user_id = $1 AND reading_date BETWEEN $2 AND $3
    prisma.reading.aggregate({
      where,
      _count: { _all: true },
      _min: { valueMgDl: true },
      _max: { valueMgDl: true },
      _sum: { valueMgDl: true },
    }),
    // ... GROUP BY reading_date ORDER BY reading_date
    prisma.reading.groupBy({
      by: ['readingDate'],
      where,
      _count: { _all: true },
      _min: { valueMgDl: true },
      _max: { valueMgDl: true },
      _sum: { valueMgDl: true },
      orderBy: { readingDate: 'asc' },
    }),
    prisma.reading.findMany({ where, orderBy: [{ readingDate: 'asc' }, { slot: 'asc' }] }),
  ]);

  const count = agg._count._all;
  const stats =
    count === 0
      ? null
      : {
          count,
          highest: agg._max.valueMgDl,
          lowest: agg._min.valueMgDl,
          // sum/count from integer SUM avoids float drift from AVG before rounding
          average: roundTo1(agg._sum.valueMgDl / count),
        };

  const days = perDay.map((d) => ({
    date: fromDbDate(d.readingDate),
    count: d._count._all,
    highest: d._max.valueMgDl,
    lowest: d._min.valueMgDl,
    average: roundTo1(d._sum.valueMgDl / d._count._all),
  }));

  const readings = rows.map(toReadingDto);

  return {
    type,
    range,
    count,
    stats,
    // the per-reading list is only shown for a single day; longer ranges use `days`
    ...(type === 'daily' ? { readings } : {}),
    days,
    insights: {
      ...extremes(readings),
      daysWithReadings: days.length,
      daysInRange: daysBetween(range.from, range.to),
    },
    distribution: distribution(readings),
  };
}

/* ---------- doctor-facing reports ---------- */

const SUMMARY_PERIODS = [7, 30, 90];

const statsFrom = (agg) =>
  agg._count._all === 0
    ? null
    : {
        count: agg._count._all,
        highest: agg._max.valueMgDl,
        lowest: agg._min.valueMgDl,
        average: roundTo1(agg._sum.valueMgDl / agg._count._all),
      };

const aggregateFields = {
  _count: { _all: true },
  _min: { valueMgDl: true },
  _max: { valueMgDl: true },
  _sum: { valueMgDl: true },
};

const rangeWhere = (userId, { from, to }) => ({
  userId,
  readingDate: { gte: toDbDate(from), lte: toDbDate(to) },
});

/**
 * Overview for the `days` days ending on `date`: totals, change against the
 * previous period of the same length, per-slot statistics, logging consistency
 * and daily averages. Everything is aggregated in SQL.
 */
async function buildSummary(userId, { date = todayIso(), days = 30 } = {}) {
  if (!isValidIsoDate(date)) throw badRequest({ date: MESSAGES.dateInvalid });
  const period = Number(days);
  if (!SUMMARY_PERIODS.includes(period)) throw badRequest({ days: 'Choose 7, 30 or 90 days.' });

  const range = { from: addDays(date, -(period - 1)), to: date };
  const previousRange = { from: addDays(range.from, -period), to: addDays(range.from, -1) };

  const [current, previous, bySlotRows, perDay] = await Promise.all([
    prisma.reading.aggregate({ where: rangeWhere(userId, range), ...aggregateFields }),
    prisma.reading.aggregate({ where: rangeWhere(userId, previousRange), ...aggregateFields }),
    prisma.reading.groupBy({ by: ['slot'], where: rangeWhere(userId, range), ...aggregateFields }),
    prisma.reading.groupBy({
      by: ['readingDate'],
      where: rangeWhere(userId, range),
      ...aggregateFields,
      orderBy: { readingDate: 'asc' },
    }),
  ]);

  const stats = statsFrom(current);
  const previousStats = statsFrom(previous);
  const slotRows = Object.fromEntries(bySlotRows.map((r) => [r.slot, r]));

  const bySlot = SLOTS.map(({ key, label }) => {
    const row = slotRows[key];
    const slotStats = row ? statsFrom(row) : null;
    return { slot: key, slotLabel: label, expected: period, missed: period - (slotStats?.count ?? 0), stats: slotStats };
  });

  const dayRows = perDay.map((d) => ({ date: fromDbDate(d.readingDate), ...statsFrom(d) }));
  const recorded = stats?.count ?? 0;
  const expected = period * SLOTS.length;

  return {
    days: period,
    range,
    previousRange,
    stats,
    previousStats,
    change: stats && previousStats ? roundTo1(stats.average - previousStats.average) : null,
    bySlot,
    consistency: {
      recorded,
      expected,
      percent: Math.round((recorded / expected) * 100),
      daysWithReadings: dayRows.length,
      completeDays: dayRows.filter((d) => d.count === SLOTS.length).length,
      daysInRange: period,
    },
    daily: dayRows,
  };
}

/**
 * Month logbook: one row per day (up to today) with the value for each slot,
 * plus per-slot and overall statistics for the month.
 */
async function buildLogbook(userId, month = todayIso().slice(0, 7)) {
  const full = monthRange(month);
  if (!full) throw badRequest({ month: 'Please choose a valid month.' });
  const today = todayIso();
  const range = { from: full.from, to: full.to < today ? full.to : today };
  if (range.from > range.to) return { month, range: full, rows: [], stats: null, bySlot: [] };

  const where = rangeWhere(userId, range);
  const [readings, agg, bySlotRows] = await Promise.all([
    prisma.reading.findMany({ where, orderBy: [{ readingDate: 'asc' }, { slot: 'asc' }] }),
    prisma.reading.aggregate({ where, ...aggregateFields }),
    prisma.reading.groupBy({ by: ['slot'], where, ...aggregateFields }),
  ]);

  const byDate = {};
  for (const r of readings) (byDate[fromDbDate(r.readingDate)] ??= {})[r.slot] = r.valueMgDl;

  const rows = eachDay(range.from, range.to).map((date) => {
    const values = byDate[date] ?? {};
    const present = SLOTS.map((s) => values[s.key]).filter((v) => v != null);
    return {
      date,
      values: Object.fromEntries(SLOTS.map((s) => [s.key, values[s.key] ?? null])),
      count: present.length,
      average: present.length ? roundTo1(present.reduce((a, b) => a + b, 0) / present.length) : null,
    };
  });

  const slotRows = Object.fromEntries(bySlotRows.map((r) => [r.slot, r]));
  return {
    month,
    range,
    rows,
    stats: statsFrom(agg),
    bySlot: SLOTS.map(({ key, label }) => ({
      slot: key,
      slotLabel: label,
      stats: slotRows[key] ? statsFrom(slotRows[key]) : null,
    })),
  };
}

/**
 * Cache field for a report: the monthly report depends only on the month it covers,
 * so every date in the following month shares one entry. Null for an invalid date
 * (the request then goes straight to buildReport, which returns the 400).
 */
function reportCacheField(type, date) {
  if (!isValidIsoDate(date)) return null;
  return type === 'monthly' ? `report:monthly:${RANGES.monthly(date).from.slice(0, 7)}` : `report:${type}:${date}`;
}

module.exports = { buildReport, buildSummary, buildLogbook, reportCacheField, RANGES, BANDS, SUMMARY_PERIODS };
