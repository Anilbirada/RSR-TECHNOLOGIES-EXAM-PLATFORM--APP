import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, Printer } from 'lucide-react';
import { apiRequest } from '../services/api';
import { BarChart } from '../components/Charts';
import { useAuth } from '../context/AuthContext';

export function StudentHistoryPage() {
  const [history, setHistory] = useState([]);
  useEffect(() => {
    apiRequest('/student/history').then((res) => setHistory(res.history || []));
  }, []);

  return (
    <div className="card">
      <h1 className="card-title" style={{ fontSize: 22, marginBottom: 16 }}>Examination History</h1>
      <div className="table-wrap">
        <table className="table">
          <thead><tr><th>Examination</th><th>Category</th><th>Score</th><th>Percentage</th><th>Status</th><th>Date</th><th>Review</th></tr></thead>
          <tbody>
            {history.length === 0 ? <tr><td colSpan={7}>No completed examinations yet.</td></tr> : history.map((h) => (
              <tr key={h.id}>
                <td><strong>{h.examination_title}</strong></td>
                <td><span className="badge badge-blue">{h.category_name}</span></td>
                <td>{h.obtained_marks} / {h.total_marks}</td>
                <td>{h.percentage}%</td>
                <td><span className={`badge ${h.passed ? 'badge-green' : 'badge-red'}`}>{h.passed ? 'PASS' : 'FAIL'}</span></td>
                <td>{new Date(h.submitted_at).toLocaleString()}</td>
                <td><Link to={`/student/results/${h.id}`} className="btn btn-secondary btn-sm">View Details</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function StudentAnalyticsPage() {
  const [data, setData] = useState(null);
  useEffect(() => {
    apiRequest('/analytics/student').then(setData);
  }, []);

  if (!data) return <div className="card">Loading personal analytics...</div>;

  return (
    <div>
      <h1 style={{ margin: '0 0 18px', fontSize: 24, fontWeight: 800 }}>Personal Performance Analytics</h1>
      <div className="grid-2" style={{ marginBottom: 20 }}>
        <div className="card">
          <h3 className="card-title" style={{ marginBottom: 14 }}>Performance by Language</h3>
          <BarChart items={data.by_language} labelKey="category_name" valueKey="avg_percentage" />
        </div>
        <div className="card">
          <h3 className="card-title" style={{ marginBottom: 14 }}>Accuracy by Difficulty</h3>
          <BarChart items={data.by_difficulty} labelKey="difficulty" valueKey="accuracy_percentage" />
        </div>
      </div>

      <div className="card">
        <h3 className="card-title" style={{ marginBottom: 12 }}>Topic Mastery & Weak Topics</h3>
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Language</th><th>Topic</th><th>Questions</th><th>Correct</th><th>Accuracy</th></tr></thead>
            <tbody>
              {data.by_topic.map((t, idx) => (
                <tr key={idx}>
                  <td><span className="badge badge-blue">{t.category_name}</span></td>
                  <td>{t.topic_name}</td>
                  <td>{t.total_questions}</td>
                  <td>{t.correct_count}</td>
                  <td><span className={`badge ${Number(t.accuracy_percentage) < 60 ? 'badge-red' : 'badge-green'}`}>{t.accuracy_percentage}%</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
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
    <div>
      <h1 style={{ margin: '0 0 18px', fontSize: 24, fontWeight: 800 }}>My Earned Certificates</h1>
      <div className="grid-2">
        {certs.length === 0 ? (
          <div className="card">Complete an eligible examination with a passing score to earn your verified certificate.</div>
        ) : certs.map((c) => (
          <div className="card" key={c.id}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="badge badge-purple"><Award size={13} style={{ marginRight: 4 }} /> {c.category_name}</span>
              <span className="badge badge-green">{c.percentage}%</span>
            </div>
            <h3 style={{ margin: '12px 0 6px' }}>{c.examination_title}</h3>
            <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 14 }}>
              <div>Certificate No: <strong>{c.certificate_number}</strong></div>
              <div>Verification ID: <strong>{c.verification_id}</strong></div>
              <div>Issued: {String(c.issued_at).slice(0, 10)}</div>
            </div>
            <button className="btn btn-primary btn-sm" onClick={() => openCertificate(c.id)}>
              <Printer size={15} /> Print / Download PDF (PHP)
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

export function StudentProfilePage() {
  const { user, reloadUser } = useAuth();
  const [fullName, setFullName] = useState(user?.full_name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [msg, setMsg] = useState('');

  async function handleSave(e) {
    e.preventDefault();
    await apiRequest('/auth/profile', { method: 'PUT', body: { full_name: fullName, phone, bio } });
    await reloadUser();
    setMsg('Profile updated.');
  }

  return (
    <form className="card" style={{ maxWidth: 620 }} onSubmit={handleSave}>
      <h1 className="card-title" style={{ fontSize: 22, marginBottom: 14 }}>Personal Profile</h1>
      {msg && <div className="badge badge-green" style={{ marginBottom: 12, padding: '8px 12px' }}>{msg}</div>}
      <div className="field"><label>Full Name</label><input className="input" value={fullName} onChange={(e) => setFullName(e.target.value)} /></div>
      <div className="field"><label>Email</label><input className="input" disabled value={user?.email || ''} /></div>
      <div className="field"><label>Phone</label><input className="input" value={phone} onChange={(e) => setPhone(e.target.value)} /></div>
      <div className="field"><label>Bio</label><textarea className="textarea" rows={3} value={bio} onChange={(e) => setBio(e.target.value)} /></div>
      <button className="btn btn-primary btn-sm">Update Profile</button>
    </form>
  );
}
