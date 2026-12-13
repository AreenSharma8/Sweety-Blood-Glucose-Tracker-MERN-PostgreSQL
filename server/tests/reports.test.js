const { prisma, resetDb, loggedInAgent } = require('./helpers');
const { previousMonthRange } = require('../src/lib/dates');

beforeEach(resetDb);
afterAll(() => prisma.$disconnect());

/** Insert readings directly so tests can use past dates in any month. */
async function seed(userId, rows) {
  await prisma.reading.createMany({
    data: rows.map(([date, slot, value]) => ({ userId, readingDate: new Date(`${date}T00:00:00Z`), slot, valueMgDl: value })),
  });
}

describe('daily report', () => {
  test('returns highest, lowest, average rounded to 1 decimal, count and slot-ordered readings', async () => {
    const { agent, user } = await loggedInAgent();
    await seed(user.id, [
      ['2026-10-15', 'AFTER_DINNER', 141],
      ['2026-10-15', 'FASTING', 95],
      ['2026-10-15', 'AFTER_LUNCH', 162],
      ['2026-10-14', 'FASTING', 300], // other day: excluded
    ]);

    const res = await agent.get('/api/reports/daily?date=2026-10-15');

    expect(res.status).toBe(200);
    expect(res.body.range).toEqual({ from: '2026-10-15', to: '2026-10-15' });
    // (95 + 162 + 141) / 3 = 132.666... -> 132.7
    expect(res.body.stats).toEqual({ count: 3, highest: 162, lowest: 95, average: 132.7 });
    expect(res.body.readings.map((r) => r.slotLabel)).toEqual(['Morning (fasting)', 'After lunch', 'After dinner']);
  });
});

describe('empty report', () => {
  test('returns count 0 and stats null; only the daily report carries the per-reading list', async () => {
    const { agent } = await loggedInAgent();
    const res = await agent.get('/api/reports/month-to-date?date=2026-10-15');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ range: { from: '2026-10-01', to: '2026-10-15' }, count: 0, stats: null, days: [] });
    expect(res.body).not.toHaveProperty('readings');
    const daily = await agent.get('/api/reports/daily?date=2026-10-15');
    expect(daily.body.readings).toEqual([]);
  });
});

describe('monthly report boundaries', () => {
  test('15 Jan covers 1 Dec to 31 Dec of the previous year, inclusive', async () => {
    const { agent, user } = await loggedInAgent();
    await seed(user.id, [
      ['2026-11-30', 'FASTING', 400], // before range
      ['2026-12-01', 'FASTING', 100], // first day
      ['2026-12-31', 'AFTER_DINNER', 200], // last day
      ['2027-01-01', 'FASTING', 500], // after range
    ]);

    const res = await agent.get('/api/reports/monthly?date=2027-01-15');

    expect(res.body.range).toEqual({ from: '2026-12-01', to: '2026-12-31' });
    expect(res.body.stats).toEqual({ count: 2, highest: 200, lowest: 100, average: 150 });
  });

  test.each([
    ['2026-10-15', '2026-09-01', '2026-09-30'],
    ['2028-03-10', '2028-02-01', '2028-02-29'], // leap year
    ['2027-03-31', '2027-02-01', '2027-02-28'],
  ])('previous month of %s is %s to %s', (date, from, to) => {
    expect(previousMonthRange(date)).toEqual({ from, to });
  });
});

test('month-to-date runs from the 1st of the month to the selected date', async () => {
  const { agent, user } = await loggedInAgent();
  await seed(user.id, [
    ['2026-09-30', 'FASTING', 300],
    ['2026-10-01', 'FASTING', 90],
    ['2026-10-15', 'FASTING', 110],
    ['2026-10-16', 'FASTING', 500],
  ]);
  const res = await agent.get('/api/reports/month-to-date?date=2026-10-15');
  expect(res.body.stats).toEqual({ count: 2, highest: 110, lowest: 90, average: 100 });
});

describe('weekly report and breakdowns', () => {
  test('covers the 7 days ending on the selected date with per-day averages, extremes and distribution', async () => {
    const { agent, user } = await loggedInAgent();
    await seed(user.id, [
      ['2026-12-06', 'FASTING', 300], // day before the window: excluded
      ['2026-12-07', 'FASTING', 92], // first day of the window
      ['2026-12-07', 'AFTER_LUNCH', 151],
      ['2026-12-11', 'AFTER_DINNER', 158],
      ['2026-12-13', 'FASTING', 104], // selected date: last day
      ['2026-12-13', 'AFTER_BREAKFAST', 185],
      ['2026-12-14', 'FASTING', 500], // after the window: excluded
    ]);

    const res = await agent.get('/api/reports/weekly?date=2026-12-13');

    expect(res.status).toBe(200);
    expect(res.body.range).toEqual({ from: '2026-12-07', to: '2026-12-13' });
    // (92 + 151 + 158 + 104 + 185) / 5 = 138
    expect(res.body.stats).toEqual({ count: 5, highest: 185, lowest: 92, average: 138 });
    expect(res.body.days).toEqual([
      { date: '2026-12-07', count: 2, highest: 151, lowest: 92, average: 121.5 },
      { date: '2026-12-11', count: 1, highest: 158, lowest: 158, average: 158 },
      { date: '2026-12-13', count: 2, highest: 185, lowest: 104, average: 144.5 },
    ]);
    expect(res.body.insights).toMatchObject({
      highestReading: { date: '2026-12-13', slot: 'AFTER_BREAKFAST', value: 185 },
      lowestReading: { date: '2026-12-07', slot: 'FASTING', value: 92 },
      daysWithReadings: 3,
      daysInRange: 7,
    });
    expect(res.body.distribution.map((b) => [b.key, b.count])).toEqual([
      ['under-100', 1],
      ['100-139', 1],
      ['140-179', 2],
      ['180-plus', 1],
    ]);
  });

  test('an empty range still returns an empty breakdown and a zeroed distribution', async () => {
    const { agent } = await loggedInAgent();
    const res = await agent.get('/api/reports/monthly?date=2026-12-13');
    expect(res.body).toMatchObject({
      range: { from: '2026-11-01', to: '2026-11-30' },
      stats: null,
      days: [],
      insights: { highestReading: null, lowestReading: null, daysWithReadings: 0, daysInRange: 30 },
    });
    expect(res.body.distribution.every((b) => b.count === 0)).toBe(true);
  });
});
