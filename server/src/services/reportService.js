const prisma = require('../db');
const MESSAGES = require('../lib/messages');
const { badRequest } = require('../lib/httpError');
const { toReadingDto } = require('./readingService');
const { isValidIsoDate, todayIso, toDbDate, startOfMonth, previousMonthRange } = require('../lib/dates');

const RANGES = {
  daily: (date) => ({ from: date, to: date }),
  'month-to-date': (date) => ({ from: startOfMonth(date), to: date }),
  monthly: (date) => previousMonthRange(date),
};

const roundTo1 = (n) => Math.round(n * 10) / 10;

/**
 * Builds a report for the given type and selected date (defaults to today).
 * Aggregates are computed in SQL; readings are returned for the list/chart.
 */
async function buildReport(userId, type, date = todayIso()) {
  if (!isValidIsoDate(date)) throw badRequest({ date: MESSAGES.dateInvalid });
  const range = RANGES[type](date);
  const where = { userId, readingDate: { gte: toDbDate(range.from), lte: toDbDate(range.to) } };

  // One SQL query: SELECT COUNT(*), MIN, MAX, SUM, AVG ... WHERE user_id = $1 AND reading_date BETWEEN $2 AND $3
  const [agg, rows] = await Promise.all([
    prisma.reading.aggregate({
      where,
      _count: { _all: true },
      _min: { valueMgDl: true },
      _max: { valueMgDl: true },
      _sum: { valueMgDl: true },
      _avg: { valueMgDl: true },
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

  return { type, range, count, stats, readings: rows.map(toReadingDto) };
}

module.exports = { buildReport, RANGES };
