import React, { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Clock, Flag, ChevronLeft, ChevronRight, CheckCircle, Eraser, AlertTriangle } from 'lucide-react';
import { apiRequest } from '../services/api';
import { useAuth } from '../context/AuthContext';
import RSRBrandLogo from '../components/RSRBrandLogo';

export default function LiveExamPage() {
  const { attemptId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [session, setSession] = useState(null);
  const [answers, setAnswers] = useState({});
  const [visited, setVisited] = useState({});
  const [currentIndex, setCurrentIndex] = useState(0);
  const [remainingSeconds, setRemainingSeconds] = useState(0);
  const [saving, setSaving] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [violationWarning, setViolationWarning] = useState('');
  const [error, setError] = useState('');

  const loadSession = useCallback(async () => {
    try {
      const data = await apiRequest(`/attempts/${attemptId}`);
      if (data.attempt.status !== 'in_progress') {
        navigate(`/student/results/${attemptId}`, { replace: true });
        return;
      }
      setSession(data);
      setAnswers(data.answers || {});
      const v = {};
      Object.entries(data.answers || {}).forEach(([qId, a]) => {
        if (a.is_visited) v[qId] = true;
      });
      if (data.questions?.[0]) v[data.questions[0].id] = true;
      setVisited(v);
      setRemainingSeconds(data.attempt.remaining_seconds);
    } catch (err) {
      setError(err.message);
    }
  }, [attemptId, navigate]);

  useEffect(() => {
    loadSession();
  }, [loadSession]);

  const handleSubmit = useCallback(async () => {
    try {
      await apiRequest(`/attempts/${attemptId}/submit`, { method: 'POST' });
      navigate(`/student/results/${attemptId}`, { replace: true });
    } catch (err) {
      setError(err.message);
      setConfirmOpen(false);
    }
  }, [attemptId, navigate]);

  // Countdown timer synced with server remaining_seconds
  useEffect(() => {
    if (!session) return undefined;
    const timer = setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          handleSubmit();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [session, handleSubmit]);

  // Track visibility, fullscreen exit, focus loss & clipboard rules for controlled exams
  useEffect(() => {
    if (!session) return undefined;
    const isMaster = session.attempt?.is_master_exam;

    const logViolation = (eventType) => {
      if (isMaster) {
        apiRequest('/controlled/violations', {
          method: 'POST',
          body: { examination_id: session.attempt.examination_id, attempt_id: Number(attemptId), event_type: eventType },
        }).then((res) => {
          setViolationWarning(`Warning (${res.violation_count}): ${eventType.replace(/_/g, ' ')} recorded.`);
          if (res.auto_submitted) navigate(`/student/results/${attemptId}`, { replace: true });
        }).catch(() => {});
      } else {
        apiRequest(`/attempts/${attemptId}/activity`, { method: 'POST', body: { event_type: eventType } }).catch(() => {});
      }
    };

    const onVis = () => { if (document.hidden) logViolation('TAB_SWITCH'); };
    const onFs = () => { if (isMaster && !document.fullscreenElement) logViolation('FULLSCREEN_EXIT'); };
    const onBlur = () => { if (isMaster) logViolation('WINDOW_BLUR'); };
    const onCopyPaste = (e) => { if (isMaster) { e.preventDefault(); logViolation('CLIPBOARD_BLOCKED'); } };
    const onCtx = (e) => { if (isMaster) e.preventDefault(); };

    document.addEventListener('visibilitychange', onVis);
    document.addEventListener('fullscreenchange', onFs);
    window.addEventListener('blur', onBlur);
    document.addEventListener('copy', onCopyPaste);
    document.addEventListener('paste', onCopyPaste);
    document.addEventListener('contextmenu', onCtx);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      document.removeEventListener('fullscreenchange', onFs);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('copy', onCopyPaste);
      document.removeEventListener('paste', onCopyPaste);
      document.removeEventListener('contextmenu', onCtx);
    };
  }, [attemptId, session, navigate]);

  if (error) return <div className="card badge-red" style={{ margin: 24 }}>{error}</div>;
  if (!session) return <div className="card" style={{ margin: 24 }}>Loading secure examination environment...</div>;

  const questions = session.questions || [];
  const currentQ = questions[currentIndex];
  const currentAns = answers[currentQ.id] || { selected_option_ids: [], is_marked_review: false };
  const isMulti = currentQ.question_format === 'multiple_choice';

  async function persistAnswer(questionId, selectedIds, markedReview) {
    setSaving(true);
    setAnswers((prev) => ({
      ...prev,
      [questionId]: { selected_option_ids: selectedIds, is_marked_review: markedReview, is_visited: true },
    }));
    try {
      const res = await apiRequest(`/attempts/${attemptId}/answer`, {
        method: 'PUT',
        body: { question_id: questionId, selected_option_ids: selectedIds, is_marked_review: markedReview },
      });
      if (typeof res.remaining_seconds === 'number') {
        setRemainingSeconds(res.remaining_seconds);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  function toggleOption(optionId) {
    const prevIds = currentAns.selected_option_ids || [];
    const nextIds = isMulti
      ? (prevIds.includes(optionId) ? prevIds.filter((id) => id !== optionId) : [...prevIds, optionId])
      : [optionId];
    persistAnswer(currentQ.id, nextIds, currentAns.is_marked_review);
  }

  function goToQuestion(idx) {
    const targetQ = questions[idx];
    if (targetQ) setVisited((v) => ({ ...v, [targetQ.id]: true }));
    setCurrentIndex(idx);
  }

  function getPaletteState(qId) {
    const a = answers[qId];
    const hasAns = a && a.selected_option_ids && a.selected_option_ids.length > 0;
    const isMarked = a && a.is_marked_review;
    if (hasAns && isMarked) return 'answered_marked';
    if (isMarked) return 'marked_review';
    if (hasAns) return 'answered';
    if (visited[qId]) return 'not_answered';
    return 'not_visited';
  }

  const mins = String(Math.floor(remainingSeconds / 60)).padStart(2, '0');
  const secs = String(remainingSeconds % 60).padStart(2, '0');

  return (
    <div style={{ padding: 20, maxWidth: 1360, margin: '0 auto' }}>
      <header className="card" style={{ marginBottom: 18, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <RSRBrandLogo variant="compact" height={32} />
          <div>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <span className="badge badge-blue">{session.attempt.category_name}</span>
              <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>Student: {user?.full_name}</span>
            </div>
            <h1 style={{ margin: '6px 0 0', fontSize: 20, fontWeight: 800 }}>{session.attempt.examination_title}</h1>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <div style={{ textAlign: 'right', fontSize: 13 }}>
            <div>Total Questions: <strong>{questions.length}</strong></div>
            <div>Max Marks: <strong>{session.attempt.total_marks}</strong></div>
          </div>
          <div
            className="badge"
            style={{
              padding: '10px 16px', fontSize: 16, fontWeight: 800,
              background: remainingSeconds < 120 ? '#fee2e2' : '#eef2ff',
              color: remainingSeconds < 120 ? '#b91c1c' : '#312e81',
            }}
          >
            <Clock size={18} style={{ marginRight: 6 }} /> {mins}:{secs}
          </div>
          <button className="btn btn-danger" onClick={() => setConfirmOpen(true)}>Submit Exam</button>
        </div>
      </header>

      <div className="exam-layout">
        <section className="card">
          {violationWarning && (
            <div className="badge badge-red" style={{ width: '100%', padding: '8px 12px', borderRadius: 8, marginBottom: 12 }}>
              {violationWarning}
            </div>
          )}
          {remainingSeconds > 0 && remainingSeconds <= 900 && (
            <div
              className={`badge ${remainingSeconds <= 60 ? 'badge-red' : 'badge-amber'}`}
              style={{ width: '100%', padding: '8px 12px', borderRadius: 8, marginBottom: 12 }}
            >
              {remainingSeconds <= 60
                ? 'Final Warning: Less than 1 minute remaining! Exam will auto-submit at 00:00.'
                : remainingSeconds <= 300
                ? 'Time Alert: Less than 5 minutes remaining.'
                : 'Time Reminder: Less than 15 minutes remaining.'}
            </div>
          )}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 8 }}>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <span className="badge badge-purple">
                QUESTION {String(currentIndex + 1).padStart(2, '0')} / {questions.length}
              </span>
              {currentQ.category_name && <span className="badge badge-blue">{currentQ.category_name}</span>}
              <span className="badge badge-gray">{currentQ.difficulty} &bull; {currentQ.marks} Mark</span>
            </div>
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>{saving ? 'Auto-saving...' : 'Saved'}</span>
          </div>

          <h2 style={{ fontSize: 17, margin: '0 0 10px' }}>{currentQ.title}</h2>
          <p style={{ fontSize: 15, margin: '0 0 14px', whiteSpace: 'pre-wrap' }}>{currentQ.statement}</p>

          {currentQ.code_snippet && (
            <pre className="code-block"><code>{currentQ.code_snippet}</code></pre>
          )}

          <div style={{ marginTop: 16 }}>
            {currentQ.options.map((opt) => {
              const selected = (currentAns.selected_option_ids || []).includes(opt.id);
              return (
                <label key={opt.id} className={`option-card ${selected ? 'selected' : ''}`}>
                  <input
                    type={isMulti ? 'checkbox' : 'radio'}
                    name={`q_${currentQ.id}`}
                    checked={selected}
                    onChange={() => toggleOption(opt.id)}
                  />
                  <span><strong>{opt.option_label}.</strong> {opt.option_text}</span>
                </label>
              );
            })}
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, marginTop: 22, paddingTop: 16, borderTop: '1px solid var(--border-light)' }}>
            <div style={{ display: 'flex', gap: 8 }}>
              <button className="btn btn-secondary btn-sm" disabled={currentIndex === 0} onClick={() => goToQuestion(currentIndex - 1)}>
                <ChevronLeft size={15} /> Previous
              </button>
              <button className="btn btn-secondary btn-sm" onClick={() => persistAnswer(currentQ.id, [], false)}>
                <Eraser size={15} /> Clear Answer
              </button>
              <button
                className="btn btn-secondary btn-sm"
                onClick={() => persistAnswer(currentQ.id, currentAns.selected_option_ids || [], !currentAns.is_marked_review)}
              >
                <Flag size={15} /> {currentAns.is_marked_review ? 'Unmark Review' : 'Mark for Review'}
              </button>
            </div>

            <div style={{ display: 'flex', gap: 8 }}>
              <button
                className="btn btn-primary btn-sm"
                disabled={currentIndex === questions.length - 1}
                onClick={() => goToQuestion(currentIndex + 1)}
              >
                Save & Next <ChevronRight size={15} />
              </button>
            </div>
          </div>
        </section>

        <aside className="card">
          <h3 className="card-title" style={{ marginBottom: 14 }}>Question Palette</h3>
          <div className="palette-grid" style={{ marginBottom: 18 }}>
            {questions.map((q, idx) => (
              <button
                key={q.id}
                className={`palette-btn ${getPaletteState(q.id)} ${idx === currentIndex ? 'current' : ''}`}
                onClick={() => goToQuestion(idx)}
              >
                {idx + 1}
              </button>
            ))}
          </div>

          <div style={{ display: 'grid', gap: 6, fontSize: 12, color: 'var(--text-secondary)' }}>
            <div><span className="badge badge-green">Green</span> Answered</div>
            <div><span className="badge badge-red">Red</span> Not Answered (Visited)</div>
            <div><span className="badge badge-purple">Purple</span> Marked for Review</div>
            <div><span className="badge badge-blue">Blue</span> Answered &amp; Marked</div>
            <div><span className="badge badge-gray">Gray</span> Not Visited</div>
          </div>
        </aside>
      </div>

      {confirmOpen && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.55)', display: 'grid', placeItems: 'center', zIndex: 60 }}>
          <div className="card" style={{ maxWidth: 420, width: '90%' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
              <AlertTriangle color="#d97706" />
              <h3 className="card-title">Confirm Final Submission</h3>
            </div>
            <p style={{ fontSize: 14, color: 'var(--text-secondary)' }}>
              Once submitted, answers are locked and evaluated by the server. Are you sure you want to submit?
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 16 }}>
              <button className="btn btn-secondary btn-sm" onClick={() => setConfirmOpen(false)}>Continue Exam</button>
              <button className="btn btn-primary btn-sm" onClick={handleSubmit}><CheckCircle size={15} /> Submit Now</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
