import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Code2, Palette, Terminal, Server, Cpu, Layers, Database, HardDrive,
  ShieldCheck, Clock, BarChart3, Award, CheckCircle2, Compass, Lock,
  ArrowRight, Menu, X, GraduationCap, Mail, Phone, MapPin
} from 'lucide-react';
import { apiRequest } from '../services/api';
import { useAuth } from '../context/AuthContext';
import RSRBrandLogo from '../components/RSRBrandLogo';

const ICON_MAP = {
  HTML5: Code2,
  CSS3: Palette,
  JavaScript: Terminal,
  PHP: Server,
  'React.js': Cpu,
  'Express.js': Layers,
  MySQL: Database,
  PostgreSQL: HardDrive,
};

const FEATURES = [
  { icon: CheckCircle2, title: 'Online MCQ Examinations', desc: 'Structured multi-language programming assessments with rich code snippets.' },
  { icon: ShieldCheck, title: 'Automatic Evaluation', desc: 'Server-side grading with configurable negative marking and zero client trust.' },
  { icon: Clock, title: 'Real-Time Examination Timer', desc: 'Server-validated countdown with automatic submission on time expiration.' },
  { icon: Compass, title: 'Question Navigation', desc: 'Interactive question palette tracking visited, answered, and review-marked items.' },
  { icon: CheckCircle2, title: 'Instant Results', desc: 'Detailed scorecards, accuracy metrics, and question-wise explanations when permitted.' },
  { icon: BarChart3, title: 'Performance Analytics', desc: 'PostgreSQL-powered language, topic, and weak-area performance tracking.' },
  { icon: Award, title: 'Certificate Generation', desc: 'Automated verifiable certificates with unique verification IDs and PDF download.' },
  { icon: Lock, title: 'Secure Student Authentication', desc: 'JWT session security, bcrypt password hashing, and strict role-based access.' },
];

const WORKFLOW_STEPS = [
  'Register or Sign In',
  'Select Assigned Examination',
  'Read Examination Instructions',
  'Start Examination',
  'Submit Answers',
  'View Results',
  'Download Certificate, when eligible',
];

export default function HomePage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [portal, setPortal] = useState({ categories: [], published_exams: [], institutions: [] });
  const [menuOpen, setMenuOpen] = useState(false);
  const [legalModal, setLegalModal] = useState(null); // 'privacy' | 'terms'

  useEffect(() => {
    apiRequest('/public/portal-overview')
      .then((data) => setPortal(data))
      .catch(() => {});
  }, []);

  const primaryInst = portal.institutions?.[0];

  function goToDashboardOrLogin(mode = '') {
    if (user) {
      if (user.role === 'student') navigate('/student');
      else if (user.role === 'mentor') navigate('/mentor');
      else navigate('/admin');
    } else {
      navigate(mode ? `/login?mode=${mode}` : '/login');
    }
  }

  return (
    <div className="home-root" id="home">
      {/* Section A: Institutional Header */}
      <header className="home-nav">
        <div className="home-nav-inner">
          <a href="#home" className="home-brand">
            <RSRBrandLogo height={36} maxWidth={185} />
            <div style={{ borderLeft: '1px solid #cbd5e1', paddingLeft: 12 }}>
              <div style={{ fontWeight: 800, fontSize: 14, lineHeight: 1.2 }}>RSR TECH EXAM</div>
              <div style={{ fontSize: 11, color: '#475569', fontWeight: 700 }}>
                Dayananda Sagar Academy of Technology and Management (DSATM)
              </div>
            </div>
          </a>

          <nav className={`home-nav-links ${menuOpen ? 'open' : ''}`} aria-label="Homepage Navigation">
            <a href="#home" onClick={() => setMenuOpen(false)}>Home</a>
            <a href="#about" onClick={() => setMenuOpen(false)}>About</a>
            <a href="#categories" onClick={() => setMenuOpen(false)}>Programming Categories</a>
            <a href="#features" onClick={() => setMenuOpen(false)}>Examination Features</a>
            <Link to="/verify-certificate" onClick={() => setMenuOpen(false)}>Verify Certificate</Link>
            <a href="#contact" onClick={() => setMenuOpen(false)}>Contact</a>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => goToDashboardOrLogin()}
            >
              {user ? 'Open Dashboard' : 'Student Login'}
            </button>
          </nav>

          <button
            type="button"
            className="btn btn-secondary btn-sm home-mobile-toggle"
            onClick={() => setMenuOpen((o) => !o)}
            aria-label="Toggle Menu"
          >
            {menuOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </header>

      {/* Section B: Premium Hero Section */}
      <section className="home-hero">
        <div className="home-hero-grid">
          <div>
            <div className="home-hero-badge">
              <GraduationCap size={15} />
              <span>DAYANANDA SAGAR ACADEMY OF TECHNOLOGY AND MANAGEMENT</span>
            </div>
            <h1 className="home-hero-title">
              <span className="home-hero-gradient">RSR TECH EXAM</span>
            </h1>
            <p className="home-hero-sub">Intelligent Programming Assessment Platform</p>
            <p className="home-hero-tagline">
              &ldquo;Test Your Programming Knowledge. Evaluate Your Skills. Build Your Future.&rdquo;
            </p>

            <div className="home-hero-actions">
              <button type="button" className="btn btn-primary" onClick={() => goToDashboardOrLogin()}>
                {user ? 'Go to My Dashboard' : 'Student Login'} <ArrowRight size={16} />
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => goToDashboardOrLogin('register')}>
                Student Registration
              </button>
              <a href="#categories" className="btn btn-secondary">
                Explore Programming Categories
              </a>
              <Link to="/verify-certificate" className="btn btn-secondary">
                <Award size={16} /> Public Certificate Verification
              </Link>
            </div>
          </div>

          <div className="home-hero-visual" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', alignItems: 'stretch' }}>
            <img
              src="/assets/dsatm-campus-student.jpg"
              alt="Dayananda Sagar Academy of Technology and Management (DSATM) Campus and Programming Student"
              loading="eager"
              style={{ height: '100%', objectFit: 'cover', objectPosition: 'center top' }}
            />
            <div style={{ padding: 22, background: 'linear-gradient(145deg, #1d4ed8 0%, #5b21b6 100%)', color: '#fff', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <img src="/assets/dsatm-crest.png" alt="DSATM Crest" style={{ width: 46, height: 'auto', background: '#fff', borderRadius: 10, padding: 3 }} />
                <div style={{ fontSize: 12, fontWeight: 700, lineHeight: 1.3 }}>DSATM &times; RSR TECH</div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, margin: '14px 0' }}>
                {['HTML5', 'CSS3', 'JavaScript', 'PHP', 'React.js', 'Express.js', 'MySQL', 'PostgreSQL'].map((lang) => (
                  <div key={lang} style={{ background: 'rgba(255,255,255,0.14)', borderRadius: 8, padding: '7px 10px', fontSize: 12, fontWeight: 700 }}>
                    {lang}
                  </div>
                ))}
              </div>
              <div style={{ fontSize: 11.5, color: '#e0e7ff' }}>
                Server-Validated Timer &bull; Auto-Save &bull; Instant Analytics
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section C: Programming Categories (DB-Connected) */}
      <section className="home-section" id="categories">
        <div className="home-section-head">
          <h2>Programming Categories</h2>
          <p>
            Database-connected assessment tracks across eight core web, backend, and database technologies.
          </p>
        </div>

        <div className="home-grid-4">
          {portal.categories.map((cat) => {
            const Icon = ICON_MAP[cat.name] || Code2;
            const catExams = portal.published_exams.filter((e) => Number(e.category_id) === Number(cat.id));
            return (
              <article className="home-cat-card" key={cat.id}>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                    <div className="brand-logo" style={{ width: 42, height: 42, borderRadius: 10 }}>
                      <Icon size={20} />
                    </div>
                    <span className="badge badge-blue">{catExams.length} Published Exam{catExams.length === 1 ? '' : 's'}</span>
                  </div>
                  <h3 style={{ margin: '0 0 8px', fontSize: 18 }}>{cat.name}</h3>
                  <p style={{ margin: '0 0 12px', fontSize: 13.5, color: '#475569' }}>{cat.description}</p>
                  {catExams.length > 0 && (
                    <div style={{ fontSize: 12, color: '#334155', marginBottom: 14 }}>
                      <strong>Available:</strong> {catExams.slice(0, 2).map((e) => e.title).join(', ')}
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  style={{ width: '100%' }}
                  onClick={() => goToDashboardOrLogin()}
                >
                  Explore {cat.name} <ArrowRight size={14} />
                </button>
              </article>
            );
          })}
        </div>
      </section>

      {/* Section D: Examination Features */}
      <section className="home-section-alt" id="features">
        <div className="home-section">
          <div className="home-section-head">
            <h2>Enterprise Examination Features</h2>
            <p>Built for academic integrity, automated grading, and real-time analytics.</p>
          </div>
          <div className="home-grid-4">
            {FEATURES.map((f, idx) => {
              const Icon = f.icon;
              return (
                <div className="home-cat-card" key={idx}>
                  <div>
                    <div style={{ color: '#2563eb', marginBottom: 10 }}><Icon size={24} /></div>
                    <h3 style={{ margin: '0 0 8px', fontSize: 16 }}>{f.title}</h3>
                    <p style={{ margin: 0, fontSize: 13.5, color: '#475569' }}>{f.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Section E: Examination Workflow */}
      <section className="home-section">
        <div className="home-section-head">
          <h2>Student Examination Workflow</h2>
          <p>Seven structured steps from registration to verified digital certification.</p>
        </div>
        <div className="home-workflow-grid">
          {WORKFLOW_STEPS.map((step, i) => (
            <div className="home-step-card" key={i}>
              <div className="home-step-num">{i + 1}</div>
              <div style={{ fontSize: 13.5, fontWeight: 700, color: '#1e293b' }}>{step}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Section F: Institutional Information */}
      <section className="home-section-alt" id="about">
        <div className="home-section">
          <div className="grid-2">
            <div className="card">
              <h3 className="card-title" style={{ fontSize: 20, marginBottom: 10 }}>
                Dayananda Sagar Academy of Technology and Management
              </h3>
              <p style={{ color: '#475569', fontSize: 14.5, margin: 0 }}>
                Official institutional portal supporting structured programming assessments, faculty-guided
                batches, department-level evaluations, and verified skill certification for students.
              </p>
            </div>
            <div className="card">
              <h3 className="card-title" style={{ fontSize: 20, marginBottom: 10 }}>
                RSR Technology – Programming Assessment Platform
              </h3>
              <p style={{ color: '#475569', fontSize: 14.5, margin: 0 }}>
                Powered by Express.js, PHP 8.5, React.js, MySQL, and PostgreSQL to deliver secure,
                server-validated online MCQ examinations, question-bank management, and real-time analytics.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Section G: Footer */}
      <footer className="home-footer" id="contact">
        <div className="home-footer-grid">
          <div>
            <div style={{ background: '#ffffff', display: 'inline-block', padding: '6px 10px', borderRadius: 8, marginBottom: 12 }}>
              <RSRBrandLogo height={28} maxWidth={150} />
            </div>
            <h4>RSR TECH EXAM</h4>
            <p style={{ fontSize: 13.5, lineHeight: 1.6, margin: '0 0 12px' }}>
              Dayananda Sagar Academy of Technology and Management (DSATM)<br />
              Intelligent Programming Assessment Platform
            </p>
            {primaryInst && (
              <div style={{ fontSize: 13, color: '#94a3b8', display: 'grid', gap: 6 }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><Mail size={14} /> {primaryInst.email}</span>
                {primaryInst.phone && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><Phone size={14} /> {primaryInst.phone}</span>}
                {primaryInst.address && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><MapPin size={14} /> {primaryInst.address}</span>}
              </div>
            )}
          </div>

          <div>
            <h4>Quick Navigation</h4>
            <a href="#home">Home</a>
            <a href="#about">About</a>
            <a href="#categories">Programming Categories</a>
            <a href="#features">Examination Features</a>
            <Link to="/login">Student Login</Link>
            <Link to="/verify-certificate">Verify Certificate</Link>
          </div>

          <div>
            <h4>Programming Categories</h4>
            {portal.categories.map((c) => (
              <a key={c.id} href="#categories">{c.name}</a>
            ))}
          </div>

          <div>
            <h4>Legal &amp; Governance</h4>
            <button type="button" onClick={() => setLegalModal('privacy')}>Privacy Policy</button>
            <button type="button" onClick={() => setLegalModal('terms')}>Terms and Conditions</button>
          </div>
        </div>

        <div style={{ maxWidth: 1320, margin: '28px auto 0', paddingTop: 18, borderTop: '1px solid #1e293b', fontSize: 12.5, display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
          <span>&copy; {new Date().getFullYear()} RSR Technology &amp; DSATM. All rights reserved.</span>
          <span>Powered by RSR Technology | DSATM Programming Assessment Platform</span>
        </div>
      </footer>

      {legalModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.6)', display: 'grid', placeItems: 'center', zIndex: 60, padding: 16 }}>
          <div className="card" style={{ maxWidth: 540, width: '100%' }}>
            <h3 className="card-title" style={{ marginBottom: 10 }}>
              {legalModal === 'privacy' ? 'Privacy Policy' : 'Terms and Conditions'}
            </h3>
            <p style={{ fontSize: 14, color: '#475569' }}>
              {legalModal === 'privacy'
                ? 'Student registration, examination attempts, and certificate records are stored securely in encrypted databases solely for academic assessment and institutional reporting.'
                : 'All examinations are monitored and evaluated server-side. Unauthorized sharing of credentials, automated scraping, or tampering with exam sessions is strictly prohibited.'}
            </p>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setLegalModal(null)}>Close</button>
          </div>
        </div>
      )}
    </div>
  );
}
