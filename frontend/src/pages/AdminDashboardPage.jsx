import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  BookOpen,
  Building2,
  ClipboardCheck,
  FileDown,
  GraduationCap,
  PlusCircle,
  RefreshCw,
  TrendingUp,
  Users,
} from 'lucide-react';
import { apiRequest, downloadWithAuth } from '../services/api';
import { BarChart, DonutChart } from '../components/Charts';
import {
  DashboardStatCard,
  LoadingState,
  PageHeader,
  PremiumTable,
  SectionHeader,
  SecondaryButton,
  StatusBadge,
} from '../components/EnterpriseUI';

export default function AdminDashboardPage() {
  const [data, setData] = useState(null);
  const [syncMsg, setSyncMsg] = useState('');
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState('');

  async function loadOverview() {
    try {
      const res = await apiRequest('/analytics/overview');
      setData(res);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    loadOverview();
  }, []);

  async function handleSync() {
    setSyncing(true);
    try {
      const res = await apiRequest('/analytics/sync', { method: 'POST' });
      setSyncMsg(`PostgreSQL Sync: ${res.synced} pending records reconciled.`);
      await loadOverview();
    } catch (err) {
      setError(err.message);
    } finally {
      setSyncing(false);
    }
  }

  if (error) {
    return (
      <div className="alert alert-danger" role="alert">
        {error}
      </div>
    );
  }
  if (!data) return <LoadingState rows={5} label="Loading enterprise dashboard..." />;

  const { kpis, language_performance = [], weak_topics = [], recent_activity = [] } = data;

  const weakTopicColumns = [
    {
      key: 'category_name',
      label: 'Technology',
      render: (t) => <StatusBadge variant="info">{t.category_name}</StatusBadge>,
    },
    { key: 'topic_name', label: 'Topic' },
    { key: 'total_responses', label: 'Responses' },
    {
      key: 'accuracy_percentage',
      label: 'Accuracy',
      render: (t) => (
        <StatusBadge variant={Number(t.accuracy_percentage) < 60 ? 'danger' : 'success'}>
          {t.accuracy_percentage}%
        </StatusBadge>
      ),
    },
  ];

  const activityColumns = [
    {
      key: 'action',
      label: 'Action',
      render: (a) => <StatusBadge variant="purple">{a.action}</StatusBadge>,
    },
    { key: 'entity_type', label: 'Entity' },
    {
      key: 'actor_name',
      label: 'Actor',
      render: (a) => a.actor_name || 'System',
    },
    {
      key: 'created_at',
      label: 'Timestamp',
      render: (a) => new Date(a.created_at).toLocaleString(),
    },
  ];

  return (
    <>
      <PageHeader
        eyebrow="RSR TECHNOLOGIES • ENTERPRISE COMMAND"
        title="Enterprise Assessment Overview"
        subtitle="Real-time MySQL transactional metrics synchronized with PostgreSQL institutional analytics."
        actions={
          <>
            <Link to="/questions" className="btn btn-secondary btn-sm">
              <PlusCircle size={16} /> Add Question
            </Link>
            <Link to="/exams" className="btn btn-primary btn-sm">
              <PlusCircle size={16} /> Create Exam
            </Link>
            <SecondaryButton size="sm" onClick={handleSync} loading={syncing}>
              <RefreshCw size={16} /> Sync PostgreSQL
            </SecondaryButton>
            <SecondaryButton
              size="sm"
              onClick={() =>
                downloadWithAuth('/reports/export?type=institution&format=csv', 'rsr_institution_report.csv')
              }
            >
              <FileDown size={16} /> Export CSV (PHP)
            </SecondaryButton>
          </>
        }
      />

      {syncMsg && (
        <div className="alert alert-success" role="status">
          {syncMsg}
        </div>
      )}

      <section className="grid-kpi" aria-label="Platform key metrics">
        <DashboardStatCard
          label="Institutions"
          value={kpis.total_institutions}
          icon={Building2}
          tone="blue"
          hint="Active partner campuses"
        />
        <DashboardStatCard
          label="Total Students"
          value={kpis.total_students}
          icon={GraduationCap}
          tone="purple"
          hint="Registered candidates"
        />
        <DashboardStatCard
          label="Total Mentors"
          value={kpis.total_mentors}
          icon={Users}
          tone="cyan"
          hint="Faculty & assessors"
        />
        <DashboardStatCard
          label="Question Bank"
          value={kpis.total_questions}
          icon={BookOpen}
          tone="brand"
          hint="Verified technical MCQs"
        />
        <DashboardStatCard
          label="Active Exams"
          value={kpis.active_examinations}
          icon={ClipboardCheck}
          tone="emerald"
          hint={`Total configured: ${kpis.total_examinations}`}
        />
        <DashboardStatCard
          label="Average Score"
          value={`${kpis.avg_examination_score}%`}
          icon={TrendingUp}
          tone="amber"
          hint={`Overall pass rate: ${kpis.overall_pass_percentage}%`}
        />
      </section>

      <div className="grid-2">
        <section className="card">
          <SectionHeader
            title="Programming Language Performance"
            subtitle="Average candidate accuracy across the 10 approved technologies"
          />
          <BarChart items={language_performance} labelKey="category_name" valueKey="avg_percentage" unit="%" />
        </section>

        <section className="card">
          <SectionHeader
            title="Overall Institutional Pass Rate"
            subtitle="Live evaluation benchmark across completed attempts"
          />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 22, paddingTop: 6 }}>
            <DonutChart
              percentage={kpis.overall_pass_percentage}
              label="Candidate Pass Rate"
              sublabel={`Average score: ${kpis.avg_examination_score}% across ${kpis.total_examinations} examinations`}
              color="#2563EB"
            />
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div style={{ padding: 14, borderRadius: 12, background: 'var(--bg-page)', border: '1px solid var(--border-light)' }}>
                <div style={{ fontSize: 13, color: 'var(--text-muted)', fontWeight: 600 }}>Published Exams</div>
                <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--text-primary)', marginTop: 4 }}>
                  {kpis.active_examinations}
                </div>
              </div>
              <div style={{ padding: 14, borderRadius: 12, background: 'var(--bg-page)', border: '1px solid var(--border-light)' }}>
                <div style={{ fontSize: 13, color: 'var(--text-muted)', fontWeight: 600 }}>Total Questions</div>
                <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--text-primary)', marginTop: 4 }}>
                  {kpis.total_questions}
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>

      <section className="card">
        <SectionHeader
          title="Weak Topic Identification"
          subtitle="Topics with lowest candidate accuracy requiring mentor intervention"
        />
        <PremiumTable
          columns={weakTopicColumns}
          data={weak_topics}
          pageSize={6}
          searchPlaceholder="Filter weak topics..."
          emptyTitle="No topic responses recorded yet"
          emptyDescription="Weak topic analytics will populate automatically once students submit assessments."
        />
      </section>

      <section className="card">
        <SectionHeader
          title="Recent Platform Activity"
          subtitle="Audit trail of recent administrative, mentor, and examination events"
          actions={<Activity size={20} color="var(--primary)" />}
        />
        <PremiumTable
          columns={activityColumns}
          data={recent_activity}
          pageSize={8}
          searchPlaceholder="Search activity logs..."
          emptyTitle="No recent activity"
          emptyDescription="System audit events will appear here."
        />
      </section>
    </>
  );
}
