const { z } = require('zod');
const config = require('../config');

// All dates in the API are calendar dates as 'YYYY-MM-DD' strings. They are
// stored in a Postgres DATE column, which Prisma maps to a JS Date at UTC midnight.

const isoDate = z.iso.date();

/** True for a real calendar date in YYYY-MM-DD form (rejects 2026-02-30). */
function isValidIsoDate(value) {
  if (typeof value !== 'string' || !isoDate.safeParse(value).success) return false;
  return toDbDate(value).toISOString().slice(0, 10) === value;
}

/** Today's date in the configured time zone (TZ, default Asia/Kolkata). */
function todayIso(timeZone = config.timeZone, now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

const toDbDate = (iso) => new Date(`${iso}T00:00:00.000Z`);
const fromDbDate = (date) => date.toISOString().slice(0, 10);

function addDays(iso, days) {
  const d = toDbDate(iso);
  d.setUTCDate(d.getUTCDate() + days);
  return fromDbDate(d);
}

const pad = (n) => String(n).padStart(2, '0');

/** First day of the month containing `iso`. */
const startOfMonth = (iso) => `${iso.slice(0, 7)}-01`;

/** The whole calendar month before the month containing `iso`. 15 Jan 2027 -> 1 Dec 2026 to 31 Dec 2026. */
function previousMonthRange(iso) {
  let year = Number(iso.slice(0, 4));
  let month = Number(iso.slice(5, 7)) - 1; // 1-based previous month
  if (month === 0) {
    month = 12;
    year -= 1;
  }
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate(); // day 0 of next month
  return { from: `${year}-${pad(month)}-01`, to: `${year}-${pad(month)}-${pad(lastDay)}` };
}

/** 'YYYY-MM' -> { from: 'YYYY-MM-01', to: last day of that month }, or null if malformed. */
function monthRange(ym) {
  if (typeof ym !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])$/.test(ym)) return null;
  const year = Number(ym.slice(0, 4));
  const month = Number(ym.slice(5, 7));
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return { from: `${ym}-01`, to: `${ym}-${pad(lastDay)}` };
}

/** Every date from `from` to `to`, inclusive. */
function eachDay(from, to) {
  const out = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
}

module.exports = {
  isValidIsoDate,
  todayIso,
  toDbDate,
  fromDbDate,
  addDays,
  startOfMonth,
  previousMonthRange,
  monthRange,
  eachDay,
};
