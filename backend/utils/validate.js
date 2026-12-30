const EMAIL_REGEX = /^\S+@\S+\.\S+$/;
const PASSWORD_REGEX = /^(?=.*[A-Z])(?=.*[^A-Za-z0-9\s]).{9,}$/;
const PASSWORD_MESSAGE = 'Password needs at least 9 characters, a capital letter and a symbol';
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const DATETIME_REGEX = /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2})?$/;

function normalizeEmail(value) {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

function isValidEmail(value) {
  return EMAIL_REGEX.test(normalizeEmail(value));
}

function isValidPassword(value) {
  return typeof value === 'string' && PASSWORD_REGEX.test(value);
}

function normalizeDateTime(value) {
  if (typeof value !== 'string' || !DATETIME_REGEX.test(value.trim())) return null;
  const cleaned = value.trim().replace('T', ' ');
  return cleaned.length === 16 ? `${cleaned}:00` : cleaned.slice(0, 19);
}

module.exports = {
  EMAIL_REGEX,
  PASSWORD_REGEX,
  PASSWORD_MESSAGE,
  DATE_REGEX,
  DATETIME_REGEX,
  normalizeEmail,
  isValidEmail,
  isValidPassword,
  normalizeDateTime
};
