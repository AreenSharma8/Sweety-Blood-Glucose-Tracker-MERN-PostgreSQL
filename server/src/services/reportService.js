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
} = require('../lib/dates');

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
    readings,
    days,
    insights: {
      ...extremes(readings),
      daysWithReadings: days.length,
      daysInRange: daysBetween(range.from, range.to),
    },
    distribution: distribution(readings),
  };
}

module.exports = { buildReport, RANGES, BANDS };
