/** The four daily time slots, in display order. Keys match the Prisma `Slot` enum. */
const SLOTS = [
  { key: 'FASTING', label: 'Morning (fasting)' },
  { key: 'AFTER_BREAKFAST', label: 'After breakfast' },
  { key: 'AFTER_LUNCH', label: 'After lunch' },
  { key: 'AFTER_DINNER', label: 'After dinner' },
];

const SLOT_KEYS = SLOTS.map((s) => s.key);
const SLOT_LABELS = Object.fromEntries(SLOTS.map((s) => [s.key, s.label]));
const SLOT_ORDER = Object.fromEntries(SLOTS.map((s, i) => [s.key, i]));
const MAX_READINGS_PER_DAY = SLOTS.length;

module.exports = { SLOTS, SLOT_KEYS, SLOT_LABELS, SLOT_ORDER, MAX_READINGS_PER_DAY };
