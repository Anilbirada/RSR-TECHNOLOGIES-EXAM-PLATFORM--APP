const crypto = require('crypto');
const XLSX = require('xlsx');
const { mysqlPool } = require('../config/db');

const CATEGORY_ALIASES = {
  html: 'HTML5',
  html5: 'HTML5',
  css: 'CSS3',
  css3: 'CSS3',
  javascript: 'JavaScript',
  js: 'JavaScript',
  php: 'PHP',
  react: 'React.js',
  'react.js': 'React.js',
  reactjs: 'React.js',
  express: 'Express.js',
  'express.js': 'Express.js',
  expressjs: 'Express.js',
  mysql: 'MySQL',
  postgresql: 'PostgreSQL',
  postgres: 'PostgreSQL',
};

const FORMULA_ERROR_REGEX = /^(Err:\d+\*?|\#REF!|\#NAME\?|\#VALUE!|\#N\/A|\#DIV\/0!)$/i;

function normalizeHeader(h) {
  return String(h || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function detectColumnMapping(headers) {
  const map = {};
  headers.forEach((raw, idx) => {
    const h = normalizeHeader(raw);
    if (!h) return;
    if (/^(question no\.?|q\.?\s*no\.?|q\.?\s*id|sno|s\.no|#)$/.test(h)) map.question_no = idx;
    else if (/(technology|category|language|subject|topic)/.test(h)) map.category = idx;
    else if (/^(question|question statement|statement|prompt)$/.test(h)) map.statement = idx;
    else if (/^(option\s*a|a)$/.test(h)) map.option_a = idx;
    else if (/^(option\s*b|b)$/.test(h)) map.option_b = idx;
    else if (/^(option\s*c|c)$/.test(h)) map.option_c = idx;
    else if (/^(option\s*d|d)$/.test(h)) map.option_d = idx;
    else if (/^(correct option|answer option|correct letter|key)$/.test(h)) map.correct_option = idx;
    else if (/^(correct answer|answer|right answer)$/.test(h)) map.correct_answer = idx;
    else if (/(explanation|rationale|solution)/.test(h)) map.explanation = idx;
    else if (/^(difficulty|level)$/.test(h)) map.difficulty = idx;
    else if (/^(marks|score|points)$/.test(h)) map.marks = idx;
    else if (/(negative)/.test(h)) map.negative_marks = idx;
  });
  return map;
}

function parseInstructionsSheet(rows) {
  const instructions = {};
  for (let i = 1; i < rows.length; i += 1) {
    const k = String(rows[i]?.[0] || '').trim();
    const v = String(rows[i]?.[1] || '').trim();
    if (k) instructions[k] = v;
  }
  return instructions;
}

function parseAnswerKeySheet(rows) {
  const keyMap = new Map();
  if (!rows.length) return keyMap;
  const colMap = detectColumnMapping(rows[0]);
  for (let i = 1; i < rows.length; i += 1) {
    const r = rows[i];
    if (!r || r.every((c) => String(c || '').trim() === '')) continue;
    const qNo = colMap.question_no !== undefined ? String(r[colMap.question_no] || '').trim() : String(i);
    const opt = colMap.correct_option !== undefined ? String(r[colMap.correct_option] || '').trim() : '';
    const ans = colMap.correct_answer !== undefined ? String(r[colMap.correct_answer] || '').trim() : '';
    if (qNo) keyMap.set(qNo, { correct_option: opt, correct_answer: ans });
  }
  return keyMap;
}

function resolveCorrectOption(correctOptionRaw, correctAnswerRaw, options) {
  const cleanOpt = String(correctOptionRaw || '').trim().toUpperCase().replace(/^OPTION\s+/i, '');
  if (['A', 'B', 'C', 'D'].includes(cleanOpt)) {
    const matched = options.find((o) => o.label === cleanOpt);
    if (matched) return { label: cleanOpt, ambiguous: false };
  }
  if (correctAnswerRaw && !FORMULA_ERROR_REGEX.test(correctAnswerRaw)) {
    const matches = options.filter((o) => o.text.trim().toLowerCase() === String(correctAnswerRaw).trim().toLowerCase());
    if (matches.length === 1) return { label: matches[0].label, ambiguous: false };
    if (matches.length > 1) return { label: null, ambiguous: true };
  }
  return { label: null, ambiguous: false };
}

async function analyzeWorkbookBuffer(buffer, filename = 'workbook.xlsx') {
  const fileHash = crypto.createHash('sha256').update(buffer).digest('hex');
  const workbook = XLSX.read(buffer, { type: 'buffer', cellText: true, cellDates: false });
  return analyzeSheetsObject(
    workbook.SheetNames.map((name) => ({
      name,
      rows: XLSX.utils.sheet_to_json(workbook.Sheets[name], { header: 1, defval: '', raw: false }),
    })),
    filename,
    fileHash
  );
}

async function analyzeSheetsObject(sheets, filename = 'workbook.xlsx', fileHash = null) {
  const hash = fileHash || crypto.createHash('sha256').update(JSON.stringify(sheets)).digest('hex');
  const [catRows] = await mysqlPool.query('SELECT id, name FROM programming_categories');
  const catByName = new Map(catRows.map((c) => [c.name, c.id]));

  const [existingQ] = await mysqlPool.query('SELECT id, LOWER(TRIM(statement)) AS stmt FROM questions');
  const existingStmtSet = new Set(existingQ.map((q) => q.stmt));
  const seenInBatch = new Set();

  let instructions = {};
  let answerKeyMap = new Map();

  for (const sheet of sheets) {
    const lname = sheet.name.toLowerCase();
    if (lname.includes('instruction')) {
      instructions = { ...instructions, ...parseInstructionsSheet(sheet.rows) };
    } else if (lname.includes('answer key')) {
      answerKeyMap = parseAnswerKeySheet(sheet.rows);
    }
  }

  const parsedQuestions = [];
  const worksheetSummaries = [];

  for (const sheet of sheets) {
    const lname = sheet.name.toLowerCase();
    if (lname.includes('instruction') || lname.includes('answer key')) {
      worksheetSummaries.push({ name: sheet.name, role: lname.includes('instruction') ? 'instructions' : 'answer_key', rows: sheet.rows.length });
      continue;
    }

    if (!sheet.rows.length) continue;
    const headers = sheet.rows[0];
    const colMap = detectColumnMapping(headers);
    if (colMap.statement === undefined) {
      worksheetSummaries.push({ name: sheet.name, role: 'unrecognized', rows: sheet.rows.length });
      continue;
    }

    let sheetCount = 0;
    for (let rIdx = 1; rIdx < sheet.rows.length; rIdx += 1) {
      const row = sheet.rows[rIdx];
      if (!row || row.every((c) => String(c || '').trim() === '')) continue;

      sheetCount += 1;
      const rowNumber = rIdx + 1;
      const qNoRaw = colMap.question_no !== undefined ? String(row[colMap.question_no] || '').trim() : String(sheetCount);
      const qNo = Number.parseInt(qNoRaw, 10) || sheetCount;
      const rawCat = colMap.category !== undefined ? String(row[colMap.category] || '').trim() : sheet.name;
      const statement = String(row[colMap.statement] || '').trim();

      const options = [
        { label: 'A', text: colMap.option_a !== undefined ? String(row[colMap.option_a] || '').trim() : '' },
        { label: 'B', text: colMap.option_b !== undefined ? String(row[colMap.option_b] || '').trim() : '' },
        { label: 'C', text: colMap.option_c !== undefined ? String(row[colMap.option_c] || '').trim() : '' },
        { label: 'D', text: colMap.option_d !== undefined ? String(row[colMap.option_d] || '').trim() : '' },
      ];

      let correctOptionRaw = colMap.correct_option !== undefined ? String(row[colMap.correct_option] || '').trim() : '';
      let correctAnswerRaw = colMap.correct_answer !== undefined ? String(row[colMap.correct_answer] || '').trim() : '';

      if (!correctOptionRaw && answerKeyMap.has(String(qNo))) {
        correctOptionRaw = answerKeyMap.get(String(qNo)).correct_option;
        correctAnswerRaw = correctAnswerRaw || answerKeyMap.get(String(qNo)).correct_answer;
      }

      const explanation = colMap.explanation !== undefined ? String(row[colMap.explanation] || '').trim() : '';
      const difficultyRaw = colMap.difficulty !== undefined ? String(row[colMap.difficulty] || '').trim() : '';
      const marksRaw = colMap.marks !== undefined ? Number(row[colMap.marks]) : 1;
      const negRaw = colMap.negative_marks !== undefined ? Number(row[colMap.negative_marks]) : 0;

      const flags = [];
      if (!statement) flags.push('Missing question statement');
      const nonEmptyOptions = options.filter((o) => o.text !== '');
      if (nonEmptyOptions.length < 2) flags.push('Fewer than 2 answer options');

      const formulaErrOpts = options.filter((o) => FORMULA_ERROR_REGEX.test(o.text)).map((o) => `Option ${o.label} (${o.text})`);
      if (formulaErrOpts.length > 0) flags.push(`Excel formula error in ${formulaErrOpts.join(', ')}`);
      if (FORMULA_ERROR_REGEX.test(correctAnswerRaw)) flags.push(`Excel formula error in Correct Answer (${correctAnswerRaw})`);

      const resolved = resolveCorrectOption(correctOptionRaw, correctAnswerRaw, nonEmptyOptions);
      if (resolved.ambiguous) flags.push('Ambiguous correct answer text matches multiple options');
      else if (!resolved.label) flags.push('Missing or invalid correct option reference');

      const stmtKey = statement.toLowerCase();
      const isDuplicate = Boolean(stmtKey && (existingStmtSet.has(stmtKey) || seenInBatch.has(stmtKey)));
      if (stmtKey) seenInBatch.add(stmtKey);

      const mappedCatName = CATEGORY_ALIASES[rawCat.toLowerCase()] || null;
      const mappedCategoryId = mappedCatName ? catByName.get(mappedCatName) : null;

      let reviewStatus = 'approved';
      if (flags.length > 0) reviewStatus = 'flagged';
      else if (!mappedCategoryId) reviewStatus = 'unmapped';

      parsedQuestions.push({
        source_question_no: qNo,
        source_worksheet: sheet.name,
        source_row_number: rowNumber,
        source_category_label: rawCat,
        mapped_category_name: mappedCatName || 'Unmapped',
        mapped_category_id: mappedCategoryId || catByName.get('HTML5'), // fallback FK for DB storage while review_status='unmapped'
        statement,
        options,
        correct_option: resolved.label,
        correct_answer_raw: correctAnswerRaw,
        explanation,
        difficulty: ['Beginner', 'Intermediate', 'Advanced', 'Expert'].includes(difficultyRaw) ? difficultyRaw : 'Beginner',
        marks: Number.isFinite(marksRaw) && marksRaw > 0 ? marksRaw : 1,
        negative_marks: Number.isFinite(negRaw) && negRaw >= 0 ? negRaw : 0,
        is_duplicate: isDuplicate,
        flags,
        review_status: reviewStatus,
      });
    }

    worksheetSummaries.push({
      name: sheet.name,
      role: 'question_bank',
      rows: sheetCount,
      detected_columns: colMap,
    });
  }

  const byCategory = {};
  for (const q of parsedQuestions) {
    const k = q.mapped_category_name === 'Unmapped' ? `Unmapped (${q.source_category_label})` : q.mapped_category_name;
    byCategory[k] = (byCategory[k] || 0) + 1;
  }

  const summary = {
    filename,
    file_hash: hash,
    total_worksheets: sheets.length,
    total_detected: parsedQuestions.length,
    total_valid: parsedQuestions.filter((q) => q.flags.length === 0 && !q.is_duplicate).length,
    total_duplicates: parsedQuestions.filter((q) => q.is_duplicate).length,
    total_flagged: parsedQuestions.filter((q) => q.review_status === 'flagged').length,
    total_unmapped: parsedQuestions.filter((q) => q.review_status === 'unmapped').length,
    by_category: byCategory,
  };

  return { summary, instructions, worksheet_summaries: worksheetSummaries, questions: parsedQuestions };
}

async function commitAnalyzedBatch(analysis, uploadedByUserId) {
  const conn = await mysqlPool.getConnection();
  try {
    await conn.beginTransaction();

    // Prevent duplicate re-import of identical file hash if already completed
    const [existingBatch] = await conn.query(
      'SELECT id, batch_uid, total_imported FROM import_batches WHERE file_hash = ? LIMIT 1',
      [analysis.summary.file_hash]
    );
    if (existingBatch.length > 0) {
      await conn.rollback();
      return {
        already_imported: true,
        batch_id: existingBatch[0].id,
        batch_uid: existingBatch[0].batch_uid,
        total_imported: 0,
        message: 'This exact Excel workbook has already been imported. Duplicate import prevented.',
      };
    }

    const batchUid = `IMP-${Date.now()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const [topicRows] = await conn.query('SELECT id, category_id, name FROM topics');

    const [batchRes] = await conn.query(
      `INSERT INTO import_batches (
        batch_uid, filename, file_hash, uploaded_by, total_worksheets, total_detected,
        total_valid, total_imported, total_duplicates, total_flagged, total_unmapped,
        instructions_json, validation_report_json, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, 'completed')`,
      [
        batchUid,
        analysis.summary.filename,
        analysis.summary.file_hash,
        uploadedByUserId,
        analysis.summary.total_worksheets,
        analysis.summary.total_detected,
        analysis.summary.total_valid,
        analysis.summary.total_duplicates,
        analysis.summary.total_flagged,
        analysis.summary.total_unmapped,
        JSON.stringify(analysis.instructions || {}),
        JSON.stringify({
          by_category: analysis.summary.by_category,
          flagged_items: analysis.questions.filter((q) => q.flags.length > 0).map((q) => ({
            worksheet: q.source_worksheet,
            row: q.source_row_number,
            question_no: q.source_question_no,
            reason: q.flags.join('; '),
          })),
        }),
      ]
    );

    const batchId = batchRes.insertId;
    let importedCount = 0;

    for (const q of analysis.questions) {
      if (q.is_duplicate) continue;

      const defaultTopic = topicRows.find((t) => t.category_id === q.mapped_category_id) || topicRows[0];
      const title = q.statement.slice(0, 120) || `Imported Question #${q.source_question_no}`;
      const isActive = q.review_status === 'flagged' ? 0 : 1;

      const [qIns] = await conn.query(
        `INSERT INTO questions (
          source_question_no, category_id, topic_id, institution_id, created_by,
          import_batch_id, source_worksheet, source_row_number, source_category_label,
          difficulty, question_format, title, statement, explanation, marks, negative_marks,
          tags, is_active, review_status, review_notes
        ) VALUES (?, ?, ?, 1, ?, ?, ?, ?, ?, ?, 'single_choice', ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          q.source_question_no,
          q.mapped_category_id,
          defaultTopic.id,
          uploadedByUserId,
          batchId,
          q.source_worksheet,
          q.source_row_number,
          q.source_category_label,
          q.difficulty,
          title,
          q.statement,
          q.explanation || '',
          q.marks,
          q.negative_marks,
          q.source_category_label,
          isActive,
          q.review_status,
          q.flags.length ? q.flags.join('; ') : null,
        ]
      );

      for (let i = 0; i < q.options.length; i += 1) {
        const opt = q.options[i];
        await conn.query(
          `INSERT INTO question_options (question_id, option_label, option_text, is_correct, sort_order)
           VALUES (?, ?, ?, ?, ?)`,
          [qIns.insertId, opt.label, opt.text, q.correct_option === opt.label ? 1 : 0, i + 1]
        );
      }
      importedCount += 1;
    }

    await conn.query('UPDATE import_batches SET total_imported = ? WHERE id = ?', [importedCount, batchId]);
    await conn.commit();

    return {
      already_imported: false,
      batch_id: batchId,
      batch_uid: batchUid,
      total_imported: importedCount,
      summary: analysis.summary,
    };
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

module.exports = {
  analyzeWorkbookBuffer,
  analyzeSheetsObject,
  commitAnalyzedBatch,
};
