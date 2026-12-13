import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { RefreshCw, PlusCircle, FileDown } from 'lucide-react';
import { apiRequest, downloadWithAuth } from '../services/api';
import { BarChart } from '../components/Charts';

export default function AdminDashboardPage() {
  const [data, setData] = useState(null);
  const [syncMsg, setSyncMsg] = useState('');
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
    try {
      const res = await apiRequest('/analytics/sync', { method: 'POST' });
      setSyncMsg(`PostgreSQL Sync: ${res.synced} pending records reconciled.`);
      loadOverview();
    } catch (err) {
      setError(err.message);
    }
  }

  if (error) return <div className="card badge-red">{error}</div>;
  if (!data) return <div className="card">Loading enterprise dashboard...</div>;

  const { kpis, language_performance, weak_topics, recent_activity } = data;

  return (
    <div>
      <div className="card-header">
        <div>
          <h1 style={{ margin: 0, fontSize: 24, fontWeight: 800 }}>Enterprise Assessment Overview</h1>
          <p style={{ margin: '4px 0 0', color: 'var(--text-secondary)', fontSize: 14 }}>
            Real-time MySQL transactional metrics synchronized with PostgreSQL analytics
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <Link to="/questions" className="btn btn-secondary btn-sm"><PlusCircle size={15} /> Add Question</Link>
          <Link to="/exams" className="btn btn-primary btn-sm"><PlusCircle size={15} /> Create Exam</Link>
          <button className="btn btn-secondary btn-sm" onClick={handleSync}><RefreshCw size={15} /> Sync PostgreSQL</button>
          <button className="btn btn-secondary btn-sm" onClick={() => downloadWithAuth('/reports/export?type=institution&format=csv', 'rsr_institution_report.csv')}>
            <FileDown size={15} /> Export CSV (PHP)
          </button>
        </div>
      </div>

      {syncMsg && <div className="badge badge-green" style={{ marginBottom: 16, padding: '8px 14px' }}>{syncMsg}</div>}

      <div className="grid-kpi">
        <div className="kpi-card"><div className="kpi-label">Institutions</div><div className="kpi-value">{kpis.total_institutions}</div></div>
        <div className="kpi-card"><div className="kpi-label">Total Students</div><div className="kpi-value">{kpis.total_students}</div></div>
        <div className="kpi-card"><div className="kpi-label">Total Mentors</div><div className="kpi-value">{kpis.total_mentors}</div></div>
        <div className="kpi-card"><div className="kpi-label">Question Bank</div><div className="kpi-value">{kpis.total_questions}</div></div>
        <div className="kpi-card"><div className="kpi-label">Active Exams</div><div className="kpi-value">{kpis.active_examinations}</div><div className="kpi-sub">Total: {kpis.total_examinations}</div></div>
        <div className="kpi-card"><div className="kpi-label">Average Score</div><div className="kpi-value">{kpis.avg_examination_score}%</div><div className="kpi-sub">Pass Rate: {kpis.overall_pass_percentage}%</div></div>
      </div>

      <div className="grid-2" style={{ marginBottom: 20 }}>
        <div className="card">
          <div className="card-header"><h3 className="card-title">Programming Language Performance</h3></div>
          <BarChart items={language_performance} labelKey="category_name" valueKey="avg_percentage" />
        </div>

        <div className="card">
          <div className="card-header"><h3 className="card-title">Weak Topic Identification (Lowest Accuracy)</h3></div>
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Language</th><th>Topic</th><th>Responses</th><th>Accuracy</th></tr></thead>
              <tbody>
                {weak_topics.length === 0 ? (
                  <tr><td colSpan={4}>No topic responses recorded yet.</td></tr>
                ) : weak_topics.map((t, i) => (
                  <tr key={i}>
                    <td><span className="badge badge-blue">{t.category_name}</span></td>
                    <td>{t.topic_name}</td>
                    <td>{t.total_responses}</td>
                    <td><span className={`badge ${Number(t.accuracy_percentage) < 60 ? 'badge-red' : 'badge-green'}`}>{t.accuracy_percentage}%</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-header"><h3 className="card-title">Recent Platform Activity</h3></div>
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Action</th><th>Entity</th><th>Actor</th><th>Timestamp</th></tr></thead>
            <tbody>
              {recent_activity.map((a, i) => (
                <tr key={i}>
                  <td><span className="badge badge-purple">{a.action}</span></td>
                  <td>{a.entity_type}</td>
                  <td>{a.actor_name || 'System'}</td>
                  <td>{new Date(a.created_at).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
