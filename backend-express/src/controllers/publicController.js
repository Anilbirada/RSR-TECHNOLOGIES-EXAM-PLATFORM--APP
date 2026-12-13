const { mysqlPool } = require('../config/db');

async function getPortalOverview(req, res) {
  try {
    const [categories] = await mysqlPool.query(
      `SELECT pc.id, pc.name, pc.slug, pc.description, pc.icon,
              (SELECT COUNT(*) FROM questions q WHERE q.category_id = pc.id AND q.is_active = 1 AND q.review_status = 'approved') AS question_count,
              (SELECT COUNT(*) FROM examinations e WHERE e.category_id = pc.id AND e.status = 'active') AS exam_count
       FROM programming_categories pc
       WHERE pc.is_active = 1
       ORDER BY pc.id ASC`
    );

    const [exams] = await mysqlPool.query(
      `SELECT e.id, e.category_id, pc.name AS category_name, e.title, e.description,
              e.total_questions, e.duration_minutes, e.total_marks, e.is_practice
       FROM examinations e
       JOIN programming_categories pc ON pc.id = e.category_id
       WHERE e.status = 'active'
       ORDER BY e.id DESC`
    );

    const [institutions] = await mysqlPool.query(
      `SELECT id, name, code, email, phone, address FROM institutions WHERE is_active = 1 ORDER BY id ASC`
    );

    const [departments] = await mysqlPool.query(
      `SELECT id, institution_id, name, code FROM departments ORDER BY name ASC`
    );

    const [settingsRows] = await mysqlPool.query(
      `SELECT setting_key, setting_value FROM platform_settings`
    );
    const settings = {};
    settingsRows.forEach((r) => { settings[r.setting_key] = r.setting_value; });

    return res.json({
      categories,
      published_exams: exams,
      institutions,
      departments,
      settings,
    });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load portal overview', details: err.message });
  }
}

module.exports = {
  getPortalOverview,
};
