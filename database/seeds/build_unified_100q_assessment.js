const path = require('path');
const crypto = require('crypto');
require(path.resolve(__dirname, '../../backend-express/node_modules/dotenv')).config({
  path: path.resolve(__dirname, '../../backend-express/.env'),
});
const { mysqlPool } = require('../../backend-express/src/config/db');

const MANDATORY_10 = [
  'HTML5',
  'CSS3',
  'JavaScript',
  'PHP',
  'React.js',
  'Express.js',
  'MySQL',
  'PostgreSQL',
  'Cloud Deployment',
  'GitHub',
];

const GAP_FILLING_QUESTIONS = [
  // PHP (2)
  {
    category: 'PHP',
    difficulty: 'Intermediate',
    title: 'PHP PDO Prepared Statements',
    statement: 'Which PHP PDO feature prevents SQL injection when executing queries with user-supplied input?',
    options: [
      ['Prepared statements with bound parameters', true],
      ['Concatenating $_POST values directly in SQL', false],
      ['Using echo before database queries', false],
      ['Storing SQL queries in cookies', false],
    ],
    explanation: 'Prepared statements separate SQL syntax from parameter values, preventing SQL injection.',
  },
  {
    category: 'PHP',
    difficulty: 'Intermediate',
    title: 'PHP Secure Password Hashing',
    statement: 'Which built-in PHP function creates a strong, salted password hash using bcrypt or Argon2?',
    options: [
      ['md5()', false],
      ['sha1()', false],
      ['password_hash()', true],
      ['base64_encode()', false],
    ],
    explanation: 'password_hash() generates a cryptographically strong salted hash compatible with password_verify().',
  },
  // Express.js (2)
  {
    category: 'Express.js',
    difficulty: 'Intermediate',
    title: 'Express Error-Handling Middleware',
    statement: 'How many arguments must an Express.js error-handling middleware function accept?',
    options: [
      ['2 arguments (req, res)', false],
      ['3 arguments (req, res, next)', false],
      ['4 arguments (err, req, res, next)', true],
      ['1 argument (err)', false],
    ],
    explanation: 'Express identifies error-handling middleware strictly by its 4-parameter signature: (err, req, res, next).',
  },
  {
    category: 'Express.js',
    difficulty: 'Advanced',
    title: 'Express JWT Authorization Middleware',
    statement: 'In an Express REST API, where should role-based access control (RBAC) be enforced?',
    options: [
      ['Only in React frontend state', false],
      ['In server-side authorization middleware after JWT verification', true],
      ['Inside CSS stylesheets', false],
      ['In browser localStorage', false],
    ],
    explanation: 'Server-side middleware must verify JWT identity and role permissions on every protected route.',
  },
  // MySQL (2)
  {
    category: 'MySQL',
    difficulty: 'Intermediate',
    title: 'MySQL LEFT JOIN Behavior',
    statement: 'Which MySQL join returns all rows from the left table and matched rows (or NULL) from the right table?',
    options: [
      ['INNER JOIN', false],
      ['LEFT JOIN', true],
      ['CROSS JOIN', false],
      ['SELF JOIN', false],
    ],
    explanation: 'LEFT JOIN preserves every row from the left table even when no matching record exists in the right table.',
  },
  {
    category: 'MySQL',
    difficulty: 'Advanced',
    title: 'MySQL ACID Transactions',
    statement: 'Which MySQL statement undoes uncommitted changes made within the current transaction if an error occurs?',
    options: [
      ['COMMIT', false],
      ['ROLLBACK', true],
      ['TRUNCATE', false],
      ['ALTER', false],
    ],
    explanation: 'ROLLBACK reverts all changes in the active transaction to preserve atomicity and data integrity.',
  },
  // PostgreSQL (4)
  {
    category: 'PostgreSQL',
    difficulty: 'Intermediate',
    title: 'PostgreSQL JSONB Storage',
    statement: 'Which PostgreSQL data type stores JSON in a decomposed binary format supporting GIN indexing?',
    options: [
      ['TEXT', false],
      ['JSONB', true],
      ['VARCHAR', false],
      ['BYTEA', false],
    ],
    explanation: 'JSONB stores binary parsed JSON, avoiding re-parsing on read and supporting fast GIN indexes.',
  },
  {
    category: 'PostgreSQL',
    difficulty: 'Intermediate',
    title: 'PostgreSQL Auto-Incrementing Key',
    statement: 'Which PostgreSQL pseudo-type is commonly used to define an auto-incrementing 64-bit integer primary key?',
    options: [
      ['BIGSERIAL', true],
      ['BOOLEAN', false],
      ['TIMESTAMPTZ', false],
      ['UUID_AUTO', false],
    ],
    explanation: 'BIGSERIAL automatically creates a sequence and sets the default value for a 64-bit integer column.',
  },
  {
    category: 'PostgreSQL',
    difficulty: 'Advanced',
    title: 'PostgreSQL HAVING Clause',
    statement: 'In PostgreSQL, which clause filters grouped rows after aggregate functions like AVG() or COUNT() are computed?',
    options: [
      ['WHERE', false],
      ['HAVING', true],
      ['LIMIT', false],
      ['OFFSET', false],
    ],
    explanation: 'WHERE filters individual rows before grouping; HAVING filters aggregated groups after GROUP BY.',
  },
  {
    category: 'PostgreSQL',
    difficulty: 'Advanced',
    title: 'PostgreSQL Views Refresh',
    statement: 'Which SQL command updates the cached query results stored in a PostgreSQL MATERIALIZED VIEW?',
    options: [
      ['UPDATE MATERIALIZED VIEW', false],
      ['REFRESH MATERIALIZED VIEW', true],
      ['RELOAD VIEW', false],
      ['SYNC MATERIALIZED VIEW', false],
    ],
    explanation: 'REFRESH MATERIALIZED VIEW recomputes and replaces the stored contents of a materialized view.',
  },
  // Cloud Deployment (1)
  {
    category: 'Cloud Deployment',
    difficulty: 'Intermediate',
    title: 'Cloud Environment Variables & Secrets',
    statement: 'Where should database passwords and JWT secrets be stored for a cloud-deployed application?',
    options: [
      ['Hardcoded inside frontend React components', false],
      ['Committed in a public GitHub repository', false],
      ['In encrypted cloud environment variables excluded from version control', true],
      ['Inside HTML meta tags', false],
    ],
    explanation: 'Sensitive credentials must be injected via cloud environment variables and never committed to Git or exposed to browsers.',
  },
  // GitHub (1)
  {
    category: 'GitHub',
    difficulty: 'Intermediate',
    title: 'GitHub Merge Conflict Resolution',
    statement: 'When two Git branches modify the same lines of a file differently, what must a developer do before completing the merge?',
    options: [
      ['Delete the entire repository', false],
      ['Inspect conflict markers, choose the correct code, stage the file, and commit', true],
      ['Force-push without resolving', false],
      ['Disable .gitignore', false],
    ],
    explanation: 'Merge conflicts require manually reconciling the marked sections, staging with git add, and committing.',
  },
];

async function main() {
  const conn = await mysqlPool.getConnection();
  try {
    // 1. Mark Excel-imported questions
    await conn.query("UPDATE questions SET question_source = 'excel_import' WHERE import_batch_id IS NOT NULL AND question_source = 'manual'");

    // 2. Promote existing Excel Cloud & GitHub unmapped questions to categories 9 & 10
    await conn.query(
      "UPDATE questions SET category_id = 9, topic_id = (SELECT id FROM topics WHERE category_id = 9 LIMIT 1), review_status = 'approved' WHERE source_category_label = 'Cloud' AND import_batch_id IS NOT NULL"
    );
    await conn.query(
      "UPDATE questions SET category_id = 10, topic_id = (SELECT id FROM topics WHERE category_id = 10 LIMIT 1), review_status = 'approved' WHERE source_category_label = 'GitHub' AND import_batch_id IS NOT NULL"
    );

    // 3. Audit existing valid Excel questions per mandatory technology
    const [cats] = await conn.query('SELECT id, name FROM programming_categories');
    const catIdByName = new Map(cats.map((c) => [c.name, c.id]));
    const [topics] = await conn.query('SELECT id, category_id FROM topics');
    const defaultTopicByCat = new Map();
    for (const t of topics) {
      if (!defaultTopicByCat.has(t.category_id)) defaultTopicByCat.set(t.category_id, t.id);
    }

    console.log('\n--- QUESTION BANK AUDIT (EXISTING EXCEL WORKBOOK) ---');
    for (const tech of MANDATORY_10) {
      const cid = catIdByName.get(tech);
      const [[row]] = await conn.query(
        "SELECT COUNT(*) AS cnt FROM questions WHERE category_id = ? AND is_active = 1 AND review_status = 'approved' AND question_source = 'excel_import'",
        [cid]
      );
      const existing = row.cnt;
      const missing = Math.max(0, 10 - existing);
      console.log(`${tech.padEnd(18)} | Existing Excel: ${String(existing).padStart(2)} | Required: 10 | Missing: ${missing}`);
    }

    // 4. Insert missing gap-filling questions (idempotent by statement)
    for (const gq of GAP_FILLING_QUESTIONS) {
      const cid = catIdByName.get(gq.category);
      const tid = defaultTopicByCat.get(cid);
      const [exists] = await conn.query('SELECT id FROM questions WHERE LOWER(TRIM(statement)) = ? LIMIT 1', [gq.statement.toLowerCase()]);
      if (exists.length) continue;

      const [ins] = await conn.query(
        `INSERT INTO questions (
          category_id, topic_id, institution_id, created_by, difficulty, question_format,
          title, statement, explanation, marks, negative_marks, tags, question_source, is_active, review_status
        ) VALUES (?, ?, 1, 1, ?, 'single_choice', ?, ?, ?, 1.00, 0.00, ?, 'gap_filling', 1, 'approved')`,
        [cid, tid, gq.difficulty, gq.title, gq.statement, gq.explanation, gq.category]
      );
      const labels = ['A', 'B', 'C', 'D'];
      for (let i = 0; i < gq.options.length; i += 1) {
        await conn.query(
          'INSERT INTO question_options (question_id, option_label, option_text, is_correct, sort_order) VALUES (?, ?, ?, ?, ?)',
          [ins.insertId, labels[i], gq.options[i][0], gq.options[i][1] ? 1 : 0, i + 1]
        );
      }
    }

    // 5. Select EXACTLY 10 approved questions per technology in strict order (1..100)
    const finalQuestions = [];
    for (const tech of MANDATORY_10) {
      const cid = catIdByName.get(tech);
      const [qRows] = await conn.query(
        `SELECT q.id, q.source_question_no, q.title, q.statement, q.code_snippet, q.marks, q.negative_marks,
                q.difficulty, q.question_format, q.question_source, t.name AS topic_name, pc.name AS category_name
         FROM questions q
         JOIN topics t ON t.id = q.topic_id
         JOIN programming_categories pc ON pc.id = q.category_id
         WHERE q.category_id = ? AND q.is_active = 1 AND q.review_status = 'approved'
           AND q.question_source IN ('excel_import', 'gap_filling')
         ORDER BY CASE WHEN q.question_source = 'excel_import' THEN 0 ELSE 1 END,
                  COALESCE(q.source_question_no, 9999) ASC, q.id ASC
         LIMIT 10`,
        [cid]
      );
      if (qRows.length !== 10) {
        throw new Error(`Strict validation failed: ${tech} has ${qRows.length} questions instead of 10`);
      }
      finalQuestions.push(...qRows);
    }

    const qIds = finalQuestions.map((q) => q.id);
    const [optRows] = await conn.query(
      'SELECT id, question_id, option_label, option_text, sort_order FROM question_options WHERE question_id IN (?) ORDER BY sort_order ASC, id ASC',
      [qIds]
    );
    const optMap = new Map();
    optRows.forEach((o) => {
      if (!optMap.has(o.question_id)) optMap.set(o.question_id, []);
      optMap.get(o.question_id).push(o);
    });

    const snapshot = finalQuestions.map((q, idx) => ({
      ...q,
      question_number: idx + 1,
      marks: 1,
      options: optMap.get(q.id) || [],
    }));
    const snapshotJson = JSON.stringify(snapshot);
    const snapshotHash = crypto.createHash('sha256').update(snapshotJson).digest('hex');

    const instructions = [
      '• Examination: DSATM – FULL STACK TECHNOLOGY ASSESSMENT',
      '• Total Questions: 100 (10 questions each across 10 mandatory technologies)',
      '• Technology Sequence: HTML5 (1-10), CSS3 (11-20), JavaScript (21-30), PHP (31-40), React.js (41-50), Express.js (51-60), MySQL (61-70), PostgreSQL (71-80), Cloud Deployment (81-90), GitHub (91-100)',
      '• Duration: 90 minutes (5,400 seconds) — Server-controlled countdown',
      '• Marking: 1 mark per question; 100 marks total; Passing marks: 50',
      '• Strict Single-Attempt Policy: Only 1 attempt per student. No retakes after submission or expiration.',
      '• Question & Option Order: Fixed and identical for every student (no randomization).',
      '• Browser Full-Screen Mode is required; tab switches, focus loss, and clipboard actions are logged.',
    ].join('\n');

    await conn.beginTransaction();

    // Archive all old separate exams so ONLY ONE unified examination is active
    await conn.query("UPDATE examinations SET status = 'archived' WHERE title != 'DSATM – FULL STACK TECHNOLOGY ASSESSMENT'");

    const [existingUnified] = await conn.query(
      "SELECT id FROM examinations WHERE title = 'DSATM – FULL STACK TECHNOLOGY ASSESSMENT' LIMIT 1"
    );

    let unifiedExamId;
    if (existingUnified.length) {
      unifiedExamId = existingUnified[0].id;
      await conn.query(
        `UPDATE examinations SET
          description = 'Comprehensive assessment covering 10 mandatory web development, backend, database, deployment and version-control technologies.',
          instructions = ?, published_snapshot_json = ?, snapshot_hash = ?,
          total_questions = 100, duration_minutes = 90, total_marks = 100.00, passing_marks = 50.00,
          negative_marking_enabled = 0, randomize_questions = 0, randomize_options = 0,
          require_fullscreen = 1, attempt_limit = 1, is_master_exam = 1, is_practice = 0, status = 'active'
         WHERE id = ?`,
        [instructions, snapshotJson, snapshotHash, unifiedExamId]
      );
      await conn.query('DELETE FROM examination_questions WHERE examination_id = ?', [unifiedExamId]);
    } else {
      const [ins] = await conn.query(
        `INSERT INTO examinations (
          institution_id, created_by, category_id, title, description, instructions,
          published_snapshot_json, snapshot_hash, difficulty_filter, total_questions,
          duration_minutes, total_marks, passing_marks, negative_marking_enabled,
          randomize_questions, randomize_options, require_fullscreen, attempt_limit,
          instant_result, show_explanations, certificate_enabled, is_practice, is_master_exam, status
        ) VALUES (
          1, 1, 3, 'DSATM – FULL STACK TECHNOLOGY ASSESSMENT',
          'Comprehensive assessment covering 10 mandatory web development, backend, database, deployment and version-control technologies.',
          ?, ?, ?, 'All', 100, 90, 100.00, 50.00, 0, 0, 0, 1, 1, 1, 0, 1, 0, 1, 'active'
        )`,
        [instructions, snapshotJson, snapshotHash]
      );
      unifiedExamId = ins.insertId;
    }

    for (let i = 0; i < finalQuestions.length; i += 1) {
      await conn.query(
        'INSERT INTO examination_questions (examination_id, question_id, sort_order, marks_override) VALUES (?, ?, ?, 1.00)',
        [unifiedExamId, finalQuestions[i].id, i + 1]
      );
    }

    // Assign unified exam to all active Institution 1 students
    const [eligible] = await conn.query('SELECT id FROM users WHERE role_id = 4 AND is_active = 1 AND institution_id = 1');
    for (const s of eligible) {
      await conn.query(
        'INSERT IGNORE INTO examination_assignments (examination_id, student_id, assigned_by) SELECT ?, ?, 1 FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM examination_assignments WHERE examination_id = ? AND student_id = ?)',
        [unifiedExamId, s.id, unifiedExamId, s.id]
      );
      await conn.query(
        "INSERT IGNORE INTO exam_checkins (examination_id, student_id, exam_stage) VALUES (?, ?, 'waiting')",
        [unifiedExamId, s.id]
      );
    }

    await conn.commit();
    console.log(`\nUNIFIED EXAM READY: #${unifiedExamId} "DSATM – FULL STACK TECHNOLOGY ASSESSMENT"`);
    console.log(`Questions: 100 (10 x 10 technologies) | Duration: 90 mins | Assigned Students: ${eligible.length}`);
    console.log(`Snapshot SHA-256: ${snapshotHash}`);
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
    await mysqlPool.end();
  }
}

main().catch((err) => { console.error(err); process.exit(1); });
