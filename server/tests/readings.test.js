const { prisma, resetDb, loggedInAgent } = require('./helpers');
const { todayIso, addDays } = require('../src/lib/dates');

beforeEach(resetDb);
afterAll(() => prisma.$disconnect());

const today = todayIso();
const yesterday = addDays(today, -1);

describe('reading validation', () => {
  // Rules 1-4: each bad input returns HTTP 400 with the exact message on the right field.
  test.each([
    ['value missing', { date: yesterday, slot: 'FASTING' }, 'value', 'Please enter a glucose value.'],
    ['value empty', { value: '', date: yesterday, slot: 'FASTING' }, 'value', 'Please enter a glucose value.'],
    ['value below 40', { value: 39, date: yesterday, slot: 'FASTING' }, 'value', 'Value must be between 40 and 600 mg/dl.'],
    ['value above 600', { value: 601, date: yesterday, slot: 'FASTING' }, 'value', 'Value must be between 40 and 600 mg/dl.'],
    ['value not whole', { value: 120.5, date: yesterday, slot: 'FASTING' }, 'value', 'Value must be between 40 and 600 mg/dl.'],
    ['value not numeric', { value: 'abc', date: yesterday, slot: 'FASTING' }, 'value', 'Value must be between 40 and 600 mg/dl.'],
    ['date missing', { value: 110, slot: 'FASTING' }, 'date', 'Please choose a valid date.'],
    ['date impossible', { value: 110, date: '2026-02-30', slot: 'FASTING' }, 'date', 'Please choose a valid date.'],
    ['date in the future', { value: 110, date: addDays(today, 1), slot: 'FASTING' }, 'date', 'Date cannot be in the future.'],
    ['slot unknown', { value: 110, date: yesterday, slot: 'BRUNCH' }, 'slot', 'Please choose a time slot.'],
  ])('%s', async (_name, body, field, message) => {
    const { agent } = await loggedInAgent();
    const res = await agent.post('/api/readings').send(body);
    expect(res.status).toBe(400);
    expect(res.body.errors[field]).toBe(message);
  });

  // Rule 5: one reading per slot per day, with the slot's own label in the message.
  test.each([
    ['FASTING', 'You already have a Morning (fasting) reading for this date.'],
    ['AFTER_BREAKFAST', 'You already have an After breakfast reading for this date.'],
    ['AFTER_LUNCH', 'You already have an After lunch reading for this date.'],
    ['AFTER_DINNER', 'You already have an After dinner reading for this date.'],
  ])('duplicate %s reading is rejected', async (slot, message) => {
    const { agent } = await loggedInAgent();
    expect((await agent.post('/api/readings').send({ value: 100, date: today, slot })).status).toBe(201);

    const res = await agent.post('/api/readings').send({ value: 150, date: today, slot });
    expect(res.status).toBe(400);
    expect(res.body.errors.slot).toBe(message);
    expect(await prisma.reading.count()).toBe(1);
  });

  test('a valid reading is created and listed for its date', async () => {
    const { agent } = await loggedInAgent();
    const res = await agent.post('/api/readings').send({ value: '132', date: today, slot: 'AFTER_LUNCH' });
    expect(res.status).toBe(201);
    expect(res.body.reading).toMatchObject({ date: today, slot: 'AFTER_LUNCH', slotLabel: 'After lunch', value: 132 });

    const list = await agent.get(`/api/readings?date=${today}`);
    expect(list.body.data).toHaveLength(1);
  });
});

describe('editing readings', () => {
  test('editing into an occupied slot fails; editing within its own slot succeeds', async () => {
    const { agent } = await loggedInAgent();
    const fasting = (await agent.post('/api/readings').send({ value: 95, date: today, slot: 'FASTING' })).body.reading;
    await agent.post('/api/readings').send({ value: 160, date: today, slot: 'AFTER_LUNCH' });

    const clash = await agent.put(`/api/readings/${fasting.id}`).send({ value: 95, date: today, slot: 'AFTER_LUNCH' });
    expect(clash.status).toBe(400);
    expect(clash.body.errors.slot).toBe('You already have an After lunch reading for this date.');

    const sameSlot = await agent.put(`/api/readings/${fasting.id}`).send({ value: 101, date: today, slot: 'FASTING' });
    expect(sameSlot.status).toBe(200);
    expect(sameSlot.body.reading.value).toBe(101);
  });
});

describe('ownership', () => {
  test("user B cannot read, edit or delete user A's reading (404)", async () => {
    const a = await loggedInAgent('a@example.com', 'Patient A');
    const b = await loggedInAgent('b@example.com', 'Patient B');
    const reading = (await a.agent.post('/api/readings').send({ value: 120, date: today, slot: 'FASTING' })).body.reading;

    const list = await b.agent.get(`/api/readings?date=${today}`);
    expect(list.body.data).toEqual([]);

    const edit = await b.agent.put(`/api/readings/${reading.id}`).send({ value: 200, date: today, slot: 'FASTING' });
    expect(edit.status).toBe(404);

    const del = await b.agent.delete(`/api/readings/${reading.id}`);
    expect(del.status).toBe(404);

    const stored = await prisma.reading.findUnique({ where: { id: reading.id } });
    expect(stored.valueMgDl).toBe(120);

    expect((await a.agent.delete(`/api/readings/${reading.id}`)).status).toBe(204);
    expect(await prisma.reading.count()).toBe(0);
  });
});
