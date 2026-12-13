import { describe, expect, test } from 'vitest';
import { logbookToCsv, toCsv } from './csv';
import { SLOTS } from './slots';

describe('csv', () => {
  test('quotes cells containing commas, quotes or new lines', () => {
    expect(toCsv([['a', 'b,c', 'say "hi"', 'x\ny']])).toBe('a,"b,c","say ""hi""","x\ny"');
  });

  test('logbook CSV has a header, one row per day with blanks for missing slots, and an average row', () => {
    const logbook = {
      rows: [
        { date: '2026-11-01', values: { FASTING: 95, AFTER_BREAKFAST: null, AFTER_LUNCH: 145, AFTER_DINNER: null }, average: 120 },
        { date: '2026-11-02', values: { FASTING: null, AFTER_BREAKFAST: null, AFTER_LUNCH: null, AFTER_DINNER: null }, average: null },
      ],
      bySlot: [
        { slot: 'FASTING', stats: { average: 95 } },
        { slot: 'AFTER_BREAKFAST', stats: null },
        { slot: 'AFTER_LUNCH', stats: { average: 145 } },
        { slot: 'AFTER_DINNER', stats: null },
      ],
      stats: { average: 120 },
    };

    expect(logbookToCsv(logbook, SLOTS).split('\n')).toEqual([
      'Date,Morning (fasting) (mg/dL),After breakfast (mg/dL),After lunch (mg/dL),After dinner (mg/dL),Day average (mg/dL)',
      '2026-11-01,95,,145,,120',
      '2026-11-02,,,,,',
      'Average,95,,145,,120',
    ]);
  });
});
