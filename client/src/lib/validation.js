/*
 * Client-side checks for instant feedback. They mirror the server's messages exactly;
 * the server still validates everything, so these never replace it.
 */
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const MESSAGES = {
  name: 'Please enter your name.',
  email: 'Please enter a valid email address.',
  password: 'Password must be at least 8 characters.',
  passwordRequired: 'Please enter your password.',
  valueRequired: 'Please enter a glucose value.',
  valueRange: 'Value must be between 40 and 600 mg/dl.',
  dateInvalid: 'Please choose a valid date.',
  dateFuture: 'Date cannot be in the future.',
  maxPerDay: 'You can add only 4 readings per day.',
};

export function validateRegister({ name, email, password }) {
  const errors = {};
  if (!name.trim()) errors.name = MESSAGES.name;
  if (!EMAIL_RE.test(email.trim())) errors.email = MESSAGES.email;
  if (password.length < 8) errors.password = MESSAGES.password;
  return errors;
}

export function validateLogin({ email, password }) {
  const errors = {};
  if (!EMAIL_RE.test(email.trim())) errors.email = MESSAGES.email;
  if (!password) errors.password = MESSAGES.passwordRequired;
  return errors;
}

/** Same order as the server: required, then whole number within 40-600; then date. */
export function validateReading({ value, date }, today) {
  const errors = {};
  const raw = String(value ?? '').trim();
  if (raw === '') errors.value = MESSAGES.valueRequired;
  else if (!/^\d+$/.test(raw) || Number(raw) < 40 || Number(raw) > 600) errors.value = MESSAGES.valueRange;
  if (!date) errors.date = MESSAGES.dateInvalid;
  else if (today && date > today) errors.date = MESSAGES.dateFuture;
  return errors;
}
