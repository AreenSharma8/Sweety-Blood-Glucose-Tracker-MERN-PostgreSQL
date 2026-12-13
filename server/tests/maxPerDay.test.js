const { assertSlotAvailable } = require('../src/services/readingService');

// With one reading per slot and four slots, the API can never reach the
// "max 4 per day" rule (a duplicate slot is caught first). This unit test
// exercises the defensive check directly with a stub transaction.
test('rejects a fifth reading for the day with the exact message', async () => {
  const tx = { reading: { findFirst: async () => null, count: async () => 4 } };
  await expect(assertSlotAvailable(tx, 'user-1', { date: '2026-10-15', slot: 'AFTER_DINNER' })).rejects.toMatchObject({
    status: 400,
    errors: { general: 'You can add only 4 readings per day.' },
  });
});
