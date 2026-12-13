const multer = require('multer');
const { mysqlPool } = require('../config/db');
const { analyzeWorkbookBuffer, analyzeSheetsObject, commitAnalyzedBatch } = require('../services/excelImportService');
const { logAudit } = require('../services/auditService');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const ok = /\.(xlsx|xls|csv)$/i.test(file.originalname);
    cb(ok ? null : new Error('Only .xlsx, .xls, and .csv files are allowed'), ok);
  },
});

async function previewExcelImport(req, res) {
  try {
    let analysis;
    if (req.file) {
      analysis = await analyzeWorkbookBuffer(req.file.buffer, req.file.originalname);
    } else if (Array.isArray(req.body.sheets)) {
      analysis = await analyzeSheetsObject(req.body.sheets, req.body.filename || 'workbook.xlsx');
    } else {
      return res.status(400).json({ error: 'Upload an Excel/CSV file or provide sheets payload' });
    }
    return res.json(analysis);
  } catch (err) {
    return res.status(400).json({ error: 'Failed to parse workbook', details: err.message });
  }
}

async function approveExcelImport(req, res) {
  try {
    let analysis;
    if (req.file) {
      analysis = await analyzeWorkbookBuffer(req.file.buffer, req.file.originalname);
    } else if (Array.isArray(req.body.sheets)) {
      analysis = await analyzeSheetsObject(req.body.sheets, req.body.filename || 'workbook.xlsx');
    } else {
      return res.status(400).json({ error: 'Upload an Excel/CSV file or provide sheets payload' });
    }

    const result = await commitAnalyzedBatch(analysis, req.user.id);
    await logAudit({
      userId: req.user.id,
      action: 'EXCEL_WORKBOOK_IMPORTED',
      entityType: 'import_batch',
      entityId: result.batch_id,
      ipAddress: req.ip,
      details: { filename: analysis.summary.filename, total_imported: result.total_imported },
    });

    return res.status(result.already_imported ? 200 : 201).json(result);
  } catch (err) {
    return res.status(500).json({ error: 'Failed to approve Excel import', details: err.message });
  }
}

async function listImportBatches(req, res) {
  try {
    const [rows] = await mysqlPool.query(
      `SELECT ib.*, u.full_name AS uploaded_by_name
       FROM import_batches ib
       JOIN users u ON u.id = ib.uploaded_by
       ORDER BY ib.id DESC LIMIT 50`
    );
    return res.json({ batches: rows });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load import history' });
  }
}

async function listReviewQueue(req, res) {
  try {
    const status = req.query.status || '';
    const conds = status
      ? ['q.review_status = ?']
      : ["q.review_status IN ('flagged', 'unmapped', 'archived')"];
    const params = status ? [status] : [];

    const [questions] = await mysqlPool.query(
      `SELECT q.*, pc.name AS category_name, t.name AS topic_name
       FROM questions q
       JOIN programming_categories pc ON pc.id = q.category_id
       JOIN topics t ON t.id = q.topic_id
       WHERE ${conds.join(' AND ')}
       ORDER BY q.source_row_number ASC, q.id DESC`,
      params
    );

    if (questions.length) {
      const ids = questions.map((q) => q.id);
      const [opts] = await mysqlPool.query('SELECT * FROM question_options WHERE question_id IN (?) ORDER BY sort_order ASC', [ids]);
      const optMap = new Map();
      opts.forEach((o) => {
        if (!optMap.has(o.question_id)) optMap.set(o.question_id, []);
        optMap.get(o.question_id).push(o);
      });
      questions.forEach((q) => { q.options = optMap.get(q.id) || []; });
    }

    return res.json({ questions });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load review queue' });
  }
}

async function resolveReviewQuestion(req, res) {
  const conn = await mysqlPool.getConnection();
  try {
    const qId = Number(req.params.id);
    await conn.beginTransaction();

    await conn.query(
      `UPDATE questions SET
        category_id = COALESCE(?, category_id),
        statement = COALESCE(?, statement),
        explanation = COALESCE(?, explanation),
        review_status = ?,
        is_active = ?,
        review_notes = COALESCE(?, review_notes)
       WHERE id = ?`,
      [
        req.body.category_id ? Number(req.body.category_id) : null,
        req.body.statement || null,
        req.body.explanation !== undefined ? req.body.explanation : null,
        req.body.review_status || 'approved',
        req.body.review_status === 'archived' ? 0 : 1,
        req.body.review_notes || 'Reviewed by administrator',
        qId,
      ]
    );

    if (Array.isArray(req.body.options)) {
      for (const opt of req.body.options) {
        await conn.query(
          `UPDATE question_options SET option_text = ?, is_correct = ? WHERE id = ? AND question_id = ?`,
          [opt.option_text, opt.is_correct ? 1 : 0, opt.id, qId]
        );
      }
    }

    await conn.commit();
    return res.json({ message: 'Question updated and review status saved' });
  } catch (err) {
    await conn.rollback();
    return res.status(500).json({ error: 'Failed to update reviewed question', details: err.message });
  } finally {
    conn.release();
  }
}

module.exports = {
  upload,
  previewExcelImport,
  approveExcelImport,
  listImportBatches,
  listReviewQueue,
  resolveReviewQuestion,
};
