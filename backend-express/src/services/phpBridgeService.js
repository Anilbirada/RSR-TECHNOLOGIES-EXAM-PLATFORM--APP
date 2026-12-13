const crypto = require('crypto');
const env = require('../config/env');

function signPayload(payloadString) {
  return crypto
    .createHmac('sha256', env.php.hmacSecret)
    .update(payloadString)
    .digest('hex');
}

async function callPhpEndpoint(path, { method = 'GET', body = null, query = null } = {}) {
  const url = new URL(path, env.php.serviceUrl);
  if (query) {
    Object.entries(query).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') {
        url.searchParams.set(k, String(v));
      }
    });
  }

  const payloadString = body ? JSON.stringify(body) : '';
  const headers = {
    'X-Internal-Service-Token': env.php.internalToken,
    'X-Internal-Signature': signPayload(payloadString),
  };
  if (body) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(url.toString(), {
    method,
    headers,
    body: body ? payloadString : undefined,
  });

  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    const data = await response.json();
    if (!response.ok) {
      const err = new Error(data.error || 'PHP service request failed');
      err.status = response.status;
      throw err;
    }
    return { contentType, data };
  }

  const text = await response.text();
  if (!response.ok) {
    const err = new Error(text || 'PHP service request failed');
    err.status = response.status;
    throw err;
  }
  return { contentType, text };
}

module.exports = {
  callPhpEndpoint,
};
