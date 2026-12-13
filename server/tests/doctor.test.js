const bcrypt = require('bcrypt');
const request = require('supertest');
const { app, prisma, resetDb, loggedInAgent } = require('./helpers');

beforeEach(resetDb);
afterAll(() => prisma.$disconnect());

/** Doctor accounts are not self-service: create one directly, then log in. */
async function doctorAgent(email = 'doctor@example.com') {
  const doctor = await prisma.user.create({
    data: { name: 'Dr. Test', email, role: 'DOCTOR', passwordHash: await bcrypt.hash('secret123', 10) },
  });
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/login').send({ email, password: 'secret123' });
  expect(res.body.user.role).toBe('DOCTOR');
  return { agent, doctor };
}

const assign = (doctorId, patientId) => prisma.doctorPatient.create({ data: { doctorId, patientId } });

async function addReading(userId, date, slot, value) {
  await prisma.reading.create({ data: { userId, readingDate: new Date(`${date}T00:00:00Z`), slot, valueMgDl: value } });
}

test('sign-up always creates a patient, even if a role is sent', async () => {
  const res = await request(app)
    .post('/api/auth/register')
    .send({ name: 'Sneaky', email: 'sneaky@example.com', password: 'secret123', role: 'DOCTOR' });
  expect(res.status).toBe(201);
  expect(res.body.user.role).toBe('PATIENT');
});

test('a doctor lists only the patients assigned to them, with their activity', async () => {
  const { agent, doctor } = await doctorAgent();
  const assigned = await loggedInAgent('asha@example.com', 'Asha Patient');
  const other = await loggedInAgent('ravi@example.com', 'Ravi Patient');
  await assign(doctor.id, assigned.user.id);
  await addReading(assigned.user.id, '2026-12-10', 'FASTING', 110);
  await addReading(assigned.user.id, '2026-12-12', 'AFTER_LUNCH', 150);
  await addReading(other.user.id, '2026-12-12', 'FASTING', 99);

  const res = await agent.get('/api/doctor/patients');

  expect(res.status).toBe(200);
  expect(res.body.data).toEqual([
    expect.objectContaining({
      id: assigned.user.id,
      name: 'Asha Patient',
      email: 'asha@example.com',
      totalReadings: 2,
      lastReadingDate: '2026-12-12',
    }),
  ]);
});

test("a doctor can read an assigned patient's reports, but gets 404 for anyone else", async () => {
  const { agent, doctor } = await doctorAgent();
  const assigned = await loggedInAgent('asha@example.com', 'Asha Patient');
  const other = await loggedInAgent('ravi@example.com', 'Ravi Patient');
  await assign(doctor.id, assigned.user.id);
  await addReading(assigned.user.id, '2026-10-15', 'FASTING', 100);
  await addReading(assigned.user.id, '2026-10-15', 'AFTER_DINNER', 141);

  const report = await agent.get(`/api/doctor/patients/${assigned.user.id}/reports/daily?date=2026-10-15`);
  expect(report.status).toBe(200);
  expect(report.body.stats).toEqual({ count: 2, highest: 141, lowest: 100, average: 120.5 });

  expect((await agent.get(`/api/doctor/patients/${assigned.user.id}`)).body.patient.name).toBe('Asha Patient');
  expect((await agent.get(`/api/doctor/patients/${other.user.id}`)).status).toBe(404);
  expect((await agent.get(`/api/doctor/patients/${other.user.id}/reports/daily`)).status).toBe(404);
  expect((await agent.get(`/api/doctor/patients/not-a-uuid/reports/daily`)).status).toBe(404);
  expect((await agent.get(`/api/doctor/patients/${assigned.user.id}/reports/yearly`)).status).toBe(404);
});

test('roles are kept apart: doctors cannot log readings, patients cannot use doctor endpoints', async () => {
  const { agent: doctor } = await doctorAgent();
  const { agent: patient } = await loggedInAgent();

  const write = await doctor.post('/api/readings').send({ value: 120, date: '2026-12-01', slot: 'FASTING' });
  expect(write.status).toBe(403);
  expect((await doctor.get('/api/reports/daily')).status).toBe(403);

  expect((await patient.get('/api/doctor/patients')).status).toBe(403);
  expect((await request(app).get('/api/doctor/patients')).status).toBe(401);
});

describe('doctor overview, logbook and patient metrics', () => {
  const { todayIso, addDays } = require('../src/lib/dates');

  test('summary: period stats, change vs the previous period, per-slot stats and logging consistency', async () => {
    const { agent, doctor } = await doctorAgent();
    const p = await loggedInAgent('asha@example.com', 'Asha Patient');
    await assign(doctor.id, p.user.id);
    // 7-day window ending 2026-10-15 is 9–15 Oct; the previous window is 2–8 Oct
    await addReading(p.user.id, '2026-10-15', 'FASTING', 100);
    await addReading(p.user.id, '2026-10-15', 'AFTER_BREAKFAST', 150);
    await addReading(p.user.id, '2026-10-15', 'AFTER_LUNCH', 130);
    await addReading(p.user.id, '2026-10-15', 'AFTER_DINNER', 120);
    await addReading(p.user.id, '2026-10-10', 'FASTING', 110);
    await addReading(p.user.id, '2026-10-05', 'FASTING', 90); // previous window
    await addReading(p.user.id, '2026-10-08', 'AFTER_DINNER', 110); // previous window

    const res = await agent.get(`/api/doctor/patients/${p.user.id}/summary?date=2026-10-15&days=7`);

    expect(res.status).toBe(200);
    expect(res.body.range).toEqual({ from: '2026-10-09', to: '2026-10-15' });
    expect(res.body.previousRange).toEqual({ from: '2026-10-02', to: '2026-10-08' });
    expect(res.body.stats).toEqual({ count: 5, highest: 150, lowest: 100, average: 122 });
    expect(res.body.previousStats.average).toBe(100);
    expect(res.body.change).toBe(22);
    expect(res.body.bySlot[0]).toEqual({
      slot: 'FASTING',
      slotLabel: 'Morning (fasting)',
      expected: 7,
      missed: 5,
      stats: { count: 2, highest: 110, lowest: 100, average: 105 },
    });
    expect(res.body.consistency).toEqual({
      recorded: 5,
      expected: 28,
      percent: 18,
      daysWithReadings: 2,
      completeDays: 1,
      daysInRange: 7,
    });
    expect(res.body.daily.map((d) => [d.date, d.average])).toEqual([
      ['2026-10-10', 110],
      ['2026-10-15', 125],
    ]);

    const bad = await agent.get(`/api/doctor/patients/${p.user.id}/summary?days=12`);
    expect(bad.status).toBe(400);
  });

  test('logbook: one row per day with values per slot, month and slot stats; 404 when not assigned', async () => {
    const { agent, doctor } = await doctorAgent();
    const p = await loggedInAgent('asha@example.com', 'Asha Patient');
    const other = await loggedInAgent('ravi@example.com', 'Ravi Patient');
    await assign(doctor.id, p.user.id);
    const month = addDays(`${todayIso().slice(0, 7)}-01`, -40).slice(0, 7); // a full month in the past
    await addReading(p.user.id, `${month}-03`, 'FASTING', 95);
    await addReading(p.user.id, `${month}-03`, 'AFTER_LUNCH', 145);
    await addReading(p.user.id, `${month}-20`, 'AFTER_DINNER', 160);

    const res = await agent.get(`/api/doctor/patients/${p.user.id}/logbook?month=${month}`);

    expect(res.status).toBe(200);
    expect(res.body.rows[0].date).toBe(`${month}-01`);
    const day3 = res.body.rows.find((r) => r.date === `${month}-03`);
    expect(day3).toEqual({
      date: `${month}-03`,
      values: { FASTING: 95, AFTER_BREAKFAST: null, AFTER_LUNCH: 145, AFTER_DINNER: null },
      count: 2,
      average: 120,
    });
    expect(res.body.stats).toEqual({ count: 3, highest: 160, lowest: 95, average: 133.3 });
    expect(res.body.bySlot.find((s) => s.slot === 'AFTER_BREAKFAST').stats).toBeNull();

    expect((await agent.get(`/api/doctor/patients/${p.user.id}/logbook?month=2026-13`)).status).toBe(400);
    expect((await agent.get(`/api/doctor/patients/${other.user.id}/logbook`)).status).toBe(404);
    expect((await agent.get(`/api/doctor/patients/${other.user.id}/summary`)).status).toBe(404);
  });

  test('patient list includes the last 30 days: average, logging rate and change vs the 30 days before', async () => {
    const { agent, doctor } = await doctorAgent();
    const p = await loggedInAgent('asha@example.com', 'Asha Patient');
    await assign(doctor.id, p.user.id);
    const today = todayIso();
    await addReading(p.user.id, addDays(today, -1), 'FASTING', 120);
    await addReading(p.user.id, addDays(today, -2), 'FASTING', 140);
    await addReading(p.user.id, addDays(today, -40), 'FASTING', 100); // previous 30-day window

    const res = await agent.get('/api/doctor/patients');

    expect(res.body.data[0].recent).toEqual({ days: 30, readings: 2, average: 130, loggedPercent: 2, change: 30 });
  });
});
