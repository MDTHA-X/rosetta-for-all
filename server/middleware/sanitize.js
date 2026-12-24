// server/middleware/sanitize.js
//
// Input clean-up that runs before any controller sees a request.
//
// SQL injection is already blocked at the source: every query in models/ passes values through
// `?` placeholders, so user text is never spliced into SQL. This middleware closes the gaps that
// placeholders alone don't cover:
//
// 1. Objects inside values. A JSON body like {"username": {"id": 1}} reaches the controller as an
//    object, and a database driver can expand an object into SQL fragments. Every value must be
//    a string, number, boolean or null, or an array of those.
// 2. Prototype pollution. Keys such as __proto__ and constructor could change the behaviour of
//    every object in the process, so a request that carries them is refused.
// 3. Control characters. NUL and other invisible control characters are removed from text
//    (tabs and line breaks are kept), so they can't hide content or cut strings short.
// 4. Over-long text. A single field longer than MAX_STRING characters is refused.

const BLOCKED_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const MAX_STRING = 5000;
// eslint-disable-next-line no-control-regex
const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

class InputError extends Error {
  constructor(message) {
    super(message);
    this.status = 400;
  }
}

function cleanScalar(value, where) {
  if (typeof value === 'string') {
    if (value.length > MAX_STRING) throw new InputError(`"${where}" is too long`);
    return value.replace(CONTROL_CHARS, '');
  }
  if (value === null || typeof value === 'number' || typeof value === 'boolean') return value;
  throw new InputError(`"${where}" must be text, a number or true/false`);
}

function cleanFields(source, label) {
  if (source === undefined || source === null) return source;
  if (typeof source !== 'object' || Array.isArray(source)) {
    throw new InputError(`The ${label} must be a JSON object`);
  }
  const out = {};
  for (const key of Object.keys(source)) {
    if (BLOCKED_KEYS.has(key)) throw new InputError(`"${key}" is not allowed in the ${label}`);
    const value = source[key];
    if (Array.isArray(value)) {
      if (value.length > 500) throw new InputError(`"${key}" has too many items`);
      out[key] = value.map((item, i) => cleanScalar(item, `${key}[${i}]`));
    } else {
      out[key] = cleanScalar(value, key);
    }
  }
  return out;
}

function sanitizeInput(req, res, next) {
  try {
    // A body that isn't JSON (or form data) arrives as {} from the parsers, which is fine.
    if (req.body && typeof req.body === 'object') req.body = cleanFields(req.body, 'request body');
    // The query parser is set to "simple" in server.js, so values are strings or arrays of strings.
    const query = cleanFields({ ...req.query }, 'query string');
    // Express 4 lets req.query be reassigned; keep the cleaned copy.
    Object.defineProperty(req, 'query', { value: query, writable: true, configurable: true });
    for (const key of Object.keys(req.params || {})) {
      if (BLOCKED_KEYS.has(key)) throw new InputError(`"${key}" is not allowed`);
    }
    return next();
  } catch (err) {
    if (err instanceof InputError) return res.status(400).json({ error: err.message });
    return next(err);
  }
}

module.exports = { sanitizeInput, MAX_STRING };
