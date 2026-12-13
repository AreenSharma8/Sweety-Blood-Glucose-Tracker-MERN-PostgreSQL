const bcrypt = require('bcrypt');
const request = require('supertest');
const { app, prisma, resetDb, loggedInAgent } = require('./helpers');
const cache = require('../src/lib/cache');

beforeEach(async () => {
  await resetDb();
  cache.useStore(new cache.MemoryStore());
});
afterEach(() => cache.useStore(null));
afterAll(() => prisma.$disconnect());

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function doctorFor(patientIds) {
  const doctor = await prisma.user.create({
    data: { name: 'Dr. Cache', email: 'dr.cache@example.com', role: 'DOCTOR', passwordHash: await bcrypt.hash('secret123', 10) },
  });
  await prisma.doctorPatient.createMany({ data: patientIds.map((patientId) => ({ doctorId: doctor.id, patientId })) });
  const agent = request.agent(app);
  await agent.post('/api/auth/login').send({ email: 'dr.cache@example.com', password: 'secret123' });
  return { agent, doctor };
}

describe('report cache', () => {
  test('second request is served from cache; a reading change invalidates it', async () => {
    const { agent } = await loggedInAgent();
    await agent.post('/api/readings').send({ value: 100, date: '2026-10-15', slot: 'FASTING' });

    const first = await agent.get('/api/reports/daily?date=2026-10-15');
    const second = await agent.get('/api/reports/daily?date=2026-10-15');
    expect(first.headers['x-cache']).toBe('MISS');
    expect(second.headers['x-cache']).toBe('HIT');
    expect(second.body).toEqual(first.body);

    await agent.post('/api/readings').send({ value: 200, date: '2026-10-15', slot: 'AFTER_LUNCH' });
    const after = await agent.get('/api/reports/daily?date=2026-10-15');
    expect(after.headers['x-cache']).toBe('MISS');
    expect(after.body.stats).toEqual({ count: 2, highest: 200, lowest: 100, average: 150 });

    const id = after.body.readings[0].id;
    await agent.delete(`/api/readings/${id}`);
    const afterDelete = await agent.get('/api/reports/daily?date=2026-10-15');
    expect(afterDelete.headers['x-cache']).toBe('MISS');
    expect(afterDelete.body.stats.count).toBe(1);
  });

  test("a patient's change also refreshes their doctor's cached list and views", async () => {
    const p = await loggedInAgent('asha@example.com', 'Asha Patient');
    const { agent: doctor } = await doctorFor([p.user.id]);
    await p.agent.post('/api/readings').send({ value: 120, date: '2026-10-15', slot: 'FASTING' });

    await doctor.get('/api/doctor/patients');
    expect((await doctor.get('/api/doctor/patients')).headers['x-cache']).toBe('HIT');
    // the doctor's view of a report shares the patient's cache entry
    await p.agent.get('/api/reports/daily?date=2026-10-15');
    const shared = await doctor.get(`/api/doctor/patients/${p.user.id}/reports/daily?date=2026-10-15`);
    expect(shared.headers['x-cache']).toBe('HIT');

    await p.agent.post('/api/readings').send({ value: 180, date: '2026-10-15', slot: 'AFTER_DINNER' });

    const list = await doctor.get('/api/doctor/patients');
    expect(list.headers['x-cache']).toBe('MISS');
    expect(list.body.data[0].totalReadings).toBe(2);
    const report = await doctor.get(`/api/doctor/patients/${p.user.id}/reports/daily?date=2026-10-15`);
    expect(report.headers['x-cache']).toBe('MISS');
    expect(report.body.stats.count).toBe(2);
  });

  test('authorization is never served from cache', async () => {
    const p = await loggedInAgent('asha@example.com', 'Asha Patient');
    await doctorFor([p.user.id]);
    await p.agent.get('/api/reports/daily?date=2026-10-15'); // now cached for this patient

    const other = await prisma.user.create({
      data: { name: 'Dr. Other', email: 'dr.other@example.com', role: 'DOCTOR', passwordHash: await bcrypt.hash('secret123', 10) },
    });
    const otherAgent = request.agent(app);
    await otherAgent.post('/api/auth/login').send({ email: other.email, password: 'secret123' });

    const res = await otherAgent.get(`/api/doctor/patients/${p.user.id}/reports/daily?date=2026-10-15`);
    expect(res.status).toBe(404);
  });

  test('every date in a month shares one cached monthly report (it covers the previous month)', async () => {
    const { agent } = await loggedInAgent();
    await agent.post('/api/readings').send({ value: 120, date: '2026-09-10', slot: 'FASTING' });

    const a = await agent.get('/api/reports/monthly?date=2026-10-03');
    const b = await agent.get('/api/reports/monthly?date=2026-10-28');
    expect(a.headers['x-cache']).toBe('MISS');
    expect(b.headers['x-cache']).toBe('HIT');
    expect(b.body).toEqual(a.body);
    expect(b.body.range).toEqual({ from: '2026-09-01', to: '2026-09-30' });
    // other report types still depend on the exact date
    await agent.get('/api/reports/month-to-date?date=2026-10-03');
    expect((await agent.get('/api/reports/month-to-date?date=2026-10-28')).headers['x-cache']).toBe('MISS');
  });

  test('an invalid date is not cached and still returns the 400', async () => {
    const { agent } = await loggedInAgent();
    const res = await agent.get('/api/reports/monthly?date=2026-02-30');
    expect(res.status).toBe(400);
    expect(res.headers['x-cache']).toBeUndefined();
  });

  test('without a cache store responses are marked BYPASS and still correct', async () => {
    cache.useStore(null);
    const { agent } = await loggedInAgent();
    await agent.post('/api/readings').send({ value: 100, date: '2026-10-15', slot: 'FASTING' });
    const res = await agent.get('/api/reports/daily?date=2026-10-15');
    expect(res.headers['x-cache']).toBe('BYPASS');
    expect(res.body.stats.count).toBe(1);
  });

  test('health reports cache counters', async () => {
    const { agent } = await loggedInAgent();
    await agent.get('/api/reports/daily?date=2026-10-15');
    await agent.get('/api/reports/daily?date=2026-10-15');
    const health = await request(app).get('/api/health');
    expect(health.body.cache.enabled).toBe(true);
    expect(health.body.cache.hits).toBeGreaterThan(0);
  });
});

// Runs only when a real Redis is available (CI sets REDIS_TEST_URL).
const redisUrl = process.env.REDIS_TEST_URL;
(redisUrl ? describe : describe.skip)('real Redis', () => {
  beforeEach(async () => {
    cache.useStore(null);
    expect(await cache.connectCache(redisUrl)).toBe(true);
  });
  afterEach(() => cache.disconnectCache());

  test('caches, invalidates immediately and again after the race window', async () => {
    const { agent } = await loggedInAgent('redis@example.com', 'Redis Patient');
    await agent.post('/api/readings').send({ value: 110, date: '2026-10-15', slot: 'FASTING' });
    await agent.get('/api/reports/monthly?date=2026-11-15');
    expect((await agent.get('/api/reports/monthly?date=2026-11-15')).headers['x-cache']).toBe('HIT');

    await agent.post('/api/readings').send({ value: 150, date: '2026-10-16', slot: 'FASTING' });
    const res = await agent.get('/api/reports/monthly?date=2026-11-15');
    expect(res.headers['x-cache']).toBe('MISS');
    expect(res.body.stats.count).toBe(2);
    await sleep(1100); // second invalidation pass
    expect((await agent.get('/api/reports/monthly?date=2026-11-15')).headers['x-cache']).toBe('MISS');
  });
});
