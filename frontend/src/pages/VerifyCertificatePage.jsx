import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Award, CheckCircle2, Search } from 'lucide-react';
import { apiRequest } from '../services/api';
import RSRBrandLogo from '../components/RSRBrandLogo';
import { GradientButton, StatusBadge } from '../components/EnterpriseUI';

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
      <div className="card" style={{ maxWidth: 680, margin: '0 auto', padding: 32 }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 24,
            flexWrap: 'wrap',
            gap: 12,
          }}
        >
          <div>
            <RSRBrandLogo size="md" />
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 12 }}>
              <Award size={24} color="var(--primary)" />
              <h1 className="heading-page">Public Certificate Verification</h1>
            </div>
          </div>
          <Link to="/login" className="btn btn-secondary btn-sm">
            <ArrowLeft size={15} /> Sign In
          </Link>
        </div>

        <form onSubmit={handleVerify} style={{ display: 'flex', gap: 10, marginBottom: 22, flexWrap: 'wrap' }}>
          <input
            className="input"
            style={{ flex: 1, minWidth: 240 }}
            placeholder="Enter Verification ID or Certificate Number (e.g. RSR-2026-000001)"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            required
          />
          <GradientButton type="submit" loading={loading}>
            <Search size={16} /> Verify Credential
          </GradientButton>
        </form>

        {error && <div className="alert alert-danger">{error}</div>}

        {result && (
          <div
            style={{
              border: '1.5px solid #6ee7b7',
              background: '#ecfdf5',
              borderRadius: 14,
              padding: 22,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#047857', fontWeight: 800, fontSize: 16, marginBottom: 14 }}>
              <CheckCircle2 size={21} /> Authentic Verified Credential
              <StatusBadge variant="success">VALID</StatusBadge>
            </div>
            <div className="grid-2" style={{ gap: 12, fontSize: 15 }}>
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
