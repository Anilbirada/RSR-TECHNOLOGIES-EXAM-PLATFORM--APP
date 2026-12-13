function sanitizeString(value) {
  if (typeof value !== 'string') return '';
  return value.replace(/[<>]/g, (ch) => (ch === '<' ? '&lt;' : '&gt;')).trim();
}

function requireFields(body, fields) {
  const missing = fields.filter((f) => body[f] === undefined || body[f] === null || body[f] === '');
  if (missing.length > 0) {
    return `Missing required fields: ${missing.join(', ')}`;
  }
  return null;
}

function isValidEmail(email) {
  return typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

module.exports = {
  sanitizeString,
  requireFields,
  isValidEmail,
};
