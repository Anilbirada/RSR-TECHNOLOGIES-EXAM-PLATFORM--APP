import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Shield, Lock, UserPlus, KeyRound, Award, Eye, EyeOff, ArrowLeft,
  Code2, Palette, Terminal, Server, Cpu, Layers, Database, HardDrive,
  CheckCircle2, BarChart3, Clock
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';
import RSRBrandLogo from '../components/RSRBrandLogo';
import LiquidButton from '../components/LiquidButton';

function getPasswordStrength(pw) {
  if (!pw) return { label: '', pct: 0, color: '#e2e8f0' };
  let score = 0;
  if (pw.length >= 8) score += 1;
  if (/[A-Z]/.test(pw)) score += 1;
  if (/[0-9]/.test(pw)) score += 1;
  if (/[^A-Za-z0-9]/.test(pw)) score += 1;
  if (score <= 1) return { label: 'Weak', pct: 25, color: '#dc2626' };
  if (score === 2) return { label: 'Fair', pct: 50, color: '#d97706' };
  if (score === 3) return { label: 'Good', pct: 75, color: '#2563eb' };
  return { label: 'Strong', pct: 100, color: '#059669' };
}

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialMode = searchParams.get('mode');
  const videoRef = useRef(null);

  const [isFlipped, setIsFlipped] = useState(initialMode === 'register');
  const [showResetModal, setShowResetModal] = useState(initialMode === 'forgot');
  const [videoFailed, setVideoFailed] = useState(false);

  const [email, setEmail] = useState(() => localStorage.getItem('rsr_remember_email') || '');
  const [rememberMe, setRememberMe] = useState(() => Boolean(localStorage.getItem('rsr_remember_email')));
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [fullName, setFullName] = useState('');
  const [regNumber, setRegNumber] = useState('');
  const [phone, setPhone] = useState('');
  const [institutionId, setInstitutionId] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [course, setCourse] = useState('B.E. Computer Science');
  const [academicYear, setAcademicYear] = useState('2026-2027');
  const [acceptTerms, setAcceptTerms] = useState(true);

  const [institutions, setInstitutions] = useState([]);
  const [departments, setDepartments] = useState([]);

  const [resetEmail, setResetEmail] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');

  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [legalModal, setLegalModal] = useState(null);

  useEffect(() => {
    if (initialMode === 'register') { setIsFlipped(true); setShowResetModal(false); }
    else if (initialMode === 'forgot') { setShowResetModal(true); }
    else if (initialMode === 'login') { setIsFlipped(false); setShowResetModal(false); }
  }, [initialMode]);

  useEffect(() => {
    apiRequest('/public/portal-overview')
      .then((data) => {
        setInstitutions(data.institutions || []);
        setDepartments(data.departments || []);
        if (data.institutions?.[0]) setInstitutionId(String(data.institutions[0].id));
        if (data.departments?.[0]) setDepartmentId(String(data.departments[0].id));
      })
      .catch(() => {});
  }, []);

  // Pause video when tab is hidden or reduced-motion is preferred
  useEffect(() => {
    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    if (prefersReduced && videoRef.current) {
      videoRef.current.pause();
    }
    const onVis = () => {
      if (!videoRef.current) return;
      if (document.hidden) videoRef.current.pause();
      else if (!prefersReduced) videoRef.current.play().catch(() => {});
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  function redirectByRole(role) {
    if (role === 'student') navigate('/student');
    else if (role === 'mentor') navigate('/mentor');
    else navigate('/admin');
  }

  async function handleLogin(e) {
    e.preventDefault();
    setError('');
    setMessage('');
    setBusy(true);
    try {
      if (rememberMe) localStorage.setItem('rsr_remember_email', email.trim());
      else localStorage.removeItem('rsr_remember_email');

      const user = await login(email, password);
      redirectByRole(user.role);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleRegister(e) {
    e.preventDefault();
    setError('');
    setMessage('');
    if (!acceptTerms) {
      setError('Please accept the Terms and Conditions to register.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Password and Confirm Password do not match.');
      return;
    }
    setBusy(true);
    try {
      const res = await apiRequest('/auth/register', {
        method: 'POST',
        body: {
          full_name: fullName,
          email,
          password,
          confirm_password: confirmPassword,
          registration_number: regNumber,
          phone,
          institution_id: institutionId ? Number(institutionId) : 1,
          department_id: departmentId ? Number(departmentId) : null,
          course,
          academic_year: academicYear,
        },
      });
      setMessage(res.message);
      setIsFlipped(false);
      setPassword('');
      setConfirmPassword('');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleForgotSubmit(e) {
    e.preventDefault();
    setError('');
    setMessage('');
    setBusy(true);
    try {
      if (!resetToken) {
        const res = await apiRequest('/auth/forgot-password', { method: 'POST', body: { email: resetEmail } });
        setMessage(`${res.message}${res.reset_token_preview ? ` Token: ${res.reset_token_preview}` : ''}`);
      } else {
        if (newPassword !== confirmNewPassword) {
          setError('New password and confirmation do not match.');
          setBusy(false);
          return;
        }
        const res = await apiRequest('/auth/reset-password', {
          method: 'POST',
          body: { token: resetToken, new_password: newPassword },
        });
        setMessage(res.message);
        setShowResetModal(false);
        setResetToken('');
        setNewPassword('');
        setConfirmNewPassword('');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const demoAccounts = [
    { label: 'Super Admin', email: 'superadmin@rsrtech.com' },
    { label: 'Institution Admin', email: 'admin@rsrtech.com' },
    { label: 'Mentor', email: 'mentor@rsrtech.com' },
    { label: 'Student', email: 'student@rsrtech.com' },
  ];

  const techStrip = [
    { name: 'HTML5', icon: Code2 },
    { name: 'CSS3', icon: Palette },
    { name: 'JavaScript', icon: Terminal },
    { name: 'PHP', icon: Server },
    { name: 'React.js', icon: Cpu },
    { name: 'Express.js', icon: Layers },
    { name: 'MySQL', icon: Database },
    { name: 'PostgreSQL', icon: HardDrive },
  ];

  const filteredDepts = departments.filter(
    (d) => !institutionId || Number(d.institution_id) === Number(institutionId)
  );
  const strength = getPasswordStrength(password);
  const primaryInst = institutions[0];

  return (
    <div className="auth-enterprise-page">
      {/* Clean Enterprise Header */}
      <header className="auth-header">
        <div className="auth-header-inner">
          <div className="auth-dual-brand">
            <RSRBrandLogo height={34} maxWidth={185} />
            <div className="auth-inst-block">
              <img
                src="/assets/dsatm-crest.png"
                alt="Dayananda Sagar Academy of Technology and Management (DSATM) Logo"
              />
              <div>
                <div style={{ fontWeight: 800, fontSize: 13.5, color: '#0f172a', lineHeight: 1.2 }}>
                  DAYANANDA SAGAR ACADEMY OF TECHNOLOGY AND MANAGEMENT
                </div>
                <div style={{ fontSize: 11, fontWeight: 700, color: '#4f46e5', letterSpacing: '0.04em' }}>
                  DSATM &bull; RSR TECH EXAM
                </div>
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <Link to="/" style={{ textDecoration: 'none' }}>
              <LiquidButton variant="glass" size="sm"><ArrowLeft size={14} /> Back to Home</LiquidButton>
            </Link>
            <Link to="/verify-certificate" style={{ textDecoration: 'none' }}>
              <LiquidButton variant="glass" size="sm"><Award size={14} /> Public Certificate Verification</LiquidButton>
            </Link>
          </div>
        </div>
      </header>

      {/* Two-Column Enterprise Authentication Layout */}
      <main className="auth-main-grid">
        {/* LEFT SECTION – TECHNOLOGY EXPERIENCE */}
        <section className="auth-tech-col" aria-label="Technology Showcase">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8, flexWrap: 'wrap' }}>
              <span className="badge badge-blue">RSR TECH EXAM</span>
              <span style={{ fontSize: 12.5, fontWeight: 700, color: '#4f46e5' }}>Learn. Practice. Evaluate. Excel.</span>
            </div>
            <h1 style={{ margin: '0 0 8px', fontSize: 'clamp(26px, 3.1vw, 36px)', fontWeight: 800, lineHeight: 1.15, color: '#0f172a' }}>
              Your Programming Journey Starts Here.
            </h1>
            <p style={{ margin: 0, fontSize: 15, color: '#475569', maxWidth: 620 }}>
              An intelligent programming assessment platform designed to evaluate technical knowledge,
              strengthen programming skills and measure learning progress.
            </p>
          </div>

          {/* Dedicated Cinematic 16:9 Technology Showcase Video */}
          <div className="auth-video-frame">
            {!videoFailed ? (
              <video
                ref={videoRef}
                autoPlay
                muted
                loop
                playsInline
                poster="/assets/technology-showcase-poster.webp"
                onError={() => setVideoFailed(true)}
                aria-label="Powered by Modern Web Technologies: HTML5, CSS3, JavaScript, PHP, React.js, Express.js, MySQL, PostgreSQL"
              >
                <source src="/assets/technology-showcase.mp4" type="video/mp4" />
              </video>
            ) : (
              <img
                src="/assets/technology-showcase-poster.webp"
                alt="Powered by Modern Web Technologies"
              />
            )}
          </div>

          {/* Compact 8-Technology Strip */}
          <div className="auth-tech-strip" aria-label="Supported Programming Technologies">
            {techStrip.map((t) => {
              const Icon = t.icon;
              return (
                <span key={t.name} className="auth-tech-chip">
                  <Icon size={13} color="#2563eb" />
                  {t.name}
                </span>
              );
            })}
          </div>

          {/* Platform Highlights */}
          <div className="auth-highlights-grid">
            <div className="auth-highlight-item"><Shield size={16} color="#2563eb" /> Secure Online Examinations</div>
            <div className="auth-highlight-item"><CheckCircle2 size={16} color="#2563eb" /> Automated Evaluation</div>
            <div className="auth-highlight-item"><BarChart3 size={16} color="#7c3aed" /> Real-Time Performance Analysis</div>
            <div className="auth-highlight-item"><Award size={16} color="#7c3aed" /> Verified Certificates</div>
          </div>
        </section>

        {/* RIGHT SECTION – 3D FLIP AUTHENTICATION CARD */}
        <section className="liquid-flip-scene" aria-label="Authentication Card">
          <div className={`liquid-flip-card ${isFlipped ? 'is-flipped' : ''}`}>
            {/* FRONT FACE – SIGN IN */}
            <div className="liquid-face liquid-face-front">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                <RSRBrandLogo height={30} maxWidth={165} />
                <span className="badge badge-purple">Student &amp; Faculty Portal</span>
              </div>

              <h2 style={{ margin: '0 0 4px', fontSize: 22, fontWeight: 800, color: '#0f172a' }}>Welcome Back!</h2>
              <p style={{ margin: '0 0 18px', fontSize: 13.5, color: '#475569' }}>
                Continue your programming learning journey.
              </p>

              {error && !isFlipped && !showResetModal && (
                <div className="badge badge-red" style={{ width: '100%', padding: '10px 12px', borderRadius: 10, marginBottom: 12 }}>{error}</div>
              )}
              {message && !isFlipped && !showResetModal && (
                <div className="badge badge-green" style={{ width: '100%', padding: '10px 12px', borderRadius: 10, marginBottom: 12 }}>{message}</div>
              )}

              <form onSubmit={handleLogin}>
                <div className="field">
                  <label htmlFor="login-email">Email Address</label>
                  <input
                    id="login-email"
                    className="input"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@institution.edu"
                  />
                </div>

                <div className="field">
                  <label htmlFor="login-password">Password</label>
                  <div style={{ position: 'relative' }}>
                    <input
                      id="login-password"
                      className="input"
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      style={{ paddingRight: 42 }}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((s) => !s)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: '#64748b' }}
                    >
                      {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                    </button>
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, fontSize: 13 }}>
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, cursor: 'pointer', color: '#334155' }}>
                    <input type="checkbox" checked={rememberMe} onChange={(e) => setRememberMe(e.target.checked)} />
                    Remember Me
                  </label>
                  <button
                    type="button"
                    onClick={() => { setError(''); setMessage(''); setResetEmail(email); setShowResetModal(true); }}
                    style={{ background: 'none', border: 'none', color: '#2563eb', fontWeight: 600, cursor: 'pointer', fontSize: 13 }}
                  >
                    Forgot Password?
                  </button>
                </div>

                <LiquidButton type="submit" variant="primary" loading={busy} style={{ width: '100%', marginBottom: 12 }}>
                  <Shield size={16} /> Sign In to Platform
                </LiquidButton>

                <LiquidButton
                  type="button"
                  variant="glass"
                  style={{ width: '100%' }}
                  onClick={() => { setError(''); setMessage(''); setIsFlipped(true); }}
                >
                  <UserPlus size={16} /> Student Register
                </LiquidButton>
              </form>

              {import.meta.env.DEV && (
                <div style={{ marginTop: 18, paddingTop: 14, borderTop: '1px solid #e2e8f0' }}>
                  <div style={{ fontSize: 11, fontWeight: 700, color: '#64748b', marginBottom: 8 }}>
                    DEV DEMO SHORTCUTS (Password@123)
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {demoAccounts.map((acc) => (
                      <LiquidButton
                        key={acc.email}
                        variant="glass"
                        size="sm"
                        onClick={() => { setEmail(acc.email); setPassword('Password@123'); }}
                      >
                        {acc.label}
                      </LiquidButton>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* BACK FACE – STUDENT REGISTRATION */}
            <div className="liquid-face liquid-face-back">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <RSRBrandLogo height={28} maxWidth={155} />
                <LiquidButton variant="glass" size="sm" onClick={() => { setError(''); setIsFlipped(false); }}>
                  <Lock size={13} /> Sign In
                </LiquidButton>
              </div>

              <h2 style={{ margin: '0 0 2px', fontSize: 20, fontWeight: 800, color: '#0f172a' }}>Create Your Account</h2>
              <p style={{ margin: '0 0 14px', fontSize: 13, color: '#475569' }}>
                Join the programming assessment platform.
              </p>

              {error && isFlipped && (
                <div className="badge badge-red" style={{ width: '100%', padding: '8px 12px', borderRadius: 10, marginBottom: 10 }}>{error}</div>
              )}

              <form onSubmit={handleRegister}>
                <div className="form-grid" style={{ gap: 10 }}>
                  <div className="field" style={{ marginBottom: 4 }}>
                    <label htmlFor="reg-name">Student Full Name</label>
                    <input id="reg-name" className="input" required value={fullName} onChange={(e) => setFullName(e.target.value)} />
                  </div>
                  <div className="field" style={{ marginBottom: 4 }}>
                    <label htmlFor="reg-num">Student ID</label>
                    <input id="reg-num" className="input" required value={regNumber} onChange={(e) => setRegNumber(e.target.value)} placeholder="DSATM26CS001" />
                  </div>
                  <div className="field" style={{ marginBottom: 4 }}>
                    <label htmlFor="reg-email">Email Address</label>
                    <input id="reg-email" className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
                  </div>
                  <div className="field" style={{ marginBottom: 4 }}>
                    <label htmlFor="reg-phone">Mobile Number</label>
                    <input id="reg-phone" className="input" type="tel" required value={phone} onChange={(e) => setPhone(e.target.value)} />
                  </div>
                  <div className="field" style={{ marginBottom: 4 }}>
                    <label htmlFor="reg-inst">Institution</label>
                    <select id="reg-inst" className="select" value={institutionId} onChange={(e) => setInstitutionId(e.target.value)}>
                      {institutions.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
                    </select>
                  </div>
                  <div className="field" style={{ marginBottom: 4 }}>
                    <label htmlFor="reg-dept">Department</label>
                    <select id="reg-dept" className="select" value={departmentId} onChange={(e) => setDepartmentId(e.target.value)}>
                      {filteredDepts.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                    </select>
                  </div>
                  <div className="field" style={{ marginBottom: 4 }}>
                    <label htmlFor="reg-course">Course</label>
                    <input id="reg-course" className="input" required value={course} onChange={(e) => setCourse(e.target.value)} />
                  </div>
                  <div className="field" style={{ marginBottom: 4 }}>
                    <label htmlFor="reg-year">Academic Year</label>
                    <input id="reg-year" className="input" required value={academicYear} onChange={(e) => setAcademicYear(e.target.value)} />
                  </div>
                  <div className="field" style={{ marginBottom: 4 }}>
                    <label htmlFor="reg-pass">Password (min 8 chars)</label>
                    <input id="reg-pass" className="input" type={showPassword ? 'text' : 'password'} minLength={8} required value={password} onChange={(e) => setPassword(e.target.value)} />
                  </div>
                  <div className="field" style={{ marginBottom: 4 }}>
                    <label htmlFor="reg-cpass">Confirm Password</label>
                    <input id="reg-cpass" className="input" type={showPassword ? 'text' : 'password'} minLength={8} required value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />
                  </div>
                </div>

                {password && (
                  <div style={{ margin: '6px 0 10px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, fontWeight: 700, color: strength.color }}>
                      <span>Password Strength</span>
                      <span>{strength.label}</span>
                    </div>
                    <div className="strength-track">
                      <div className="strength-fill" style={{ width: `${strength.pct}%`, background: strength.color }} />
                    </div>
                  </div>
                )}

                <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, margin: '8px 0 14px', fontSize: 12.5 }}>
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                    <input type="checkbox" checked={acceptTerms} onChange={(e) => setAcceptTerms(e.target.checked)} />
                    <span>I accept the Terms &amp; Conditions</span>
                  </label>
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                    <input type="checkbox" checked={showPassword} onChange={(e) => setShowPassword(e.target.checked)} />
                    <span>Show passwords</span>
                  </label>
                </div>

                <LiquidButton type="submit" variant="primary" loading={busy} style={{ width: '100%', marginBottom: 10 }}>
                  <UserPlus size={16} /> Register Account
                </LiquidButton>

                <div style={{ textAlign: 'center', fontSize: 13 }}>
                  Already have an account?{' '}
                  <button
                    type="button"
                    onClick={() => { setError(''); setIsFlipped(false); }}
                    style={{ background: 'none', border: 'none', color: '#2563eb', fontWeight: 700, cursor: 'pointer' }}
                  >
                    Sign In
                  </button>
                </div>
              </form>
            </div>
          </div>
        </section>
      </main>

      {/* Elegant Footer */}
      <footer className="auth-footer">
        <div className="auth-footer-inner">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <RSRBrandLogo height={24} maxWidth={135} />
            <span>
              <strong>RSR TECHNOLOGIES</strong> &bull; DAYANANDA SAGAR ACADEMY OF TECHNOLOGY AND MANAGEMENT &bull; RSR TECH EXAM – Intelligent Programming Assessment Platform
            </span>
          </div>
          <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
            <Link to="/" style={{ fontWeight: 600 }}>Home</Link>
            <button type="button" onClick={() => setLegalModal('contact')} style={{ background: 'none', border: 'none', color: '#2563eb', cursor: 'pointer', fontWeight: 600 }}>Contact</button>
            <button type="button" onClick={() => setLegalModal('privacy')} style={{ background: 'none', border: 'none', color: '#2563eb', cursor: 'pointer', fontWeight: 600 }}>Privacy Policy</button>
            <button type="button" onClick={() => setLegalModal('terms')} style={{ background: 'none', border: 'none', color: '#2563eb', cursor: 'pointer', fontWeight: 600 }}>Terms and Conditions</button>
            <Link to="/verify-certificate" style={{ fontWeight: 600 }}>Certificate Verification</Link>
          </div>
        </div>
      </footer>

      {/* Password Reset Modal */}
      {showResetModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.55)', backdropFilter: 'blur(6px)', display: 'grid', placeItems: 'center', zIndex: 60, padding: 16 }}>
          <div className="liquid-face" style={{ maxWidth: 440, width: '100%' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h3 style={{ margin: 0, fontSize: 19, fontWeight: 800 }}>Reset Password</h3>
              <LiquidButton variant="glass" size="sm" onClick={() => setShowResetModal(false)}>Close</LiquidButton>
            </div>

            {error && <div className="badge badge-red" style={{ width: '100%', padding: '8px 12px', borderRadius: 8, marginBottom: 12 }}>{error}</div>}
            {message && <div className="badge badge-green" style={{ width: '100%', padding: '8px 12px', borderRadius: 8, marginBottom: 12 }}>{message}</div>}

            <form onSubmit={handleForgotSubmit}>
              <div className="field">
                <label htmlFor="rst-email">Registered Email Address</label>
                <input id="rst-email" className="input" type="email" required value={resetEmail} onChange={(e) => setResetEmail(e.target.value)} />
              </div>
              <div className="field">
                <label htmlFor="rst-token">Reset Token (leave blank to request token)</label>
                <input id="rst-token" className="input" value={resetToken} onChange={(e) => setResetToken(e.target.value)} />
              </div>
              {resetToken && (
                <>
                  <div className="field">
                    <label htmlFor="rst-new">New Password</label>
                    <input id="rst-new" className="input" type="password" minLength={8} required value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
                  </div>
                  <div className="field">
                    <label htmlFor="rst-cnew">Confirm New Password</label>
                    <input id="rst-cnew" className="input" type="password" minLength={8} required value={confirmNewPassword} onChange={(e) => setConfirmNewPassword(e.target.value)} />
                  </div>
                </>
              )}
              <LiquidButton type="submit" variant="primary" loading={busy} style={{ width: '100%' }}>
                <KeyRound size={15} /> {resetToken ? 'Reset Password' : 'Request Reset Token'}
              </LiquidButton>
            </form>
          </div>
        </div>
      )}

      {/* Legal / Contact Modal */}
      {legalModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.55)', backdropFilter: 'blur(6px)', display: 'grid', placeItems: 'center', zIndex: 60, padding: 16 }}>
          <div className="liquid-face" style={{ maxWidth: 480, width: '100%' }}>
            <h3 style={{ margin: '0 0 10px', fontSize: 19, fontWeight: 800 }}>
              {legalModal === 'privacy' ? 'Privacy Policy' : legalModal === 'terms' ? 'Terms and Conditions' : 'Institutional Contact'}
            </h3>
            <p style={{ fontSize: 14, color: '#334155', lineHeight: 1.6 }}>
              {legalModal === 'privacy' && 'Student registration, examination attempts, and certificate records are stored securely solely for academic assessment and institutional reporting.'}
              {legalModal === 'terms' && 'All examinations are monitored and evaluated server-side. Unauthorized sharing of credentials or tampering with exam sessions is prohibited.'}
              {legalModal === 'contact' && (primaryInst
                ? `${primaryInst.name} • Email: ${primaryInst.email}${primaryInst.phone ? ` • Phone: ${primaryInst.phone}` : ''}${primaryInst.address ? ` • ${primaryInst.address}` : ''}`
                : 'Contact your institution examination administrator.')}
            </p>
            <LiquidButton variant="primary" size="sm" onClick={() => setLegalModal(null)}>Close</LiquidButton>
          </div>
        </div>
      )}
    </div>
  );
}
