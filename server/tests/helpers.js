const request = require('supertest');
const createApp = require('../src/app');
const prisma = require('../src/db');

const app = createApp();

async function resetDb() {
  await prisma.reading.deleteMany();
  await prisma.user.deleteMany();
}

/** Registers a user and returns a supertest agent that carries the session cookie. */
async function loggedInAgent(email = 'patient@example.com', name = 'Test Patient') {
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/register').send({ name, email, password: 'secret123' });
  if (res.status !== 201) throw new Error(`register failed: ${JSON.stringify(res.body)}`);
  return { agent, user: res.body.user };
}

module.exports = { app, prisma, resetDb, loggedInAgent };
