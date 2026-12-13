/** The four daily time slots, in display order. Keys match the API. */
export const SLOTS = [
  { key: 'FASTING', label: 'Morning (fasting)', short: 'Fasting', tone: 'fasting' },
  { key: 'AFTER_BREAKFAST', label: 'After breakfast', short: 'Breakfast', tone: 'breakfast' },
  { key: 'AFTER_LUNCH', label: 'After lunch', short: 'Lunch', tone: 'lunch' },
  { key: 'AFTER_DINNER', label: 'After dinner', short: 'Dinner', tone: 'dinner' },
];

export const MAX_PER_DAY = SLOTS.length;
export const slotByKey = (key) => SLOTS.find((s) => s.key === key);
export const slotLabel = (key) => slotByKey(key)?.label ?? key;
