import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, Printer, Save } from 'lucide-react';
import { apiRequest } from '../services/api';
import { BarChart } from '../components/Charts';
import { useAuth } from '../context/AuthContext';
import {
  EmptyState,
  GradientButton,
  LoadingState,
  PageHeader,
  PremiumTable,
  SectionHeader,
  StatusBadge,
} from '../components/EnterpriseUI';

export function StudentHistoryPage() {
  const [history, setHistory] = useState([]);
  useEffect(() => {
    apiRequest('/student/history').then((res) => setHistory(res.history || []));
  }, []);

  const columns = [
    {
      key: 'examination_title',
      label: 'Examination',
      render: (h) => <strong>{h.examination_title}</strong>,
    },
    {
      key: 'category_name',
      label: 'Category',
      render: (h) => <StatusBadge variant="info">{h.category_name}</StatusBadge>,
    },
    {
      key: 'obtained_marks',
      label: 'Score',
      render: (h) => `${h.obtained_marks} / ${h.total_marks}`,
    },
    {
      key: 'percentage',
      label: 'Percentage',
      render: (h) => `${h.percentage}%`,
    },
    {
      key: 'passed',
      label: 'Status',
      render: (h) => (
        <StatusBadge variant={h.passed ? 'success' : 'danger'}>{h.passed ? 'PASS' : 'FAIL'}</StatusBadge>
      ),
    },
    {
      key: 'submitted_at',
      label: 'Date',
      render: (h) => new Date(h.submitted_at).toLocaleString(),
    },
    {
      key: 'review',
      label: 'Review',
      sortable: false,
      render: (h) => (
        <Link to={`/student/results/${h.id}`} className="btn btn-secondary btn-sm">
          View Details
        </Link>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        eyebrow="ASSESSMENT ARCHIVE"
        title="Examination History"
        subtitle="Review your completed assessments, scores, and detailed question explanations."
      />
      <section className="card">
        <PremiumTable
          columns={columns}
          data={history}
          pageSize={10}
          searchPlaceholder="Search completed exams..."
          emptyTitle="No completed examinations yet"
          emptyDescription="Completed attempts will appear here once submitted."
        />
      </section>
    </>
  );
}

export function StudentAnalyticsPage() {
  const [data, setData] = useState(null);
  useEffect(() => {
    apiRequest('/analytics/student').then(setData);
  }, []);

  if (!data) return <LoadingState rows={5} label="Loading personal analytics..." />;

  const topicColumns = [
    {
      key: 'category_name',
      label: 'Technology',
      render: (t) => <StatusBadge variant="info">{t.category_name}</StatusBadge>,
    },
    { key: 'topic_name', label: 'Topic' },
    { key: 'total_questions', label: 'Questions' },
    { key: 'correct_count', label: 'Correct' },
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

  return (
    <>
      <PageHeader
        eyebrow="SKILL DIAGNOSTICS"
        title="Personal Performance Analytics"
        subtitle="Track your accuracy across programming languages, difficulty levels, and individual topics."
      />

      <div className="grid-2">
        <section className="card">
          <SectionHeader title="Performance by Language" />
          <BarChart items={data.by_language} labelKey="category_name" valueKey="avg_percentage" unit="%" />
        </section>
        <section className="card">
          <SectionHeader title="Accuracy by Difficulty" />
          <BarChart items={data.by_difficulty} labelKey="difficulty" valueKey="accuracy_percentage" unit="%" />
        </section>
      </div>

      <section className="card">
        <SectionHeader title="Topic Mastery & Weak Topics" />
        <PremiumTable
          columns={topicColumns}
          data={data.by_topic || []}
          pageSize={10}
          rowKey={(t, idx) => `${t.category_name}-${t.topic_name}-${idx}`}
          searchPlaceholder="Search topics..."
          emptyTitle="No topic mastery data yet"
        />
      </section>
    </>
  );
}

export function StudentCertificatesPage() {
  const [certs, setCerts] = useState([]);
  useEffect(() => {
    apiRequest('/certificates/my').then((res) => setCerts(res.certificates || []));
  }, []);

  async function openCertificate(certId) {
    const html = await apiRequest(`/certificates/${certId}/download`, { responseType: 'text' });
    const win = window.open('', '_blank');
    if (win) {
      win.document.write(html);
      win.document.close();
    }
  }

  return (
    <>
      <PageHeader
        eyebrow="VERIFIED CREDENTIALS"
        title="My Earned Certificates"
        subtitle="Download or print official DSATM & RSR Technologies completion certificates."
      />

      {certs.length === 0 ? (
        <EmptyState
          icon={Award}
          title="No Certificates Earned Yet"
          description="Complete an eligible examination with a passing score to earn your verified certificate."
        />
      ) : (
        <div className="grid-2">
          {certs.map((c) => (
            <article className="card" key={c.id}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <StatusBadge variant="purple">
                  <Award size={13} /> {c.category_name}
                </StatusBadge>
                <StatusBadge variant="success">{c.percentage}%</StatusBadge>
              </div>
              <h3 className="heading-section" style={{ marginBottom: 8 }}>
                {c.examination_title}
              </h3>
              <div style={{ fontSize: 14, color: 'var(--text-secondary)', marginBottom: 16, display: 'grid', gap: 4 }}>
                <div>
                  Certificate No: <strong>{c.certificate_number}</strong>
                </div>
                <div>
                  Verification ID: <strong>{c.verification_id}</strong>
                </div>
                <div>Issued: {String(c.issued_at).slice(0, 10)}</div>
              </div>
              <GradientButton size="sm" onClick={() => openCertificate(c.id)}>
                <Printer size={15} /> Print / Download PDF (PHP)
              </GradientButton>
            </article>
          ))}
        </div>
      )}
    </>
  );
}

export function StudentProfilePage() {
  const { user, reloadUser } = useAuth();
  const [fullName, setFullName] = useState(user?.full_name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [msg, setMsg] = useState('');
  const [saving, setSaving] = useState(false);

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    try {
      await apiRequest('/auth/profile', { method: 'PUT', body: { full_name: fullName, phone, bio } });
      await reloadUser();
      setMsg('Profile updated successfully.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <PageHeader
        eyebrow="CANDIDATE ACCOUNT"
        title="Personal Profile"
        subtitle="Keep your institutional contact details and profile summary up to date."
      />
      <form className="card" style={{ maxWidth: 660 }} onSubmit={handleSave}>
        {msg && (
          <div className="alert alert-success" style={{ marginBottom: 16 }}>
            {msg}
          </div>
        )}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="field">
            <label>Full Name</label>
            <input className="input" value={fullName} onChange={(e) => setFullName(e.target.value)} />
          </div>
          <div className="field">
            <label>Registered Email</label>
            <input className="input" disabled value={user?.email || ''} />
          </div>
          <div className="field">
            <label>Mobile Number</label>
            <input className="input" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </div>
          <div className="field">
            <label>Bio</label>
            <textarea className="textarea" rows={3} value={bio} onChange={(e) => setBio(e.target.value)} />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <GradientButton type="submit" size="sm" loading={saving}>
              <Save size={15} /> Update Profile
            </GradientButton>
          </div>
        </div>
      </form>
    </>
  );
}
