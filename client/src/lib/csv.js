/** Quote a CSV cell when needed (commas, quotes, new lines). */
const cell = (value) => {
  const text = value == null ? '' : String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

export const toCsv = (rows) => rows.map((row) => row.map(cell).join(',')).join('\n');

/** CSV for a month logbook: one row per day, one column per slot, then per-slot averages. */
export function logbookToCsv(logbook, slots) {
  const header = ['Date', ...slots.map((s) => `${s.label} (mg/dL)`), 'Day average (mg/dL)'];
  const rows = logbook.rows.map((r) => [r.date, ...slots.map((s) => r.values[s.key] ?? ''), r.average ?? '']);
  const averages = [
    'Average',
    ...slots.map((s) => logbook.bySlot.find((b) => b.slot === s.key)?.stats?.average ?? ''),
    logbook.stats?.average ?? '',
  ];
  return toCsv([header, ...rows, averages]);
}

/** Trigger a browser download of `text` as a CSV file. */
export function downloadCsv(filename, text) {
  const blob = new Blob([`﻿${text}`], { type: 'text/csv;charset=utf-8' }); // BOM so Excel reads UTF-8
  const url = URL.createObjectURL(blob);
  const link = Object.assign(document.createElement('a'), { href: url, download: filename });
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
