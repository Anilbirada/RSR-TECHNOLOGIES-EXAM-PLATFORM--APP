import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Award,
  CheckCircle2,
  Clock,
  Cpu,
  FileDown,
  Filter,
  Printer,
  RefreshCw,
  TrendingUp,
  Trophy,
  UserCheck,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { apiRequest, downloadWithAuth } from '../services/api';
import { BarChart, DonutChart } from '../components/Charts';
import {
  DashboardStatCard,
  GradientButton,
  LoadingState,
  PageHeader,
  PremiumTable,
  SecondaryButton,
  SectionHeader,
  StatusBadge,
} from '../components/EnterpriseUI';

function ResultBadge({ status }) {
  if (status === 'PASS') {
    return (
      <StatusBadge variant="success">
        <CheckCircle2 size={13} /> PASS
      </StatusBadge>
    );
  }
  if (status === 'FAIL') {
    return (
      <StatusBadge variant="danger">
        <XCircle size={13} /> FAIL
      </StatusBadge>
    );
  }
  if (status === 'IN_PROGRESS') {
    return <StatusBadge variant="info">IN PROGRESS</StatusBadge>;
  }
  if (status === 'PENDING_EVALUATION') {
    return <StatusBadge variant="warning">PENDING</StatusBadge>;
  }
  return <StatusBadge variant="neutral">NOT ATTEMPTED</StatusBadge>;
}

export default function AnalyticsReportsPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState('');

  // Filters
  const [examId, setExamId] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [batchId, setBatchId] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [reportType, setReportType] = useState('complete_exam');
  const [activeTab, setActiveTab] = useState('tracker'); // tracker | leaderboard | departments | technologies

  // Individual Student Report Modal
  const [studentModal, setStudentModal] = useState(null);
  const [studentLoading, setStudentLoading] = useState(false);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const qs = new URLSearchParams();
      if (examId) qs.set('examination_id', examId);
      if (departmentId) qs.set('department_id', departmentId);
      if (batchId) qs.set('batch_id', batchId);
      if (dateFrom) qs.set('date_from', dateFrom);
      if (dateTo) qs.set('date_to', dateTo);
      const res = await apiRequest(`/analytics/institutional?${qs.toString()}`);
      setData(res);
      if (!examId && res.examination?.id) {
        setExamId(String(res.examination.id));
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [examId, departmentId, batchId, dateFrom, dateTo]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  async function handleSyncPg() {
    setSyncing(true);
    try {
      await apiRequest('/analytics/sync', { method: 'POST' });
      await loadAnalytics();
    } catch (err) {
      setError(err.message);
    } finally {
      setSyncing(false);
    }
  }

  function buildExportQuery(format, overrideType, overrideStudentId) {
    const qs = new URLSearchParams();
    qs.set('format', format);
    qs.set('type', overrideType || reportType);
    if (examId) qs.set('examination_id', examId);
    if (departmentId) qs.set('department_id', departmentId);
    if (batchId) qs.set('batch_id', batchId);
    if (dateFrom) qs.set('date_from', dateFrom);
    if (dateTo) qs.set('date_to', dateTo);
    if (overrideStudentId) qs.set('student_id', String(overrideStudentId));
    return qs.toString();
  }

  async function openPdfReport(overrideType, overrideStudentId) {
    const html = await apiRequest(`/reports/export?${buildExportQuery('html', overrideType, overrideStudentId)}`, {
      responseType: 'text',
    });
    const win = window.open('', '_blank');
    if (win) {
      win.document.write(html);
      win.document.close();
    }
  }

  async function openStudentReport(studentId) {
    setStudentLoading(true);
    try {
      const qs = examId ? `?examination_id=${examId}` : '';
      const res = await apiRequest(`/analytics/student-report/${studentId}${qs}`);
      setStudentModal(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setStudentLoading(false);
    }
  }

  const filteredTracker = useMemo(() => {
    const rows = data?.tracker || [];
    if (statusFilter === 'ALL') return rows;
    if (statusFilter === 'ATTEMPTED') return rows.filter((r) => r.result_status !== 'NOT_ATTEMPTED');
    if (statusFilter === 'SUBMITTED') {
      return rows.filter((r) => r.exam_status === 'SUBMITTED' || r.exam_status === 'AUTO_SUBMITTED');
    }
    return rows.filter((r) => r.result_status === statusFilter);
  }, [data, statusFilter]);

  const filteredLeaderboard = useMemo(() => {
    const rows = data?.leaderboard || [];
    if (statusFilter === 'PASS' || statusFilter === 'FAIL') {
      return rows.filter((r) => r.result_status === statusFilter);
    }
    return rows;
  }, [data, statusFilter]);

  if (loading && !data) {
    return <LoadingState rows={6} label="Loading DSATM Institutional Analytics..." />;
  }

  const summary = data?.summary || {};
  const meta = data?.filters || { exams: [], departments: [], batches: [] };
  const syncStatus = data?.sync_status || {};

  const trackerColumns = [
    { key: 'serial_no', label: 'S.No' },
    {
      key: 'student_name',
      label: 'Student Name',
      render: (r) => (
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          style={{ padding: 0, color: 'var(--primary)', fontWeight: 700, textAlign: 'left' }}
          onClick={() => openStudentReport(r.student_id)}
        >
          {r.student_name}
        </button>
      ),
    },
    { key: 'student_code', label: 'Student ID' },
    { key: 'email', label: 'Email' },
    { key: 'department_name', label: 'Department' },
    { key: 'batch_name', label: 'Batch' },
    {
      key: 'exam_status',
      label: 'Attempt Status',
      render: (r) => <StatusBadge variant="neutral">{r.exam_status}</StatusBadge>,
    },
    {
      key: 'result_status',
      label: 'Result Status',
      render: (r) => <ResultBadge status={r.result_status} />,
    },
    {
      key: 'obtained_marks',
      label: 'Marks',
      render: (r) => (r.obtained_marks !== null ? `${r.obtained_marks} / ${r.max_marks}` : '—'),
    },
    {
      key: 'percentage',
      label: 'Percentage',
      render: (r) => (r.percentage !== null ? <strong>{r.percentage}%</strong> : '—'),
    },
    {
      key: 'submitted_at',
      label: 'Submission Time',
      render: (r) => (r.submitted_at ? new Date(r.submitted_at).toLocaleString() : '—'),
    },
  ];

  const leaderboardColumns = [
    { key: 'rank', label: 'Rank', render: (r) => <strong>#{r.rank}</strong> },
    {
      key: 'student_name',
      label: 'Student Name',
      render: (r) => (
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          style={{ padding: 0, color: 'var(--primary)', fontWeight: 700, textAlign: 'left' }}
          onClick={() => openStudentReport(r.student_id)}
        >
          {r.student_name}
        </button>
      ),
    },
    { key: 'student_code', label: 'Student ID' },
    { key: 'department_name', label: 'Department' },
    { key: 'batch_name', label: 'Batch' },
    { key: 'exam_status', label: 'Exam Status', render: (r) => <StatusBadge variant="info">{r.exam_status}</StatusBadge> },
    { key: 'result_status', label: 'PASS / FAIL', render: (r) => <ResultBadge status={r.result_status} /> },
    { key: 'obtained_marks', label: 'Obtained', render: (r) => <strong>{r.obtained_marks}</strong> },
    { key: 'max_marks', label: 'Max' },
    { key: 'percentage', label: 'Score %', render: (r) => <strong>{r.percentage}%</strong> },
    { key: 'correct_count', label: 'Correct' },
    { key: 'incorrect_count', label: 'Incorrect' },
    { key: 'unanswered_count', label: 'Unanswered' },
    { key: 'accuracy_percentage', label: 'Accuracy', render: (r) => `${r.accuracy_percentage}%` },
    {
      key: 'time_consumed_seconds',
      label: 'Time Taken',
      render: (r) => `${Math.ceil((r.time_consumed_seconds || 0) / 60)}m`,
    },
    {
      key: 'submitted_at',
      label: 'Submission Date',
      render: (r) => (r.submitted_at ? new Date(r.submitted_at).toLocaleString() : '—'),
    },
  ];

  return (
    <>
      <PageHeader
        eyebrow="DSATM • INSTITUTIONAL ANALYTICS & REPORTING"
        title="Analytics & Institutional Reports"
        subtitle="Complete pass/fail analytics, 180-student examination tracker, department & batch metrics, 10-technology breakdown, and official PDF/Excel exports."
        actions={
          <>
            <SecondaryButton size="sm" onClick={handleSyncPg} loading={syncing}>
              <RefreshCw size={15} /> Sync PostgreSQL ({syncStatus.pending_outbox || 0} pending)
            </SecondaryButton>
            <SecondaryButton
              size="sm"
              onClick={() =>
                downloadWithAuth(
                  `/reports/export?${buildExportQuery('csv')}`,
                  `rsr_${reportType}_report.csv`
                )
              }
            >
              <FileDown size={15} /> Export Excel / CSV
            </SecondaryButton>
            <GradientButton size="sm" onClick={() => openPdfReport()}>
              <Printer size={15} /> DOWNLOAD COMPLETE EXAMINATION REPORT (PDF)
            </GradientButton>
          </>
        }
      />

      {error && <div className="alert alert-danger">{error}</div>}

      {/* Filter & Report Selection Bar */}
      <section className="card">
        <SectionHeader
          title="Examination & Report Filters"
          subtitle={`Last refreshed: ${
            syncStatus.last_refreshed_at ? new Date(syncStatus.last_refreshed_at).toLocaleString() : 'Just now'
          } • PostgreSQL synced attempts: ${syncStatus.pg_synced_results ?? 0}`}
          actions={<Filter size={18} color="var(--primary)" />}
        />
        <div className="form-grid">
          <div className="field">
            <label>Examination</label>
            <select className="select" value={examId} onChange={(e) => setExamId(e.target.value)}>
              {meta.exams.map((ex) => (
                <option key={ex.id} value={ex.id}>
                  {ex.title} ({ex.total_questions} Qs)
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label>Department</label>
            <select className="select" value={departmentId} onChange={(e) => setDepartmentId(e.target.value)}>
              <option value="">All Departments</option>
              {meta.departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label>Batch</label>
            <select className="select" value={batchId} onChange={(e) => setBatchId(e.target.value)}>
              <option value="">All Batches</option>
              {meta.batches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label>PDF / CSV Report Type</label>
            <select className="select" value={reportType} onChange={(e) => setReportType(e.target.value)}>
              <option value="complete_exam">Complete Examination Report</option>
              <option value="institution">Complete Institution Report</option>
              <option value="pass">Pass Students Report</option>
              <option value="fail">Fail Students Report</option>
              <option value="not_attempted">Not Attempted Students Report</option>
              <option value="leaderboard">Complete Leaderboard</option>
              <option value="department">Department-Wise Report</option>
              <option value="batch">Batch-Wise Report</option>
              <option value="technology">Technology-Wise Report</option>
            </select>
          </div>
          <div className="field">
            <label>Submitted From</label>
            <input type="date" className="input" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
          </div>
          <div className="field">
            <label>Submitted To</label>
            <input type="date" className="input" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
          </div>
        </div>
      </section>

      {/* Examination Performance Summary Cards (Clickable to filter tracker) */}
      <section aria-label="Examination performance summary">
        <SectionHeader
          title="Examination Performance Summary"
          subtitle="Click any status card below to filter the student tracker. Reconciled directly from authoritative MySQL records."
        />
        <div className="grid-kpi">
          <div style={{ cursor: 'pointer' }} onClick={() => { setStatusFilter('ALL'); setActiveTab('tracker'); }}>
            <DashboardStatCard
              label="Total Assigned Students"
              value={summary.total_assigned ?? 0}
              icon={Users}
              tone="blue"
              hint="Eligible DSATM roster"
            />
          </div>
          <div style={{ cursor: 'pointer' }} onClick={() => { setStatusFilter('ATTEMPTED'); setActiveTab('tracker'); }}>
            <DashboardStatCard
              label="Total Attempted"
              value={summary.total_attempted ?? 0}
              icon={UserCheck}
              tone="purple"
              hint={`Submitted: ${summary.submitted_manual ?? 0} • Auto: ${summary.auto_submitted ?? 0}`}
            />
          </div>
          <div style={{ cursor: 'pointer' }} onClick={() => { setStatusFilter('PASS'); setActiveTab('tracker'); }}>
            <DashboardStatCard
              label="Students Passed"
              value={summary.passed ?? 0}
              icon={CheckCircle2}
              tone="emerald"
              hint={`Pass Rate: ${summary.pass_percentage ?? 0}% of evaluated`}
            />
          </div>
          <div style={{ cursor: 'pointer' }} onClick={() => { setStatusFilter('FAIL'); setActiveTab('tracker'); }}>
            <DashboardStatCard
              label="Students Failed"
              value={summary.failed ?? 0}
              icon={XCircle}
              tone="rose"
              hint={`Fail Rate: ${summary.fail_percentage ?? 0}% of evaluated`}
            />
          </div>
          <div style={{ cursor: 'pointer' }} onClick={() => { setStatusFilter('NOT_ATTEMPTED'); setActiveTab('tracker'); }}>
            <DashboardStatCard
              label="Not Attempted"
              value={summary.not_attempted ?? 0}
              icon={AlertTriangle}
              tone="amber"
              hint="Not yet started"
            />
          </div>
          <div style={{ cursor: 'pointer' }} onClick={() => { setStatusFilter('IN_PROGRESS'); setActiveTab('tracker'); }}>
            <DashboardStatCard
              label="Currently In Progress"
              value={summary.in_progress ?? 0}
              icon={Clock}
              tone="cyan"
              hint="Active live sessions"
            />
          </div>
          <DashboardStatCard
            label="Average Score"
            value={`${summary.avg_score ?? 0}`}
            icon={TrendingUp}
            tone="brand"
            hint={`Avg Percentage: ${summary.avg_percentage ?? 0}%`}
          />
          <DashboardStatCard
            label="Highest / Lowest Score"
            value={`${summary.highest_score ?? 0} / ${summary.lowest_score ?? 0}`}
            icon={Award}
            tone="purple"
            hint={`Passing Marks: ${data?.examination?.passing_marks ?? 0}`}
          />
        </div>
      </section>

      {/* Visual Pass/Fail & Technology Charts */}
      <div className="grid-2">
        <section className="card">
          <SectionHeader title="Evaluated Pass / Fail Ratio" subtitle={`Evaluated Submissions: ${summary.total_evaluated ?? 0}`} />
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 18 }}>
            <DonutChart
              percentage={summary.pass_percentage ?? 0}
              label="Pass Percentage"
              sublabel={`${summary.passed ?? 0} Passed • ${summary.failed ?? 0} Failed`}
              color="#16A34A"
            />
            <div style={{ display: 'grid', gap: 8, fontSize: 14 }}>
              <div><strong>Assigned:</strong> {summary.total_assigned ?? 0}</div>
              <div><strong>Evaluated (Pass + Fail):</strong> {summary.total_evaluated ?? 0}</div>
              <div><strong>In Progress:</strong> {summary.in_progress ?? 0}</div>
              <div><strong>Not Attempted:</strong> {summary.not_attempted ?? 0}</div>
            </div>
          </div>
        </section>

        <section className="card">
          <SectionHeader title="10-Technology Accuracy Overview" subtitle="Average candidate accuracy per mandatory category" />
          <BarChart
            items={data?.technologies || []}
            labelKey="technology"
            valueKey="avg_accuracy"
            unit="%"
          />
        </section>
      </div>

      {/* Navigation Tabs for Detailed BI Views */}
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        <button
          type="button"
          className={`btn btn-sm ${activeTab === 'tracker' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setActiveTab('tracker')}
        >
          <Users size={15} /> Complete Student Tracker ({data?.tracker?.length ?? 0})
        </button>
        <button
          type="button"
          className={`btn btn-sm ${activeTab === 'leaderboard' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setActiveTab('leaderboard')}
        >
          <Trophy size={15} /> Evaluated Leaderboard ({data?.leaderboard?.length ?? 0})
        </button>
        <button
          type="button"
          className={`btn btn-sm ${activeTab === 'departments' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setActiveTab('departments')}
        >
          <Activity size={15} /> Department &amp; Batch Analytics
        </button>
        <button
          type="button"
          className={`btn btn-sm ${activeTab === 'technologies' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setActiveTab('technologies')}
        >
          <Cpu size={15} /> Technology-Wise Analytics (10)
        </button>
      </div>

      {/* Tab 1: Complete 180-Student Tracker */}
      {activeTab === 'tracker' && (
        <section className="card">
          <SectionHeader
            title="DSATM – Complete Student Examination Tracker"
            subtitle={`Reconciliation: Assigned (${summary.total_assigned ?? 0}) = Passed (${summary.passed ?? 0}) + Failed (${summary.failed ?? 0}) + Not Attempted (${summary.not_attempted ?? 0}) + In Progress (${summary.in_progress ?? 0}) + Pending (${summary.pending_evaluation ?? 0})`}
            actions={
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {['ALL', 'PASS', 'FAIL', 'IN_PROGRESS', 'NOT_ATTEMPTED'].map((st) => (
                  <button
                    key={st}
                    type="button"
                    className={`btn btn-sm ${statusFilter === st ? 'btn-primary' : 'btn-secondary'}`}
                    onClick={() => setStatusFilter(st)}
                  >
                    {st.replace('_', ' ')}
                  </button>
                ))}
              </div>
            }
          />
          <PremiumTable
            columns={trackerColumns}
            data={filteredTracker}
            pageSize={20}
            rowKey={(r) => r.student_id}
            searchPlaceholder="Search by student name, USN, email, department, or batch..."
            emptyTitle="No students match this status filter"
          />
        </section>
      )}

      {/* Tab 2: Advanced Student Leaderboard */}
      {activeTab === 'leaderboard' && (
        <section className="card">
          <SectionHeader
            title="Advanced Student Leaderboard (Evaluated Attempts)"
            subtitle="Ranked by Obtained Marks, Accuracy, and Time Taken. Click a student's name for their full 10-technology report."
          />
          <PremiumTable
            columns={leaderboardColumns}
            data={filteredLeaderboard}
            pageSize={20}
            rowKey={(r) => r.student_id}
            searchPlaceholder="Search evaluated candidates..."
            emptyTitle="No evaluated attempts yet"
          />
        </section>
      )}

      {/* Tab 3: Department & Batch Analytics */}
      {activeTab === 'departments' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div className="grid-2">
            <section className="card">
              <SectionHeader title="Department Pass Rate (%)" />
              <BarChart items={data?.departments || []} labelKey="department_name" valueKey="pass_percentage" unit="%" />
            </section>
            <section className="card">
              <SectionHeader title="Batch Average Score" />
              <BarChart items={data?.batches || []} labelKey="batch_name" valueKey="avg_score" unit="" />
            </section>
          </div>

          <section className="card">
            <SectionHeader title="Department-Wise Breakdown" />
            <PremiumTable
              columns={[
                { key: 'department_name', label: 'Department', render: (d) => <strong>{d.department_name}</strong> },
                { key: 'total_assigned', label: 'Assigned' },
                { key: 'attempted', label: 'Attempted' },
                { key: 'passed', label: 'Passed', render: (d) => <StatusBadge variant="success">{d.passed}</StatusBadge> },
                { key: 'failed', label: 'Failed', render: (d) => <StatusBadge variant="danger">{d.failed}</StatusBadge> },
                { key: 'not_attempted', label: 'Not Attempted' },
                { key: 'in_progress', label: 'In Progress' },
                { key: 'pass_percentage', label: 'Pass %', render: (d) => <strong>{d.pass_percentage}%</strong> },
                { key: 'fail_percentage', label: 'Fail %', render: (d) => `${d.fail_percentage}%` },
                { key: 'avg_marks', label: 'Avg Marks' },
                { key: 'highest_marks', label: 'High / Low', render: (d) => `${d.highest_marks} / ${d.lowest_marks}` },
              ]}
              data={data?.departments || []}
              pageSize={10}
              rowKey={(d) => d.department_name}
              searchable={false}
            />
          </section>

          <section className="card">
            <SectionHeader title="Batch-Wise Breakdown" />
            <PremiumTable
              columns={[
                { key: 'batch_name', label: 'Batch', render: (b) => <strong>{b.batch_name}</strong> },
                { key: 'assigned_students', label: 'Assigned' },
                { key: 'completed', label: 'Completed' },
                { key: 'passed', label: 'Passed', render: (b) => <StatusBadge variant="success">{b.passed}</StatusBadge> },
                { key: 'failed', label: 'Failed', render: (b) => <StatusBadge variant="danger">{b.failed}</StatusBadge> },
                { key: 'not_attempted', label: 'Not Attempted' },
                { key: 'pass_percentage', label: 'Pass %', render: (b) => <strong>{b.pass_percentage}%</strong> },
                { key: 'avg_score', label: 'Avg Score' },
                { key: 'highest_score', label: 'High / Low', render: (b) => `${b.highest_score} / ${b.lowest_score}` },
              ]}
              data={data?.batches || []}
              pageSize={10}
              rowKey={(b) => b.batch_name}
              searchPlaceholder="Search batches..."
            />
          </section>
        </div>
      )}

      {/* Tab 4: Technology-Wise Analytics */}
      {activeTab === 'technologies' && (
        <section className="card">
          <SectionHeader
            title="Technology-Wise Performance (10 Mandatory Categories)"
            subtitle="10 questions per technology across the unified 100-question assessment."
          />
          <PremiumTable
            columns={[
              { key: 'technology', label: 'Technology', render: (t) => <StatusBadge variant="info">{t.technology}</StatusBadge> },
              { key: 'total_questions', label: 'Questions' },
              { key: 'avg_correct', label: 'Avg Correct' },
              { key: 'avg_incorrect', label: 'Avg Incorrect' },
              {
                key: 'avg_accuracy',
                label: 'Avg Accuracy',
                render: (t) => (
                  <StatusBadge variant={t.avg_accuracy >= 60 ? 'success' : 'warning'}>{t.avg_accuracy}%</StatusBadge>
                ),
              },
              {
                key: 'strongest_students',
                label: 'Strongest Students',
                sortable: false,
                render: (t) =>
                  (t.strongest_students || []).length > 0
                    ? t.strongest_students.map((s) => `${s.student_name} (${s.correct}/${s.total})`).join(', ')
                    : '—',
              },
              {
                key: 'weakest_topics',
                label: 'Weakest Topics',
                sortable: false,
                render: (t) =>
                  (t.weakest_topics || []).length > 0
                    ? t.weakest_topics.map((w) => `${w.topic_name} (${w.accuracy}%)`).join(', ')
                    : '—',
              },
            ]}
            data={data?.technologies || []}
            pageSize={10}
            rowKey={(t) => t.technology}
            searchable={false}
          />
        </section>
      )}

      {/* Individual Student Performance Report Modal */}
      {(studentModal || studentLoading) && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card" style={{ maxWidth: 820, maxHeight: '90vh', overflowY: 'auto' }}>
            {studentLoading ? (
              <LoadingState rows={5} label="Loading student report..." />
            ) : (
              <>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                  <div>
                    <h2 className="heading-section">{studentModal.student.student_name}</h2>
                    <div style={{ fontSize: 13.5, color: 'var(--text-secondary)' }}>
                      {studentModal.student.student_code} • {studentModal.student.email} •{' '}
                      {studentModal.student.department_name} ({studentModal.student.batch_name})
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <GradientButton
                      size="sm"
                      onClick={() => openPdfReport('individual', studentModal.student.student_id)}
                    >
                      <Printer size={15} /> DOWNLOAD INDIVIDUAL STUDENT PDF REPORT
                    </GradientButton>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => setStudentModal(null)}
                      aria-label="Close modal"
                    >
                      <X size={18} />
                    </button>
                  </div>
                </div>

                <div className="grid-kpi" style={{ marginBottom: 18 }}>
                  <DashboardStatCard
                    label="Result Status"
                    value={studentModal.student.result_status}
                    tone={studentModal.student.result_status === 'PASS' ? 'emerald' : 'rose'}
                  />
                  <DashboardStatCard
                    label="Obtained Marks"
                    value={`${studentModal.student.obtained_marks ?? 0} / ${studentModal.student.max_marks}`}
                    tone="blue"
                  />
                  <DashboardStatCard
                    label="Percentage"
                    value={`${studentModal.student.percentage ?? 0}%`}
                    tone="purple"
                  />
                  <DashboardStatCard
                    label="Accuracy"
                    value={`${studentModal.student.accuracy_percentage ?? 0}%`}
                    tone="amber"
                  />
                </div>

                <h4 className="heading-card" style={{ marginBottom: 10 }}>
                  10-Technology Performance Breakdown
                </h4>
                <PremiumTable
                  columns={[
                    { key: 'technology', label: 'Technology', render: (t) => <StatusBadge variant="info">{t.technology}</StatusBadge> },
                    { key: 'total_questions', label: 'Total' },
                    { key: 'correct_count', label: 'Correct' },
                    { key: 'incorrect_count', label: 'Incorrect' },
                    { key: 'accuracy_percentage', label: 'Accuracy %', render: (t) => `${t.accuracy_percentage}%` },
                  ]}
                  data={studentModal.technologies || []}
                  pageSize={10}
                  rowKey={(t) => t.technology}
                  searchable={false}
                />
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
