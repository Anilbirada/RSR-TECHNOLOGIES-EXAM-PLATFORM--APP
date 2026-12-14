import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileDown,
  RefreshCw,
  ShieldCheck,
  Upload,
  Users,
} from 'lucide-react';
import { apiRequest, getToken } from '../services/api';
import {
  ConfirmationDialog,
  DashboardStatCard,
  GradientButton,
  PageHeader,
  PremiumTable,
  SecondaryButton,
  SectionHeader,
  StatusBadge,
} from '../components/EnterpriseUI';

const API_BASE = import.meta.env.VITE_API_URL || 'http://127.0.0.1:5000/api/v1';

export default function ControlledExamAdminPage() {
  const [exams, setExams] = useState([]);
  const [selectedExamId, setSelectedExamId] = useState('');
  const [controlRoom, setControlRoom] = useState(null);
  const [rosterFile, setRosterFile] = useState(null);
  const [rosterResult, setRosterResult] = useState(null);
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
      setMsg(
        `Imported ${data.imported_count} students (${data.duplicate_count} duplicates, ${data.flagged_count} flagged for review).`
      );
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
        body: {
          title: 'DSATM – Programming Technology Assessment 2026',
          total_questions: 100,
          duration_minutes: 90,
        },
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
    const headers = [
      'Student Name',
      'Student ID',
      'Email',
      'Department',
      'Stage',
      'Permissions',
      'Violations',
      'Marks',
      'Status',
    ];
    const lines = [headers.join(',')];
    for (const s of controlRoom.students) {
      lines.push(
        [
          `"${s.student_name}"`,
          `"${s.registration_number || ''}"`,
          `"${s.email}"`,
          `"${s.department_name || ''}"`,
          s.exam_stage,
          s.permission_status,
          s.violation_count,
          s.obtained_marks ?? '',
          s.attempt_status || 'not_started',
        ].join(',')
      );
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dsatm_control_room_exam_${selectedExamId}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const filteredStudents = useMemo(() => {
    const list = controlRoom?.students || [];
    if (!stageFilter) return list;
    return list.filter((s) => s.exam_stage === stageFilter);
  }, [controlRoom, stageFilter]);

  const summary = controlRoom?.summary || {};

  const studentColumns = [
    {
      key: 'student_name',
      label: 'Student',
      render: (s) => (
        <div>
          <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{s.student_name}</div>
          <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>{s.email}</div>
        </div>
      ),
    },
    { key: 'registration_number', label: 'Student ID' },
    { key: 'department_name', label: 'Department' },
    {
      key: 'exam_stage',
      label: 'Stage',
      render: (s) => (
        <StatusBadge
          variant={
            s.exam_stage === 'submitted'
              ? 'success'
              : s.exam_stage === 'in_progress'
              ? 'info'
              : s.exam_stage === 'assigned'
              ? 'warning'
              : 'purple'
          }
          dot
        >
          {s.exam_stage}
        </StatusBadge>
      ),
    },
    {
      key: 'permission_status',
      label: 'Permissions',
      render: (s) => (
        <StatusBadge variant={s.permission_status === 'passed' ? 'success' : 'neutral'}>
          {s.permission_status || 'pending'}
        </StatusBadge>
      ),
    },
    {
      key: 'violation_count',
      label: 'Violations',
      render: (s) => (
        <StatusBadge variant={Number(s.violation_count) > 0 ? 'danger' : 'success'}>
          {s.violation_count ?? 0}
        </StatusBadge>
      ),
    },
    {
      key: 'obtained_marks',
      label: 'Marks',
      render: (s) => (s.obtained_marks != null ? <strong>{s.obtained_marks}</strong> : '—'),
    },
  ];

  return (
    <>
      <PageHeader
        eyebrow="DSATM • CENTRALIZED EXAMINATION CONTROL"
        title="180-Student Control Room"
        subtitle="Manage the official DSATM student roster, assign the unified 100-question assessment, and monitor live candidate progress."
        actions={
          <>
            <SecondaryButton size="sm" onClick={() => loadControlRoom(selectedExamId)} disabled={busy}>
              <RefreshCw size={16} /> Refresh Live View
            </SecondaryButton>
            <SecondaryButton size="sm" onClick={exportMonitoringCsv} disabled={!controlRoom}>
              <FileDown size={16} /> Export Monitoring CSV
            </SecondaryButton>
            <GradientButton size="sm" onClick={() => setConfirmAssignAll(true)} disabled={!selectedExamId || busy}>
              <Users size={16} /> Assign Exam to All Students
            </GradientButton>
          </>
        }
      />

      {msg && (
        <div className="alert alert-success" role="status">
          <CheckCircle2 size={18} />
          <span>{msg}</span>
        </div>
      )}
      {err && (
        <div className="alert alert-danger" role="alert">
          <AlertTriangle size={18} />
          <span>{err}</span>
        </div>
      )}

      <section className="grid-kpi" aria-label="Control room statistics">
        <DashboardStatCard
          label="Assigned Students"
          value={summary.total_assigned ?? 0}
          icon={Users}
          tone="blue"
          hint="Eligible DSATM roster"
        />
        <DashboardStatCard
          label="In Progress"
          value={summary.in_progress ?? 0}
          icon={ShieldCheck}
          tone="purple"
          hint="Active live sessions"
        />
        <DashboardStatCard
          label="Submitted"
          value={summary.submitted ?? 0}
          icon={CheckCircle2}
          tone="emerald"
          hint="Completed attempts"
        />
        <DashboardStatCard
          label="Proctoring Alerts"
          value={summary.with_violations ?? 0}
          icon={AlertTriangle}
          tone="rose"
          hint="Sessions with tab/focus flags"
        />
      </section>

      <div className="grid-2">
        <section className="card">
          <SectionHeader
            title="Active Examination Selection"
            subtitle="Choose an examination to monitor or provision the master assessment."
          />
          <div className="field" style={{ marginBottom: 16 }}>
            <label htmlFor="control-exam-select">Master / Target Examination</label>
            <select
              id="control-exam-select"
              className="select"
              value={selectedExamId}
              onChange={(e) => setSelectedExamId(e.target.value)}
            >
              {exams.map((ex) => (
                <option key={ex.id} value={ex.id}>
                  {ex.title} ({ex.total_questions} Qs • {ex.duration_minutes}m)
                </option>
              ))}
            </select>
          </div>
          <SecondaryButton size="sm" onClick={createMasterExam} loading={busy}>
            Create Master Assessment Snapshot
          </SecondaryButton>
        </section>

        <section className="card">
          <SectionHeader
            title="Import Official Student Roster"
            subtitle="Upload Excel (.xlsx / .xls) or CSV containing DSATM student records."
          />
          <form onSubmit={handleRosterUpload} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="field">
              <label htmlFor="roster-file-input">Student Workbook</label>
              <input
                id="roster-file-input"
                type="file"
                accept=".xlsx,.xls,.csv"
                className="input"
                onChange={(e) => setRosterFile(e.target.files?.[0] || null)}
              />
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              <GradientButton type="submit" size="sm" disabled={!rosterFile} loading={busy}>
                <Upload size={16} /> Import Student Roster
              </GradientButton>
              {rosterResult && (
                <span style={{ fontSize: 13.5, color: 'var(--text-secondary)' }}>
                  Imported: <strong>{rosterResult.imported_count}</strong> • Duplicates:{' '}
                  <strong>{rosterResult.duplicate_count}</strong>
                </span>
              )}
            </div>
          </form>
        </section>
      </div>

      <section className="card">
        <SectionHeader
          title="Live Candidate Monitoring"
          subtitle="Real-time check-in, environment permission, proctoring, and submission status."
          actions={
            <select
              className="select"
              style={{ width: 210 }}
              value={stageFilter}
              onChange={(e) => setStageFilter(e.target.value)}
              aria-label="Filter by stage"
            >
              <option value="">All Candidate Stages</option>
              <option value="assigned">Assigned</option>
              <option value="checked_in">Checked In</option>
              <option value="in_progress">In Progress</option>
              <option value="submitted">Submitted</option>
            </select>
          }
        />
        <PremiumTable
          columns={studentColumns}
          data={filteredStudents}
          pageSize={15}
          searchPlaceholder="Search by name, USN / student ID, email, or department..."
          emptyTitle="No candidates in this view"
          emptyDescription="Import the student roster or click Assign Exam to All Students to populate the control room."
        />
      </section>

      <ConfirmationDialog
        open={confirmAssignAll}
        title="Assign Examination to All Students"
        message="This will assign the selected examination to every active student in the DSATM institutional roster. All candidates will receive the exact same question sequence and rules."
        confirmLabel="Confirm Bulk Assignment"
        loading={busy}
        onConfirm={handleAssignAll}
        onCancel={() => setConfirmAssignAll(false)}
      />
    </>
  );
}
