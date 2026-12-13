const request = require('supertest');
const { app, prisma, resetDb } = require('./helpers');

beforeEach(resetDb);
afterAll(() => prisma.$disconnect());

const newUser = { name: 'Asha', email: 'Asha@Example.com', password: 'secret123' };

describe('POST /api/auth/register', () => {
  test('stores a bcrypt hash (never the plain password) and rejects a duplicate email', async () => {
    const res = await request(app).post('/api/auth/register').send(newUser);

    expect(res.status).toBe(201);
    expect(res.body.user).toMatchObject({ name: 'Asha', email: 'asha@example.com' });
    expect(res.body.user).not.toHaveProperty('passwordHash');

    const row = await prisma.user.findUnique({ where: { email: 'asha@example.com' } });
    expect(row.passwordHash).not.toBe(newUser.password);
    expect(row.passwordHash).toMatch(/^\$2[aby]\$1\d\$/); // bcrypt, cost >= 10

    const dup = await request(app).post('/api/auth/register').send({ ...newUser, email: 'asha@example.com' });
    expect(dup.status).toBe(409);
    expect(dup.body.errors.email).toBe('An account with this email already exists.');
  });
});

describe('POST /api/auth/login', () => {
  test('sets an HTTP-only session cookie and rejects a wrong password', async () => {
    await request(app).post('/api/auth/register').send(newUser);

    const ok = await request(app).post('/api/auth/login').send({ email: 'asha@example.com', password: 'secret123' });
    expect(ok.status).toBe(200);
    expect(ok.body.user).toMatchObject({ email: 'asha@example.com' });
    const cookie = ok.headers['set-cookie'].join(';');
    expect(cookie).toMatch(/sweety_token=/);
    expect(cookie).toMatch(/HttpOnly/i);

    const me = await request(app).get('/api/auth/me').set('Cookie', ok.headers['set-cookie']);
    expect(me.status).toBe(200);
    expect(me.body.user.email).toBe('asha@example.com');

    const bad = await request(app).post('/api/auth/login').send({ email: 'asha@example.com', password: 'wrong-pass' });
    expect(bad.status).toBe(401);
    expect(bad.body.errors.general).toBe('Invalid email or password.');
    expect(bad.headers['set-cookie']).toBeUndefined();
  });

  test('"Remember me" sets a persistent cookie; without it the cookie ends with the browser session', async () => {
    await request(app).post('/api/auth/register').send(newUser);
    const creds = { email: 'asha@example.com', password: 'secret123' };

    const remembered = await request(app).post('/api/auth/login').send({ ...creds, rememberMe: true });
    expect(remembered.headers['set-cookie'][0]).toMatch(/Max-Age=2592000/); // 30 days

    const sessionOnly = await request(app).post('/api/auth/login').send(creds);
    expect(sessionOnly.headers['set-cookie'][0]).not.toMatch(/Max-Age|Expires/i);
  });

  test('protected routes reject requests without a session', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
  });
});
