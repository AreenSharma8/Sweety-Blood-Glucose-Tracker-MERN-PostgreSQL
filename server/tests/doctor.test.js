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
