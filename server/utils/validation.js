// server/utils/validation.js
// Rules for account fields, shared by sign-up (auth) and by super admins creating accounts.
// Each check returns an error message, or null when the value is fine.

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const USERNAME = /^[A-Za-z0-9._-]+$/;

function isText(value) {
  return typeof value === 'string';
}

function checkName(name, { required = true } = {}) {
  if (name === undefined || name === null || name === '') return required ? 'Enter your name' : null;
  if (!isText(name)) return 'Name must be text';
  const trimmed = name.trim();
  if (!trimmed) return 'Enter your name';
  if (trimmed.length > 100) return 'Name is too long (100 characters at most)';
  return null;
}

function checkEmail(email, { required = true } = {}) {
  if (email === undefined || email === null || email === '') return required ? 'Enter an email address' : null;
  if (!isText(email)) return 'Email must be text';
  const trimmed = email.trim();
  if (trimmed.length > 254 || !EMAIL.test(trimmed)) return 'Enter a valid email address, like name@example.com';
  return null;
}

function checkUsername(username) {
  if (!isText(username) || !username.trim()) return 'Enter a username';
  const trimmed = username.trim();
  if (trimmed.length < 3) return 'Username is too short (3 characters at least)';
  if (trimmed.length > 50) return 'Username is too long (50 characters at most)';
  if (!USERNAME.test(trimmed)) return 'Use only letters, numbers, dots, dashes and underscores in the username';
  return null;
}

function checkPassword(password) {
  if (!isText(password) || !password) return 'Enter a password';
  if (password.length < 8) return 'Use at least 8 characters for the password';
  if (password.length > 128) return 'Password is too long (128 characters at most)';
  return null;
}

// Collects field errors into { field: message } and returns null when there are none.
function collect(checks) {
  const errors = {};
  for (const [field, message] of Object.entries(checks)) {
    if (message) errors[field] = message;
  }
  return Object.keys(errors).length ? errors : null;
}

// 400 response with the first message as `error` and every message in `errors`.
function sendFieldErrors(res, errors) {
  return res.status(400).json({ error: Object.values(errors)[0], errors });
}

module.exports = { checkName, checkEmail, checkUsername, checkPassword, collect, sendFieldErrors };
