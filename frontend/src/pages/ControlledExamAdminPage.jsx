import React, { useEffect, useState } from 'react';
import { ShieldCheck, Users, Upload, RefreshCw, AlertTriangle, CheckCircle2, FileDown } from 'lucide-react';
import { apiRequest, getToken } from '../services/api';

const API_BASE = import.meta.env.VITE_API_URL || 'http://127.0.0.1:5000/api/v1';

export default function ControlledExamAdminPage() {
  const [exams, setExams] = useState([]);
  const [selectedExamId, setSelectedExamId] = useState('');
  const [controlRoom, setControlRoom] = useState(null);
  const [rosterFile, setRosterFile] = useState(null);
  const [rosterResult, setRosterResult] = useState(null);
  const [search, setSearch] = useState('');
  const [stageFilter, setStageFilter] = useState('');
  const [confirmAssignAll, setConfirmAssignAll] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  async function loadExams() {
    const res = await apiRequest('/exams');
    const all = res.exams || [];
    setExams(all);
    const master = all.find((e) => e.is_master_exam) || all[0];
    if (master && !selectedExamId) {
      setSelectedExamId(String(master.id));
    }
  }

  async function loadControlRoom(examId) {
    if (!examId) return;
    try {
      const res = await apiRequest(`/controlled/control-room/${examId}`);
      setControlRoom(res);
    } catch (e) {
      setErr(e.message);
    }
  }

  useEffect(() => {
    loadExams();
  }, []);

  useEffect(() => {
    if (selectedExamId) loadControlRoom(selectedExamId);
  }, [selectedExamId]);

  async function handleRosterUpload(e) {
    e.preventDefault();
    if (!rosterFile) return;
    setErr('');
    setMsg('');
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append('file', rosterFile);
      const res = await fetch(`${API_BASE}/controlled/roster/import`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${getToken()}` },
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Roster import failed');
      setRosterResult(data);
      setMsg(`Imported ${data.imported_count} students (${data.duplicate_count} duplicates, ${data.flagged_count} flagged for review).`);
      if (selectedExamId) loadControlRoom(selectedExamId);
    } catch (e2) {
      setErr(e2.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleAssignAll() {
    if (!selectedExamId) return;
    setErr('');
    setMsg('');
    setBusy(true);
    try {
      const res = await apiRequest(`/controlled/exams/${selectedExamId}/assign-all`, {
        method: 'POST',
        body: {},
      });
      setMsg(res.message);
      setConfirmAssignAll(false);
      loadControlRoom(selectedExamId);
    } catch (e2) {
      setErr(e2.message);
    } finally {
      setBusy(false);
    }
  }

  async function createMasterExam() {
    setErr('');
    setMsg('');
    setBusy(true);
    try {
      const res = await apiRequest('/controlled/exams/master', {
        method: 'POST',
        body: { title: 'DSATM – Programming Technology Assessment 2026', total_questions: 100, duration_minutes: 60 },
      });
      setMsg(`Master Exam "${res.title}" created with ${res.total_questions} sequential questions.`);
      await loadExams();
      setSelectedExamId(String(res.id));
    } catch (e2) {
      setErr(e2.message);
    } finally {
      setBusy(false);
    }
  }

  function exportMonitoringCsv() {
    if (!controlRoom) return;
    const headers = ['Student Name', 'Student ID', 'Email', 'Department', 'Stage', 'Permissions', 'Violations', 'Marks', 'Status'];
    const lines = [headers.join(',')];
    for (const s of controlRoom.students) {
      lines.push([
        `"${s.student_name}"`,
        `"${s.registration_number || ''}"`,
        `"${s.email}"`,
        `"${s.department_name || ''}"`,
        s.exam_stage,
        s.permission_status,
        s.violation_count,
        s.obtained_marks ?? '',
        s.attempt_status || 'not_started',
      ].join(','));
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dsatm_control_room_exam_${selectedExamId}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const filteredStudents = (controlRoom?.students || []).filter((s) => {
    const matchSearch = !search ||
      s.student_name.toLowerCase().includes(search.toLowerCase()) ||
      String(s.registration_number || '').toLowerCase().includes(search.toLowerCase()) ||
      s.email.toLowerCase().includes(search.toLowerCase());
    const matchStage = !stageFilter || s.exam_stage === stageFilter;
    return matchSearch && matchStage;
  });

  return (
    <div>
      <div className="card-header">
        <div>
          <h1 style={{ margin: 0, fontSize: 24, fontWeight: 800 }}>DSATM – Live Examination Control Room</h1>
          <p style={{ margin: '4px 0 0', color: 'var(--text-secondary)', fontSize: 14 }}>
            Centralized 180-student roster import, one-click master exam assignment, and real-time session monitoring
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button className="btn btn-secondary btn-sm" onClick={createMasterExam} disabled={busy}>
            <ShieldCheck size={15} /> Create 100-Q Master Exam
          </button>
          <button className="btn btn-primary btn-sm" onClick={() => setConfirmAssignAll(true)} disabled={!selectedExamId || busy}>
            <Users size={15} /> Assign Examination to All Students
          </button>
          <button className="btn btn-secondary btn-sm" onClick={() => loadControlRoom(selectedExamId)}>
            <RefreshCw size={15} /> Refresh
          </button>
          <button className="btn btn-secondary btn-sm" onClick={exportMonitoringCsv} disabled={!controlRoom}>
            <FileDown size={15} /> Export CSV
          </button>
        </div>
      </div>

      {msg && <div className="badge badge-green" style={{ marginBottom: 14, padding: '8px 14px' }}>{msg}</div>}
      {err && <div className="badge badge-red" style={{ marginBottom: 14, padding: '8px 14px' }}>{err}</div>}

      <div className="grid-2" style={{ marginBottom: 20 }}>
        <div className="card">
          <h3 className="card-title" style={{ marginBottom: 10 }}>Select Master Examination</h3>
          <select className="select" value={selectedExamId} onChange={(e) => setSelectedExamId(e.target.value)}>
            {exams.map((ex) => (
              <option key={ex.id} value={ex.id}>
                #{ex.id} — {ex.title} ({ex.total_questions} Qs)
              </option>
            ))}
          </select>
        </div>

        <form className="card" onSubmit={handleRosterUpload}>
          <h3 className="card-title" style={{ marginBottom: 10 }}><Upload size={16} /> Import DSATM Student Roster (.xlsx / .csv)</h3>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <input type="file" accept=".xlsx,.xls,.csv" className="input" style={{ maxWidth: 300 }} onChange={(e) => setRosterFile(e.target.files?.[0] || null)} required />
            <button className="btn btn-primary btn-sm" disabled={busy || !rosterFile}>Import Roster</button>
          </div>
        </form>
      </div>

      {rosterResult && (
        <div className="card" style={{ marginBottom: 20 }}>
          <h3 className="card-title" style={{ marginBottom: 10 }}>Roster Import Reconciliation ({rosterResult.filename})</h3>
          <p style={{ fontSize: 13.5, margin: '0 0 10px' }}>
            Slots: <strong>{rosterResult.total_student_slots}</strong> &bull; Imported: <strong>{rosterResult.imported_count}</strong> &bull; Duplicates: <strong>{rosterResult.duplicate_count}</strong> &bull; Flagged: <strong>{rosterResult.flagged_count}</strong>
          </p>
          {rosterResult.flagged?.length > 0 && (
            <div style={{ fontSize: 12.5, color: 'var(--danger)' }}>
              Flagged Rows: {rosterResult.flagged.slice(0, 8).map((f) => `Row ${f.row} (${f.name || f.usn}: ${f.reason})`).join(' | ')}
            </div>
          )}
        </div>
      )}

      {confirmAssignAll && (
        <div className="card" style={{ marginBottom: 20, borderColor: '#2563eb' }}>
          <h3 className="card-title">Confirm Bulk Assignment to All Eligible Students</h3>
          <p style={{ fontSize: 13.5, color: 'var(--text-secondary)' }}>
            This will assign the selected master examination to every active student in the institution roster and notify them.
          </p>
          <div style={{ display: 'flex', gap: 10 }}>
            <button className="btn btn-primary btn-sm" onClick={handleAssignAll} disabled={busy}>Confirm &amp; Assign All</button>
            <button className="btn btn-secondary btn-sm" onClick={() => setConfirmAssignAll(false)}>Cancel</button>
          </div>
        </div>
      )}

      {controlRoom && (
        <>
          <div className="grid-kpi">
            <div className="kpi-card"><div className="kpi-label">Total Assigned</div><div className="kpi-value">{controlRoom.summary.total_assigned}</div></div>
            <div className="kpi-card"><div className="kpi-label">Verified</div><div className="kpi-value">{controlRoom.summary.verified}</div></div>
            <div className="kpi-card"><div className="kpi-label">Waiting / Precheck</div><div className="kpi-value">{controlRoom.summary.waiting + controlRoom.summary.precheck}</div></div>
            <div className="kpi-card"><div className="kpi-label">Ready</div><div className="kpi-value">{controlRoom.summary.ready}</div></div>
            <div className="kpi-card"><div className="kpi-label">Attempting</div><div className="kpi-value">{controlRoom.summary.attempting}</div></div>
            <div className="kpi-card"><div className="kpi-label">Submitted</div><div className="kpi-value">{controlRoom.summary.submitted}</div></div>
            <div className="kpi-card"><div className="kpi-label">Flagged</div><div className="kpi-value">{controlRoom.summary.flagged}</div></div>
          </div>

          <div className="card" style={{ marginBottom: 20 }}>
            <div className="card-header">
              <h3 className="card-title">Live Student Monitoring ({filteredStudents.length})</h3>
              <div style={{ display: 'flex', gap: 10 }}>
                <input className="input" placeholder="Search Name / USN / Email..." value={search} onChange={(e) => setSearch(e.target.value)} style={{ maxWidth: 240 }} />
                <select className="select" value={stageFilter} onChange={(e) => setStageFilter(e.target.value)} style={{ maxWidth: 160 }}>
                  <option value="">All Stages</option>
                  {['waiting', 'verifying', 'precheck', 'ready', 'attempting', 'submitted', 'flagged'].map((st) => (
                    <option key={st} value={st}>{st}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr><th>Student</th><th>Student ID (USN)</th><th>Stage</th><th>Permissions</th><th>Violations</th><th>Exam Status</th><th>Score</th></tr>
                </thead>
                <tbody>
                  {filteredStudents.map((s) => (
                    <tr key={s.student_id}>
                      <td><strong>{s.student_name}</strong><div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{s.email}</div></td>
                      <td><span className="badge badge-blue">{s.registration_number || '-'}</span></td>
                      <td><span className={`badge ${s.exam_stage === 'submitted' ? 'badge-green' : s.exam_stage === 'flagged' ? 'badge-red' : 'badge-purple'}`}>{s.exam_stage}</span></td>
                      <td>{s.permission_status}</td>
                      <td>
                        {s.violation_count > 0 ? (
                          <span className="badge badge-red"><AlertTriangle size={12} style={{ marginRight: 4 }} /> {s.violation_count}</span>
                        ) : (
                          <span className="badge badge-green"><CheckCircle2 size={12} style={{ marginRight: 4 }} /> 0</span>
                        )}
                      </td>
                      <td>{s.attempt_status || 'Not Started'}</td>
                      <td>{s.obtained_marks !== null && s.obtained_marks !== undefined ? `${s.obtained_marks} / ${s.total_marks}` : '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
