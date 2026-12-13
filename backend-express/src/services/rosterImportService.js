const XLSX = require('xlsx');
const bcrypt = require('bcryptjs');
const { mysqlPool } = require('../config/db');

const PLACEHOLDER_RE = /^(na|n\/a|\.|none|null|lateral\s*entry.*|diplom[ao].*)$/i;
const USN_LIKE_RE = /^[0-9A-Z]{6,15}$/i;

function isPlaceholder(val) {
  const s = String(val || '').trim();
  return !s || PLACEHOLDER_RE.test(s);
}

function parseTeamWorkbookRows(rows) {
  const extracted = [];
  const flagged = [];
  if (!rows.length) return { extracted, flagged };

  const headers = rows[0].map((h) => String(h || '').trim().toLowerCase());
  const isTeamFormat = headers.some((h) => h.includes('student 1'));

  for (let i = 1; i < rows.length; i += 1) {
    const r = rows[i];
    if (!r || r.every((c) => String(c || '').trim() === '')) continue;
    const rowNum = i + 1;

    if (isTeamFormat) {
      const batchName = String(r[3] || `Batch-${r[0] || rowNum}`).trim();
      const slots = [
        { slot: 1, name: String(r[4] || '').trim(), usn: String(r[5] || '').trim() },
        { slot: 2, name: String(r[6] || '').trim(), usn: String(r[7] || '').trim() },
        { slot: 3, name: String(r[8] || '').trim(), usn: String(r[9] || '').trim() },
      ];

      for (const s of slots) {
        if (isPlaceholder(s.name) && isPlaceholder(s.usn)) {
          flagged.push({ row: rowNum, slot: s.slot, name: s.name, usn: s.usn, reason: 'Empty or placeholder student slot' });
          continue;
        }
        if (isPlaceholder(s.usn) || !USN_LIKE_RE.test(s.usn.replace(/\s+/g, ''))) {
          flagged.push({ row: rowNum, slot: s.slot, name: s.name, usn: s.usn, reason: `Missing or non-standard USN ("${s.usn}")` });
          continue;
        }
        if (isPlaceholder(s.name) || USN_LIKE_RE.test(s.name)) {
          flagged.push({ row: rowNum, slot: s.slot, name: s.name, usn: s.usn, reason: `Invalid or shifted student name ("${s.name}")` });
          continue;
        }

        const cleanUsn = s.usn.replace(/\s+/g, '').toUpperCase();
        extracted.push({
          row: rowNum,
          slot: s.slot,
          full_name: s.name,
          registration_number: cleanUsn,
          email: `${cleanUsn.toLowerCase()}@dsatm.edu.in`,
          team_name: batchName,
          course: 'B.E. Information Science & Engineering',
          academic_year: '2026-2027',
        });
      }
    } else {
      // Standard 1-student-per-row format
      const idxName = headers.findIndex((h) => h.includes('name'));
      const idxUsn = headers.findIndex((h) => h.includes('usn') || h.includes('id') || h.includes('reg'));
      const idxEmail = headers.findIndex((h) => h.includes('email'));
      const name = String(r[idxName >= 0 ? idxName : 0] || '').trim();
      const usn = String(r[idxUsn >= 0 ? idxUsn : 1] || '').trim().toUpperCase();
      const email = String(r[idxEmail >= 0 ? idxEmail : 2] || `${usn.toLowerCase()}@dsatm.edu.in`).trim().toLowerCase();

      if (!name || !usn) {
        flagged.push({ row: rowNum, slot: 1, name, usn, reason: 'Missing name or Student ID' });
        continue;
      }
      extracted.push({
        row: rowNum,
        slot: 1,
        full_name: name,
        registration_number: usn,
        email,
        course: 'B.E. Information Science & Engineering',
        academic_year: '2026-2027',
      });
    }
  }

  return { extracted, flagged };
}

async function importRosterFromSheets(sheets, filename, uploadedByUserId, institutionId = 1, departmentId = 1) {
  const firstSheet = sheets[0];
  const { extracted, flagged } = parseTeamWorkbookRows(firstSheet?.rows || []);

  const [existingUsers] = await mysqlPool.query('SELECT email, registration_number FROM users');
  const existingEmails = new Set(existingUsers.map((u) => String(u.email || '').toLowerCase()));
  const existingUsns = new Set(existingUsers.map((u) => String(u.registration_number || '').toUpperCase()).filter(Boolean));

  const seenUsn = new Set();
  const duplicates = [];
  const toInsert = [];

  for (const stu of extracted) {
    if (seenUsn.has(stu.registration_number) || existingUsns.has(stu.registration_number) || existingEmails.has(stu.email)) {
      duplicates.push({ row: stu.row, slot: stu.slot, name: stu.full_name, usn: stu.registration_number, reason: 'Duplicate Student ID / Email' });
      continue;
    }
    seenUsn.add(stu.registration_number);
    toInsert.push(stu);
  }

  const defaultHash = await bcrypt.hash('DSATM@2026', 10);
  const conn = await mysqlPool.getConnection();
  try {
    await conn.beginTransaction();
    for (const stu of toInsert) {
      await conn.query(
        `INSERT INTO users (role_id, institution_id, department_id, batch_id, full_name, email, password_hash, registration_number, bio, is_active)
         VALUES (4, ?, ?, 1, ?, ?, ?, ?, ?, 1)`,
        [
          institutionId,
          departmentId,
          stu.full_name,
          stu.email,
          defaultHash,
          stu.registration_number,
          `Course: ${stu.course} | Year: ${stu.academic_year}${stu.team_name ? ` | Team: ${stu.team_name}` : ''}`,
        ]
      );
    }

    const [repIns] = await conn.query(
      `INSERT INTO student_roster_imports (filename, uploaded_by, total_rows, total_student_slots, imported_count, duplicate_count, flagged_count, report_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        filename,
        uploadedByUserId,
        (firstSheet?.rows?.length || 1) - 1,
        extracted.length + flagged.length,
        toInsert.length,
        duplicates.length,
        flagged.length,
        JSON.stringify({ duplicates, flagged }),
      ]
    );

    await conn.commit();
    return {
      import_id: repIns.insertId,
      filename,
      total_student_slots: extracted.length + flagged.length,
      imported_count: toInsert.length,
      duplicate_count: duplicates.length,
      flagged_count: flagged.length,
      duplicates,
      flagged,
    };
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

async function importRosterFromBuffer(buffer, filename, uploadedByUserId, institutionId = 1, departmentId = 1) {
  const wb = XLSX.read(buffer, { type: 'buffer', cellText: true, cellDates: false });
  const sheets = wb.SheetNames.map((name) => ({
    name,
    rows: XLSX.utils.sheet_to_json(wb.Sheets[name], { header: 1, defval: '', raw: false }),
  }));
  return importRosterFromSheets(sheets, filename, uploadedByUserId, institutionId, departmentId);
}

module.exports = {
  importRosterFromSheets,
  importRosterFromBuffer,
};
