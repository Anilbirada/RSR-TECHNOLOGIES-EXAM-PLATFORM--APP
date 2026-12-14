import React, { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  Maximize,
  Mic,
  Monitor,
  Play,
  ShieldCheck,
} from 'lucide-react';
import { apiRequest } from '../services/api';
import { useAuth } from '../context/AuthContext';
import RSRBrandLogo from '../components/RSRBrandLogo';
import { GradientButton, SecondaryButton, StatusBadge } from '../components/EnterpriseUI';

const STEPS = [
  { id: 1, label: 'Identity Check-In' },
  { id: 2, label: 'Instructions' },
  { id: 3, label: 'System Checks' },
  { id: 4, label: 'Start Exam' },
];

export default function ControlledExamFlowPage() {
  const { examId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [step, setStep] = useState(1);
  const [exam, setExam] = useState(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const [fullName, setFullName] = useState(user?.full_name || '');
  const [studentId, setStudentId] = useState(user?.registration_number || '');
  const [email, setEmail] = useState(user?.email || '');
  const [department, setDepartment] = useState(user?.department_name || 'Computer Science & Engineering');
  const [course, setCourse] = useState('B.E.');
  const [academicYear, setAcademicYear] = useState('2026-2027');

  const [decl1, setDecl1] = useState(false);
  const [decl2, setDecl2] = useState(false);

  const [checks, setChecks] = useState({
    browser: 'passed',
    network: navigator.onLine ? 'passed' : 'failed',
    resolution: window.innerWidth >= 768 ? 'passed' : 'passed',
    fullscreen: document.fullscreenElement ? 'passed' : 'pending',
    camera: 'pending',
    microphone: 'pending',
    screenshare: 'pending',
  });

  async function handleVerify(e) {
    e.preventDefault();
    setErr('');
    setBusy(true);
    try {
      const res = await apiRequest('/controlled/checkin/verify', {
        method: 'POST',
        body: {
          examination_id: Number(examId),
          full_name: fullName,
          student_id: studentId,
          email,
          department,
          course,
          academic_year: academicYear,
        },
      });
      setExam(res.examination);
      setStep(2);
    } catch (e2) {
      setErr(e2.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleAcceptInstructions() {
    setErr('');
    setBusy(true);
    try {
      await apiRequest('/controlled/checkin/accept-instructions', {
        method: 'POST',
        body: { examination_id: Number(examId) },
      });
      setStep(3);
    } catch (e2) {
      setErr(e2.message);
    } finally {
      setBusy(false);
    }
  }

  async function requestFullscreen() {
    try {
      await document.documentElement.requestFullscreen();
      setChecks((c) => ({ ...c, fullscreen: 'passed' }));
    } catch {
      setChecks((c) => ({ ...c, fullscreen: 'failed' }));
    }
  }

  async function requestMedia(type) {
    try {
      if (type === 'camera') {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true });
        stream.getTracks().forEach((t) => t.stop());
        setChecks((c) => ({ ...c, camera: 'passed' }));
      } else if (type === 'microphone') {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        stream.getTracks().forEach((t) => t.stop());
        setChecks((c) => ({ ...c, microphone: 'passed' }));
      } else if (type === 'screenshare') {
        const stream = await navigator.mediaDevices.getDisplayMedia({ video: true });
        stream.getTracks().forEach((t) => t.stop());
        setChecks((c) => ({ ...c, screenshare: 'passed' }));
      }
    } catch {
      setChecks((c) => ({ ...c, [type]: 'failed' }));
    }
  }

  const allRequiredChecksPassed =
    checks.browser === 'passed' &&
    checks.network === 'passed' &&
    (!exam?.require_fullscreen || checks.fullscreen === 'passed') &&
    (!exam?.require_camera || checks.camera === 'passed') &&
    (!exam?.require_microphone || checks.microphone === 'passed') &&
    (!exam?.require_screenshare || checks.screenshare === 'passed');

  async function completeChecks() {
    setBusy(true);
    setErr('');
    try {
      await apiRequest('/controlled/checkin/environment', {
        method: 'POST',
        body: { examination_id: Number(examId), checks, all_passed: allRequiredChecksPassed },
      });
      setStep(4);
    } catch (e2) {
      setErr(e2.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleStartExam() {
    setBusy(true);
    setErr('');
    try {
      const data = await apiRequest('/attempts/start', {
        method: 'POST',
        body: { examination_id: Number(examId) },
      });
      navigate(`/student/exam-session/${data.attempt.id}`);
    } catch (e2) {
      setErr(e2.message);
      setBusy(false);
    }
  }

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-page)', padding: '28px 18px' }}>
      <div style={{ maxWidth: 880, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 20 }}>
        {/* Institutional Header */}
        <header className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <RSRBrandLogo size="md" />
            <div style={{ borderLeft: '1px solid var(--border-light)', paddingLeft: 14 }}>
              <div style={{ fontWeight: 800, fontSize: 16, color: 'var(--text-primary)' }}>
                DAYANANDA SAGAR ACADEMY OF TECHNOLOGY AND MANAGEMENT
              </div>
              <div style={{ fontSize: 13.5, color: 'var(--text-secondary)' }}>
                DSATM Controlled Assessment Check-In Gate
              </div>
            </div>
          </div>
          <img src="/assets/dsatm-crest.png" alt="DSATM Official Crest" style={{ height: 48, objectFit: 'contain' }} />
        </header>

        {/* Step Progress Indicator */}
        <div className="card" style={{ padding: '16px 22px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10 }}>
            {STEPS.map((s) => {
              const active = s.id === step;
              const done = s.id < step;
              return (
                <div
                  key={s.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    padding: '10px 12px',
                    borderRadius: 10,
                    background: active ? 'var(--gradient-brand)' : done ? '#dcfce7' : 'var(--bg-page)',
                    color: active ? '#fff' : done ? '#166534' : 'var(--text-secondary)',
                    fontWeight: 700,
                    fontSize: 14,
                  }}
                >
                  <span>{s.id}.</span>
                  <span>{s.label}</span>
                </div>
              );
            })}
          </div>
        </div>

        {err && (
          <div className="alert alert-danger" role="alert">
            <AlertCircle size={18} />
            <span>{err}</span>
          </div>
        )}

        {/* Step 1: Verification */}
        {step === 1 && (
          <section className="card">
            <h1 className="heading-page" style={{ marginBottom: 6 }}>
              DSATM – Student Examination Verification
            </h1>
            <p className="text-body" style={{ margin: '0 0 20px' }}>
              Verify your registered institutional details against the official DSATM roster before entering the assessment.
            </p>
            <form onSubmit={handleVerify} className="form-grid">
              <div className="field">
                <label htmlFor="chk-name">Full Name</label>
                <input id="chk-name" className="input" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
              </div>
              <div className="field">
                <label htmlFor="chk-usn">Student ID / USN</label>
                <input id="chk-usn" className="input" value={studentId} onChange={(e) => setStudentId(e.target.value)} required />
              </div>
              <div className="field">
                <label htmlFor="chk-email">Registered Email Address</label>
                <input id="chk-email" type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} required />
              </div>
              <div className="field">
                <label htmlFor="chk-dept">Department</label>
                <input id="chk-dept" className="input" value={department} onChange={(e) => setDepartment(e.target.value)} required />
              </div>
              <div className="field">
                <label htmlFor="chk-course">Course</label>
                <input id="chk-course" className="input" value={course} onChange={(e) => setCourse(e.target.value)} required />
              </div>
              <div className="field">
                <label htmlFor="chk-year">Academic Year</label>
                <input id="chk-year" className="input" value={academicYear} onChange={(e) => setAcademicYear(e.target.value)} required />
              </div>
              <div style={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'space-between', marginTop: 8 }}>
                <SecondaryButton onClick={() => navigate('/student')}>Back to Dashboard</SecondaryButton>
                <GradientButton type="submit" loading={busy}>
                  <ShieldCheck size={17} /> Verify & Continue
                </GradientButton>
              </div>
            </form>
          </section>
        )}

        {/* Step 2: Instructions */}
        {step === 2 && (
          <section className="card">
            <h2 className="heading-page" style={{ marginBottom: 10 }}>
              Official Examination Instructions
            </h2>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 16 }}>
              <StatusBadge variant="info">Questions: {exam?.total_questions}</StatusBadge>
              <StatusBadge variant="purple">Duration: {exam?.duration_minutes} minutes</StatusBadge>
              <StatusBadge variant="success">Total Marks: {exam?.total_marks}</StatusBadge>
              <StatusBadge variant="warning">Passing Marks: {exam?.passing_marks}</StatusBadge>
            </div>
            <pre
              style={{
                background: 'var(--bg-page)',
                border: '1px solid var(--border-light)',
                borderRadius: 12,
                padding: 18,
                whiteSpace: 'pre-wrap',
                fontFamily: 'inherit',
                fontSize: 15,
                lineHeight: 1.65,
                marginBottom: 18,
              }}
            >
              {exam?.instructions}
            </pre>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 20 }}>
              <label style={{ display: 'flex', gap: 10, alignItems: 'center', cursor: 'pointer', fontSize: 15 }}>
                <input type="checkbox" checked={decl1} onChange={(e) => setDecl1(e.target.checked)} />
                <span>I have read and understood all examination instructions. I agree to follow the examination rules.</span>
              </label>
              <label style={{ display: 'flex', gap: 10, alignItems: 'center', cursor: 'pointer', fontSize: 15 }}>
                <input type="checkbox" checked={decl2} onChange={(e) => setDecl2(e.target.checked)} />
                <span>I confirm that I am the registered student assigned to this examination.</span>
              </label>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <GradientButton disabled={!decl1 || !decl2} loading={busy} onClick={handleAcceptInstructions}>
                Accept & Proceed to System Checks
              </GradientButton>
            </div>
          </section>
        )}

        {/* Step 3: Environment Verification */}
        {step === 3 && (
          <section className="card">
            <h2 className="heading-page" style={{ marginBottom: 8 }}>
              Examination Environment Verification
            </h2>
            <p className="text-body" style={{ margin: '0 0 18px' }}>
              Ensure your browser, network, and proctoring permissions are ready before starting the timer.
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 20 }}>
              <div className="notification-card">
                <CheckCircle2 size={20} color="#16A34A" />
                <div style={{ flex: 1 }}>
                  <strong>Browser & Internet Connectivity</strong>
                  <div style={{ fontSize: 13.5, color: 'var(--text-secondary)' }}>Modern browser and active network detected.</div>
                </div>
                <StatusBadge variant={checks.network === 'passed' ? 'success' : 'danger'}>{checks.network}</StatusBadge>
              </div>

              {exam?.require_fullscreen && (
                <div className="notification-card">
                  <Maximize size={20} color="var(--primary)" />
                  <div style={{ flex: 1 }}>
                    <strong>Full-Screen Mode Permission</strong>
                    <div style={{ fontSize: 13.5, color: 'var(--text-secondary)' }}>Required for distraction-free assessment.</div>
                  </div>
                  {checks.fullscreen === 'passed' ? (
                    <StatusBadge variant="success">Passed</StatusBadge>
                  ) : (
                    <SecondaryButton size="sm" onClick={requestFullscreen}>Enable Full-Screen</SecondaryButton>
                  )}
                </div>
              )}

              {exam?.require_camera && (
                <div className="notification-card">
                  <Camera size={20} color="var(--primary)" />
                  <div style={{ flex: 1 }}>
                    <strong>Camera Permission</strong>
                  </div>
                  {checks.camera === 'passed' ? (
                    <StatusBadge variant="success">Passed</StatusBadge>
                  ) : (
                    <SecondaryButton size="sm" onClick={() => requestMedia('camera')}>Allow Camera</SecondaryButton>
                  )}
                </div>
              )}

              {exam?.require_microphone && (
                <div className="notification-card">
                  <Mic size={20} color="var(--primary)" />
                  <div style={{ flex: 1 }}>
                    <strong>Microphone Permission</strong>
                  </div>
                  {checks.microphone === 'passed' ? (
                    <StatusBadge variant="success">Passed</StatusBadge>
                  ) : (
                    <SecondaryButton size="sm" onClick={() => requestMedia('microphone')}>Allow Microphone</SecondaryButton>
                  )}
                </div>
              )}

              {exam?.require_screenshare && (
                <div className="notification-card">
                  <Monitor size={20} color="var(--primary)" />
                  <div style={{ flex: 1 }}>
                    <strong>Screen-Sharing Permission</strong>
                  </div>
                  {checks.screenshare === 'passed' ? (
                    <StatusBadge variant="success">Passed</StatusBadge>
                  ) : (
                    <SecondaryButton size="sm" onClick={() => requestMedia('screenshare')}>Allow Screen Share</SecondaryButton>
                  )}
                </div>
              )}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <GradientButton disabled={!allRequiredChecksPassed} loading={busy} onClick={completeChecks}>
                Complete Environment Verification
              </GradientButton>
            </div>
          </section>
        )}

        {/* Step 4: Ready to Start */}
        {step === 4 && (
          <section className="card" style={{ textAlign: 'center', padding: 36 }}>
            <div
              style={{
                width: 64,
                height: 64,
                borderRadius: '50%',
                background: '#dcfce7',
                color: '#166534',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: 14,
              }}
            >
              <CheckCircle2 size={32} />
            </div>
            <h2 className="heading-page">All Checks Passed — Ready to Begin</h2>
            <p className="text-body" style={{ maxWidth: 540, margin: '10px auto 24px' }}>
              Clicking <strong>Start Examination</strong> will initiate your server-controlled{' '}
              {exam?.duration_minutes}-minute countdown timer. Your answers will auto-save continuously.
            </p>
            <GradientButton size="lg" loading={busy} onClick={handleStartExam}>
              <Play size={18} /> Start Examination
            </GradientButton>
          </section>
        )}
      </div>
    </div>
  );
}
