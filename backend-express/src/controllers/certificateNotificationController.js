const { mysqlPool } = require('../config/db');
const { callPhpEndpoint } = require('../services/phpBridgeService');

async function listMyCertificates(req, res) {
  try {
    const [rows] = await mysqlPool.query(
      `SELECT c.*, e.title AS examination_title, pc.name AS category_name,
              u.full_name AS student_name, inst.name AS institution_name
       FROM certificates c
       JOIN examinations e ON e.id = c.examination_id
       JOIN programming_categories pc ON pc.id = c.category_id
       JOIN users u ON u.id = c.student_id
       LEFT JOIN institutions inst ON inst.id = c.institution_id
       WHERE c.student_id = ?
       ORDER BY c.issued_at DESC`,
      [req.user.id]
    );
    return res.json({ certificates: rows });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load certificates' });
  }
}

async function verifyCertificate(req, res) {
  try {
    const verificationId = String(req.params.verificationId || '').trim().toUpperCase();
    const [rows] = await mysqlPool.query(
      `SELECT c.certificate_number, c.verification_id, c.obtained_marks, c.total_marks, c.percentage, c.issued_at,
              u.full_name AS student_name, e.title AS examination_title, pc.name AS category_name,
              inst.name AS institution_name
       FROM certificates c
       JOIN users u ON u.id = c.student_id
       JOIN examinations e ON e.id = c.examination_id
       JOIN programming_categories pc ON pc.id = c.category_id
       LEFT JOIN institutions inst ON inst.id = c.institution_id
       WHERE c.verification_id = ? OR c.certificate_number = ?
       LIMIT 1`,
      [verificationId, verificationId]
    );

    if (!rows.length) {
      return res.status(404).json({ valid: false, error: 'Certificate not found' });
    }
    return res.json({ valid: true, certificate: rows[0] });
  } catch (err) {
    return res.status(500).json({ error: 'Certificate verification failed' });
  }
}

async function downloadCertificateViaPhp(req, res) {
  try {
    const certId = Number(req.params.id);
    const [rows] = await mysqlPool.query('SELECT student_id, institution_id FROM certificates WHERE id = ? LIMIT 1', [certId]);
    if (!rows.length) return res.status(404).json({ error: 'Certificate not found' });
    if (req.user.role === 'student' && rows[0].student_id !== req.user.id) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    if ((req.user.role === 'institution_admin' || req.user.role === 'mentor') && rows[0].institution_id && rows[0].institution_id !== req.user.institution_id) {
      return res.status(403).json({ error: 'Forbidden: certificate belongs to another institution' });
    }

    const result = await callPhpEndpoint('/api/certificates/render.php', {
      method: 'GET',
      query: { id: certId },
    });

    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    return res.send(result.text);
  } catch (err) {
    return res.status(err.status || 500).json({ error: err.message });
  }
}

async function listNotifications(req, res) {
  try {
    const [rows] = await mysqlPool.query(
      `SELECT * FROM notifications WHERE user_id = ? ORDER BY id DESC LIMIT 50`,
      [req.user.id]
    );
    const unreadCount = rows.filter((n) => !n.is_read).length;
    return res.json({ notifications: rows, unread_count: unreadCount });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load notifications' });
  }
}

async function markNotificationRead(req, res) {
  try {
    await mysqlPool.query(
      `UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?`,
      [Number(req.params.id), req.user.id]
    );
    return res.json({ message: 'Notification marked as read' });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to update notification' });
  }
}

async function markAllNotificationsRead(req, res) {
  try {
    await mysqlPool.query(`UPDATE notifications SET is_read = 1 WHERE user_id = ?`, [req.user.id]);
    return res.json({ message: 'All notifications marked as read' });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to update notifications' });
  }
}

module.exports = {
  listMyCertificates,
  verifyCertificate,
  downloadCertificateViaPhp,
  listNotifications,
  markNotificationRead,
  markAllNotificationsRead,
};
