const { mysqlPool } = require('../config/db');
const { requireFields, sanitizeString } = require('../utils/validate');
const { logAudit } = require('../services/auditService');
const { callPhpEndpoint } = require('../services/phpBridgeService');

async function listCategories(req, res) {
  try {
    const [rows] = await mysqlPool.query(
      `SELECT pc.*,
              (SELECT COUNT(*) FROM questions q WHERE q.category_id = pc.id AND q.is_active = 1 AND q.review_status = 'approved') AS question_count,
              (SELECT COUNT(*) FROM topics t WHERE t.category_id = pc.id) AS topic_count
       FROM programming_categories pc
       ORDER BY pc.id ASC`
    );
    return res.json({ categories: rows });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load categories' });
  }
}

async function listTopics(req, res) {
  try {
    const [rows] = await mysqlPool.query(
      `SELECT t.*, pc.name AS category_name
       FROM topics t
       JOIN programming_categories pc ON pc.id = t.category_id
       ${req.params.id ? 'WHERE t.category_id = ?' : ''}
       ORDER BY pc.id ASC, t.name ASC`,
      req.params.id ? [Number(req.params.id)] : []
    );
    return res.json({ topics: rows });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load topics' });
  }
}

async function createTopic(req, res) {
  try {
    const errMsg = requireFields(req.body, ['name']);
    if (errMsg) return res.status(400).json({ error: errMsg });

    const categoryId = Number(req.params.id || req.body.category_id);
    const name = sanitizeString(req.body.name);
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

    const [result] = await mysqlPool.query(
      `INSERT INTO topics (category_id, name, slug) VALUES (?, ?, ?)`,
      [categoryId, name, slug]
    );
    return res.status(201).json({ id: result.insertId, name, slug });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to create topic', details: err.message });
  }
}

async function listQuestions(req, res) {
  try {
    const conditions = ['q.is_active = 1', "q.review_status = 'approved'"];
    const params = [];

    if (req.query.category_id) {
      conditions.push('q.category_id = ?');
      params.push(Number(req.query.category_id));
    }
    if (req.query.topic_id) {
      conditions.push('q.topic_id = ?');
      params.push(Number(req.query.topic_id));
    }
    if (req.query.difficulty) {
      conditions.push('q.difficulty = ?');
      params.push(req.query.difficulty);
    }
    if (req.query.question_format) {
      conditions.push('q.question_format = ?');
      params.push(req.query.question_format);
    }
    if (req.query.marks) {
      conditions.push('q.marks = ?');
      params.push(Number(req.query.marks));
    }
    if (req.query.search) {
      conditions.push('(q.title LIKE ? OR q.statement LIKE ? OR q.tags LIKE ?)');
      params.push(`%${req.query.search}%`, `%${req.query.search}%`, `%${req.query.search}%`);
    }

    const [questions] = await mysqlPool.query(
      `SELECT q.*, pc.name AS category_name, t.name AS topic_name, u.full_name AS creator_name
       FROM questions q
       JOIN programming_categories pc ON pc.id = q.category_id
       JOIN topics t ON t.id = q.topic_id
       JOIN users u ON u.id = q.created_by
       WHERE ${conditions.join(' AND ')}
       ORDER BY q.id DESC
       LIMIT 300`,
      params
    );

    if (questions.length > 0) {
      const ids = questions.map((q) => q.id);
      const [options] = await mysqlPool.query(
        `SELECT * FROM question_options WHERE question_id IN (?) ORDER BY sort_order ASC, id ASC`,
        [ids]
      );
      const optMap = new Map();
      for (const opt of options) {
        if (!optMap.has(opt.question_id)) optMap.set(opt.question_id, []);
        optMap.get(opt.question_id).push(opt);
      }
      for (const q of questions) {
        q.options = optMap.get(q.id) || [];
      }
    }

    return res.json({ questions });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load questions', details: err.message });
  }
}

async function createQuestion(req, res) {
  const conn = await mysqlPool.getConnection();
  try {
    const errMsg = requireFields(req.body, ['category_id', 'topic_id', 'title', 'statement', 'options']);
    if (errMsg) return res.status(400).json({ error: errMsg });

    if (!Array.isArray(req.body.options) || req.body.options.length < 2) {
      return res.status(400).json({ error: 'At least 2 answer options are required' });
    }
    const hasCorrect = req.body.options.some((o) => Boolean(o.is_correct));
    if (!hasCorrect) {
      return res.status(400).json({ error: 'At least 1 correct option must be marked' });
    }

    await conn.beginTransaction();
    const [result] = await conn.query(
      `INSERT INTO questions (
        category_id, topic_id, institution_id, created_by, difficulty, question_format,
        title, statement, code_snippet, image_url, explanation, marks, negative_marks, tags
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        Number(req.body.category_id),
        Number(req.body.topic_id),
        req.user.role === 'super_admin' ? (req.body.institution_id || null) : req.user.institution_id,
        req.user.id,
        req.body.difficulty || 'Intermediate',
        req.body.question_format || 'single_choice',
        sanitizeString(req.body.title),
        String(req.body.statement).trim(),
        req.body.code_snippet || null,
        req.body.image_url ? sanitizeString(req.body.image_url) : null,
        String(req.body.explanation || 'Refer to official language specification.').trim(),
        Number(req.body.marks || 2),
        Number(req.body.negative_marks || 0),
        req.body.tags ? sanitizeString(req.body.tags) : null,
      ]
    );

    const questionId = result.insertId;
    const labels = ['A', 'B', 'C', 'D', 'E', 'F'];
    for (let i = 0; i < req.body.options.length; i += 1) {
      const opt = req.body.options[i];
      await conn.query(
        `INSERT INTO question_options (question_id, option_label, option_text, is_correct, sort_order)
         VALUES (?, ?, ?, ?, ?)`,
        [questionId, opt.option_label || labels[i] || String(i + 1), String(opt.option_text), opt.is_correct ? 1 : 0, i + 1]
      );
    }

    await conn.commit();
    await logAudit({
      userId: req.user.id,
      action: 'QUESTION_CREATED',
      entityType: 'question',
      entityId: questionId,
      ipAddress: req.ip,
    });

    return res.status(201).json({ id: questionId, message: 'Question created' });
  } catch (err) {
    await conn.rollback();
    return res.status(500).json({ error: 'Failed to create question', details: err.message });
  } finally {
    conn.release();
  }
}

async function updateQuestion(req, res) {
  const conn = await mysqlPool.getConnection();
  try {
    const qId = Number(req.params.id);
    await conn.beginTransaction();

    await conn.query(
      `UPDATE questions SET
        category_id = COALESCE(?, category_id),
        topic_id = COALESCE(?, topic_id),
        difficulty = COALESCE(?, difficulty),
        question_format = COALESCE(?, question_format),
        title = COALESCE(?, title),
        statement = COALESCE(?, statement),
        code_snippet = ?,
        explanation = COALESCE(?, explanation),
        marks = COALESCE(?, marks),
        negative_marks = COALESCE(?, negative_marks),
        tags = ?
       WHERE id = ?`,
      [
        req.body.category_id ? Number(req.body.category_id) : null,
        req.body.topic_id ? Number(req.body.topic_id) : null,
        req.body.difficulty || null,
        req.body.question_format || null,
        req.body.title ? sanitizeString(req.body.title) : null,
        req.body.statement || null,
        req.body.code_snippet !== undefined ? req.body.code_snippet : null,
        req.body.explanation || null,
        req.body.marks !== undefined ? Number(req.body.marks) : null,
        req.body.negative_marks !== undefined ? Number(req.body.negative_marks) : null,
        req.body.tags !== undefined ? sanitizeString(req.body.tags) : null,
        qId,
      ]
    );

    if (Array.isArray(req.body.options) && req.body.options.length >= 2) {
      await conn.query('DELETE FROM question_options WHERE question_id = ?', [qId]);
      const labels = ['A', 'B', 'C', 'D', 'E', 'F'];
      for (let i = 0; i < req.body.options.length; i += 1) {
        const opt = req.body.options[i];
        await conn.query(
          `INSERT INTO question_options (question_id, option_label, option_text, is_correct, sort_order)
           VALUES (?, ?, ?, ?, ?)`,
          [qId, opt.option_label || labels[i] || String(i + 1), String(opt.option_text), opt.is_correct ? 1 : 0, i + 1]
        );
      }
    }

    await conn.commit();
    return res.json({ message: 'Question updated' });
  } catch (err) {
    await conn.rollback();
    return res.status(500).json({ error: 'Failed to update question', details: err.message });
  } finally {
    conn.release();
  }
}

async function duplicateQuestion(req, res) {
  const conn = await mysqlPool.getConnection();
  try {
    const qId = Number(req.params.id);
    const [rows] = await conn.query('SELECT * FROM questions WHERE id = ? LIMIT 1', [qId]);
    if (!rows.length) return res.status(404).json({ error: 'Question not found' });

    const q = rows[0];
    const [options] = await conn.query('SELECT * FROM question_options WHERE question_id = ? ORDER BY sort_order ASC', [qId]);

    await conn.beginTransaction();
    const [ins] = await conn.query(
      `INSERT INTO questions (
        category_id, topic_id, institution_id, created_by, difficulty, question_format,
        title, statement, code_snippet, image_url, explanation, marks, negative_marks, tags
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        q.category_id,
        q.topic_id,
        req.user.institution_id || q.institution_id,
        req.user.id,
        q.difficulty,
        q.question_format,
        `${q.title} (Copy)`,
        q.statement,
        q.code_snippet,
        q.image_url,
        q.explanation,
        q.marks,
        q.negative_marks,
        q.tags,
      ]
    );

    for (const opt of options) {
      await conn.query(
        `INSERT INTO question_options (question_id, option_label, option_text, is_correct, sort_order)
         VALUES (?, ?, ?, ?, ?)`,
        [ins.insertId, opt.option_label, opt.option_text, opt.is_correct, opt.sort_order]
      );
    }
    await conn.commit();

    return res.status(201).json({ id: ins.insertId, message: 'Question duplicated' });
  } catch (err) {
    await conn.rollback();
    return res.status(500).json({ error: 'Failed to duplicate question' });
  } finally {
    conn.release();
  }
}

async function deleteQuestion(req, res) {
  try {
    await mysqlPool.query('UPDATE questions SET is_active = 0 WHERE id = ?', [Number(req.params.id)]);
    return res.json({ message: 'Question archived' });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to delete question' });
  }
}

async function importQuestionsViaPhp(req, res) {
  try {
    const errMsg = requireFields(req.body, ['csv_content']);
    if (errMsg) return res.status(400).json({ error: errMsg });

    const result = await callPhpEndpoint('/api/questions/import.php', {
      method: 'POST',
      body: {
        created_by: req.user.id,
        institution_id: req.user.institution_id,
        csv_content: req.body.csv_content,
      },
    });

    await logAudit({
      userId: req.user.id,
      action: 'QUESTIONS_IMPORTED_PHP',
      entityType: 'question',
      ipAddress: req.ip,
      details: result.data,
    });

    return res.json(result.data);
  } catch (err) {
    return res.status(err.status || 500).json({ error: err.message });
  }
}

async function exportQuestionsViaPhp(req, res) {
  try {
    const result = await callPhpEndpoint('/api/questions/export.php', {
      method: 'GET',
      query: {
        category_id: req.query.category_id,
        difficulty: req.query.difficulty,
      },
    });
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="rsr_question_bank.csv"');
    return res.send(result.text);
  } catch (err) {
    return res.status(err.status || 500).json({ error: err.message });
  }
}

module.exports = {
  listCategories,
  listTopics,
  createTopic,
  listQuestions,
  createQuestion,
  updateQuestion,
  duplicateQuestion,
  deleteQuestion,
  importQuestionsViaPhp,
  exportQuestionsViaPhp,
};
