import { addDays, addMonths, daysInMonth, formatMonthYear, formatRange, parseIso, toIso } from './dates';

/** Same range rules as the server (server/src/services/reportService.js). */
export function rangeFor(type, date) {
  const { y, m } = parseIso(date);
  switch (type) {
    case 'daily':
      return { from: date, to: date };
    case 'weekly':
      return { from: addDays(date, -6), to: date };
    case 'month-to-date':
      return { from: toIso(y, m, 1), to: date };
    case 'monthly': {
      const prev = parseIso(addMonths(toIso(y, m, 1), -1));
      return { from: toIso(prev.y, prev.m, 1), to: toIso(prev.y, prev.m, daysInMonth(prev.y, prev.m)) };
    }
    default:
      throw new Error(`Unknown report type ${type}`);
  }
}

export const PERIODS = [
  {
    key: 'daily',
    label: 'Daily',
    periodName: 'day',
    step: (d, dir) => addDays(d, dir),
    triggerLabel: (d) => formatRange(rangeFor('daily', d)),
    describe: () => 'Readings for the selected day.',
    empty: 'No readings on this day',
  },
  {
    key: 'weekly',
    label: 'Weekly',
    periodName: 'week',
    step: (d, dir) => addDays(d, dir * 7),
    triggerLabel: (d) => formatRange(rangeFor('weekly', d)),
    describe: () => 'The 7 days ending on the selected date.',
    empty: 'No readings in this 7-day period',
  },
  {
    key: 'month-to-date',
    label: 'Month-to-date',
    periodName: 'month',
    step: (d, dir) => addMonths(d, dir),
    triggerLabel: (d) => formatRange(rangeFor('month-to-date', d)),
    describe: () => 'From the 1st of the month to the selected date.',
    empty: 'No readings so far this month',
  },
  {
    key: 'monthly',
    label: 'Monthly',
    periodName: 'month',
    step: (d, dir) => addMonths(d, dir),
    triggerLabel: (d) => formatMonthYear(rangeFor('monthly', d).from),
    describe: () => 'The whole calendar month before the selected date’s month.',
    empty: 'No readings in this month',
  },
];

export const periodByKey = (key) => PERIODS.find((p) => p.key === key);
