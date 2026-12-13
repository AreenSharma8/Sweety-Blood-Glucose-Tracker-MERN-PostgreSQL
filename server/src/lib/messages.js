const { SLOT_LABELS } = require('./slots');

/** User-facing validation messages. Strings marked (brief) must match the assignment exactly. */
const MESSAGES = {
  valueRequired: 'Please enter a glucose value.', // (brief)
  valueRange: 'Value must be between 40 and 600 mg/dl.', // (brief)
  dateInvalid: 'Please choose a valid date.',
  dateFuture: 'Date cannot be in the future.', // (brief)
  slotRequired: 'Please choose a time slot.',
  maxPerDay: 'You can add only 4 readings per day.', // (brief)
  duplicateSlot: (slot) => `You already have ${slot === 'FASTING' ? 'a' : 'an'} ${SLOT_LABELS[slot]} reading for this date.`, // (brief)
};

module.exports = MESSAGES;
