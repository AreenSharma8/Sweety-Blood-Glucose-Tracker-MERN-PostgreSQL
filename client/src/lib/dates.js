/*
 * Calendar-date helpers. Dates are 'YYYY-MM-DD' strings everywhere; arithmetic is done
 * in UTC so there is no time-zone or daylight-saving drift.
 */
const pad = (n) => String(n).padStart(2, '0');

export const toIso = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}`; // m is 0-based
export const parseIso = (iso) => {
  const [y, m, d] = iso.split('-').map(Number);
  return { y, m: m - 1, d };
};
const toUtc = (iso) => {
  const { y, m, d } = parseIso(iso);
  return new Date(Date.UTC(y, m, d));
};
const fromUtc = (date) => toIso(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());

/** Today's date in the browser's time zone. The server enforces the real rule. */
export function todayIso(now = new Date()) {
  return toIso(now.getFullYear(), now.getMonth(), now.getDate());
}

export const daysInMonth = (y, m) => new Date(Date.UTC(y, m + 1, 0)).getUTCDate();

export function addDays(iso, days) {
  const d = toUtc(iso);
  d.setUTCDate(d.getUTCDate() + days);
  return fromUtc(d);
}

/** Same day-of-month `n` months away, clamped to the month's length (31 Jan + 1 -> 28/29 Feb). */
export function addMonths(iso, n) {
  const { y, m, d } = parseIso(iso);
  const total = y * 12 + m + n;
  const ny = Math.floor(total / 12);
  const nm = total - ny * 12;
  return toIso(ny, nm, Math.min(d, daysInMonth(ny, nm)));
}

export const minIso = (a, b) => (a < b ? a : b);
export const dayOfWeek = (iso) => toUtc(iso).getUTCDay(); // 0 = Sunday

/** 6x7 grid of ISO dates (Sunday first) covering the given month. */
export function monthGrid(y, m) {
  const first = toIso(y, m, 1);
  const start = addDays(first, -dayOfWeek(first));
  return Array.from({ length: 6 }, (_, w) => Array.from({ length: 7 }, (_, d) => addDays(start, w * 7 + d)));
}

/** Every date from `from` to `to`, inclusive. */
export function eachDay(from, to) {
  const out = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
}

const fmt = (iso, options) => toUtc(iso).toLocaleDateString('en-GB', { timeZone: 'UTC', ...options });

/** '2026-10-15' -> '15 Oct 2026' */
export const formatDate = (iso) => fmt(iso, { day: 'numeric', month: 'short', year: 'numeric' });
/** '2026-10-15' -> 'Thursday, 15 October 2026' */
export const formatLong = (iso) => fmt(iso, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
/** '2026-10-15' -> '15 Oct' */
export const formatDayMonth = (iso) => fmt(iso, { day: 'numeric', month: 'short' });
/** '2026-10-15' -> 'Thu' */
export const formatWeekday = (iso) => fmt(iso, { weekday: 'short' });
/** '2026-10-15' -> 'October 2026' */
export const formatMonthYear = (iso) => fmt(iso, { month: 'long', year: 'numeric' });

/** '15 Oct 2026' for one day, '1 Oct – 15 Oct 2026' for a range in one year. */
export function formatRange({ from, to }) {
  if (from === to) return formatDate(from);
  const sameYear = from.slice(0, 4) === to.slice(0, 4);
  return `${sameYear ? formatDayMonth(from) : formatDate(from)} – ${formatDate(to)}`;
}

/** Local time of an ISO timestamp, e.g. '8:05 am'. */
export const formatTime = (timestamp) =>
  new Date(timestamp).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
