const { mysqlPool } = require('../config/db');

async function logAudit({ userId = null, action, entityType, entityId = null, ipAddress = null, details = null }) {
  try {
    await mysqlPool.query(
      `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, ip_address, details_json)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [userId, action, entityType, entityId ? String(entityId) : null, ipAddress, details ? JSON.stringify(details) : null]
    );
  } catch (err) {
    console.error('Audit log error:', err.message);
  }
}

async function createNotification({ userId, type, title, message, link = null }) {
  try {
    await mysqlPool.query(
      `INSERT INTO notifications (user_id, type, title, message, link)
       VALUES (?, ?, ?, ?, ?)`,
      [userId, type, title, message, link]
    );
  } catch (err) {
    console.error('Notification error:', err.message);
  }
}

async function notifyUsers(userIds, payload) {
  const uniqueIds = [...new Set(userIds.filter(Boolean))];
  if (!uniqueIds.length) return;
  const values = uniqueIds.map((uid) => [uid, payload.type, payload.title, payload.message, payload.link || null]);
  await mysqlPool.query(
    `INSERT INTO notifications (user_id, type, title, message, link) VALUES ?`,
    [values]
  );
}

module.exports = {
  logAudit,
  createNotification,
  notifyUsers,
};
