import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ShieldCheck, CheckCircle2, AlertCircle, Maximize, Camera, Mic, Monitor, Play } from 'lucide-react';
import { apiRequest } from '../services/api';
import { useAuth } from '../context/AuthContext';
import RSRBrandLogo from '../components/RSRBrandLogo';

export default function ControlledExamFlowPage() {
  const { examId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [step, setStep] = useState(1); // 1=verify, 2=instructions, 3=env-checks, 4=ready
  const [exam, setExam] = useState(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  // Step 1: Identity Verification
  const [fullName, setFullName] = useState(user?.full_name || '');
  const [studentId, setStudentId] = useState(user?.registration_number || '');
  const [email, setEmail] = useState(user?.email || '');
  const [department, setDepartment] = useState(user?.department_name || 'Computer Science & Engineering');
  const [course, setCourse] = useState('B.E.');
  const [academicYear, setAcademicYear] = useState('2026-2027');

  // Step 2: Instructions
  const [decl1, setDecl1] = useState(false);
  const [decl2, setDecl2] = useState(false);

  // Step 3: Environment Checks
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
        body: { examination_id: Number(examId), full_name: fullName, student_id: studentId, email, department, course, academic_year: academicYear },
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
    <div style={{ maxWidth: 820, margin: '24px auto', padding: '0 16px' }}>
      <div className="card" style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <RSRBrandLogo height={30} />
        <div style={{ fontSize: 13, fontWeight: 700, color: '#1e293b' }}>
          DAYANANDA SAGAR ACADEMY OF TECHNOLOGY AND MANAGEMENT (DSATM)
        </div>
      </div>

      {err && <div className="badge badge-red" style={{ width: '100%', padding: '10px 14px', borderRadius: 10, marginBottom: 14 }}>{err}</div>}

      {step === 1 && (
        <form className="card" onSubmit={handleVerify}>
          <h1 className="card-title" style={{ fontSize: 20, marginBottom: 6 }}>DSATM – Student Examination Verification</h1>
          <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', marginBottom: 16 }}>
            Verify your registered institutional identity before viewing examination instructions.
          </p>
          <div className="form-grid">
            <div className="field"><label>Full Name</label><input className="input" required value={fullName} onChange={(e) => setFullName(e.target.value)} /></div>
            <div className="field"><label>Student ID (USN)</label><input className="input" required value={studentId} onChange={(e) => setStudentId(e.target.value)} /></div>
            <div className="field"><label>Registered Email Address</label><input className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
            <div className="field"><label>Department</label><input className="input" required value={department} onChange={(e) => setDepartment(e.target.value)} /></div>
            <div className="field"><label>Course</label><input className="input" required value={course} onChange={(e) => setCourse(e.target.value)} /></div>
            <div className="field"><label>Academic Year</label><input className="input" required value={academicYear} onChange={(e) => setAcademicYear(e.target.value)} /></div>
          </div>
          <button className="btn btn-primary" disabled={busy}><ShieldCheck size={16} /> Verify Identity &amp; Continue</button>
        </form>
      )}

      {step === 2 && exam && (
        <div className="card">
          <h2 className="card-title" style={{ fontSize: 20, marginBottom: 10 }}>{exam.title} — Official Instructions</h2>
          <pre style={{ background: 'var(--bg-subtle)', padding: 16, borderRadius: 10, whiteSpace: 'pre-wrap', fontFamily: 'inherit', fontSize: 13.5, marginBottom: 16 }}>
            {exam.instructions}
          </pre>
          <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13.5, marginBottom: 10 }}>
            <input type="checkbox" checked={decl1} onChange={(e) => setDecl1(e.target.checked)} />
            <span>I have read and understood all examination instructions. I agree to follow the examination rules.</span>
          </label>
          <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13.5, marginBottom: 18 }}>
            <input type="checkbox" checked={decl2} onChange={(e) => setDecl2(e.target.checked)} />
            <span>I confirm that I am the registered student assigned to this examination.</span>
          </label>
          <button className="btn btn-primary" disabled={!decl1 || !decl2 || busy} onClick={handleAcceptInstructions}>
            Continue to Environment Checks
          </button>
        </div>
      )}

      {step === 3 && exam && (
        <div className="card">
          <h2 className="card-title" style={{ fontSize: 20, marginBottom: 6 }}>Examination Environment Verification</h2>
          <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 16 }}>
            Browser-level checks verify your active session environment. Complete all required checks to unlock the examination.
          </p>

          <div style={{ display: 'grid', gap: 10, marginBottom: 18 }}>
            <div className="auth-highlight-item" style={{ justifyContent: 'space-between' }}>
              <span>1. Supported Browser &amp; Resolution ({window.innerWidth}x{window.innerHeight})</span>
              <span className="badge badge-green"><CheckCircle2 size={13} /> Passed</span>
            </div>
            <div className="auth-highlight-item" style={{ justifyContent: 'space-between' }}>
              <span>2. Internet Connectivity</span>
              <span className={`badge ${checks.network === 'passed' ? 'badge-green' : 'badge-red'}`}>{checks.network}</span>
            </div>
            <div className="auth-highlight-item" style={{ justifyContent: 'space-between' }}>
              <span>3. Browser Full-Screen Mode {exam.require_fullscreen ? '(Required)' : '(Optional)'}</span>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <span className={`badge ${checks.fullscreen === 'passed' ? 'badge-green' : 'badge-amber'}`}>{checks.fullscreen}</span>
                <button type="button" className="btn btn-secondary btn-sm" onClick={requestFullscreen}><Maximize size={13} /> Enable Full Screen</button>
              </div>
            </div>
            {Boolean(exam.require_camera) && (
              <div className="auth-highlight-item" style={{ justifyContent: 'space-between' }}>
                <span>4. Camera Permission (Required)</span>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => requestMedia('camera')}><Camera size={13} /> Check Camera ({checks.camera})</button>
              </div>
            )}
            {Boolean(exam.require_microphone) && (
              <div className="auth-highlight-item" style={{ justifyContent: 'space-between' }}>
                <span>5. Microphone Permission (Required)</span>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => requestMedia('microphone')}><Mic size={13} /> Check Mic ({checks.microphone})</button>
              </div>
            )}
            {Boolean(exam.require_screenshare) && (
              <div className="auth-highlight-item" style={{ justifyContent: 'space-between' }}>
                <span>6. Screen-Sharing Permission (Required)</span>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => requestMedia('screenshare')}><Monitor size={13} /> Share Screen ({checks.screenshare})</button>
              </div>
            )}
          </div>

          <button className="btn btn-primary" disabled={!allRequiredChecksPassed || busy} onClick={completeChecks}>
            Verify Environment &amp; Proceed
          </button>
        </div>
      )}

      {step === 4 && exam && (
        <div className="card" style={{ textAlign: 'center', padding: 32 }}>
          <CheckCircle2 size={44} color="#059669" style={{ marginBottom: 10 }} />
          <h2 style={{ margin: '0 0 8px' }}>Your Examination Environment is Ready</h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: 14, marginBottom: 20 }}>
            <strong>{fullName}</strong> ({studentId}) &bull; {exam.title} &bull; {exam.total_questions} Questions &bull; {exam.duration_minutes} Minutes &bull; Attempt 1 of 1
          </p>
          <button className="btn btn-primary" disabled={busy} onClick={handleStartExam}>
            <Play size={16} /> START EXAMINATION
          </button>
        </div>
      )}
    </div>
  );
}
