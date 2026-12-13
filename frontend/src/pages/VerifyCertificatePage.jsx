import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, CheckCircle2, Search, ArrowLeft } from 'lucide-react';
import { apiRequest } from '../services/api';
import RSRBrandLogo from '../components/RSRBrandLogo';

export default function VerifyCertificatePage() {
  const [code, setCode] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleVerify(e) {
    e.preventDefault();
    setError('');
    setResult(null);
    setLoading(true);
    try {
      const data = await apiRequest(`/certificates/verify/${encodeURIComponent(code.trim())}`);
      setResult(data.certificate);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-page)', padding: '48px 20px' }}>
      <div className="card" style={{ maxWidth: 640, margin: '0 auto', padding: 32 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20, flexWrap: 'wrap', gap: 12 }}>
          <div>
            <RSRBrandLogo height={30} maxWidth={165} />
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8 }}>
              <Award size={22} color="#2563eb" />
              <h1 style={{ margin: 0, fontSize: 21 }}>Certificate Verification</h1>
            </div>
          </div>
          <Link to="/login" className="btn btn-secondary btn-sm"><ArrowLeft size={14} /> Sign In</Link>
        </div>

        <form onSubmit={handleVerify} style={{ display: 'flex', gap: 10, marginBottom: 20 }}>
          <input
            className="input"
            placeholder="Enter Verification ID or Certificate Number (e.g. RSR-2026-000001)"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            required
          />
          <button className="btn btn-primary" disabled={loading}>
            <Search size={16} /> {loading ? 'Checking...' : 'Verify'}
          </button>
        </form>

        {error && <div className="badge badge-red" style={{ padding: '10px 14px', borderRadius: 8 }}>{error}</div>}

        {result && (
          <div style={{ border: '1px solid #6ee7b7', background: '#ecfdf5', borderRadius: 12, padding: 20 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#047857', fontWeight: 700, marginBottom: 12 }}>
              <CheckCircle2 size={20} /> Authentic Verified Credential
            </div>
            <div className="grid-2" style={{ gap: 10, fontSize: 14 }}>
              <div><strong>Student:</strong> {result.student_name}</div>
              <div><strong>Institution:</strong> {result.institution_name || 'RSR TECH Global'}</div>
              <div><strong>Examination:</strong> {result.examination_title}</div>
              <div><strong>Category:</strong> {result.category_name}</div>
              <div><strong>Score:</strong> {result.obtained_marks} / {result.total_marks} ({result.percentage}%)</div>
              <div><strong>Certificate No:</strong> {result.certificate_number}</div>
              <div><strong>Verification ID:</strong> {result.verification_id}</div>
              <div><strong>Issued:</strong> {String(result.issued_at).slice(0, 10)}</div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
