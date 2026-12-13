const { prisma, resetDb, loggedInAgent } = require('./helpers');

beforeEach(resetDb);
afterAll(() => prisma.$disconnect());

test('GET /api/readings paginates newest first and caps limit at 100', async () => {
  const { agent, user } = await loggedInAgent();
  const other = await loggedInAgent('other@example.com');
  // 25 days x 1 reading for the user, plus one for someone else that must not be counted.
  await prisma.reading.createMany({
    data: Array.from({ length: 25 }, (_, i) => ({
      userId: user.id,
      readingDate: new Date(Date.UTC(2026, 9, i + 1)),
      slot: 'FASTING',
      valueMgDl: 100 + i,
    })).concat({ userId: other.user.id, readingDate: new Date(Date.UTC(2026, 9, 1)), slot: 'FASTING', valueMgDl: 99 }),
  });

  const first = await agent.get('/api/readings');
  expect(first.body).toMatchObject({ page: 1, limit: 20, total: 25, totalPages: 2 });
  expect(first.body.data).toHaveLength(20);
  expect(first.body.data[0].date).toBe('2026-10-25');

  const second = await agent.get('/api/readings?page=2&limit=20');
  expect(second.body.data).toHaveLength(5);
  expect(second.body.data.at(-1).date).toBe('2026-10-01');

  const capped = await agent.get('/api/readings?limit=500');
  expect(capped.body.limit).toBe(100);
});
