import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eraser,
  Flag,
} from 'lucide-react';
import { apiRequest } from '../services/api';
import { useAuth } from '../context/AuthContext';
import RSRBrandLogo from '../components/RSRBrandLogo';
import {
  ConfirmationDialog,
  GradientButton,
  LoadingState,
  SecondaryButton,
  StatusBadge,
} from '../components/EnterpriseUI';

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
  const [submitting, setSubmitting] = useState(false);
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
    setSubmitting(true);
    try {
      await apiRequest(`/attempts/${attemptId}/submit`, { method: 'POST' });
      navigate(`/student/results/${attemptId}`, { replace: true });
    } catch (err) {
      setError(err.message);
      setConfirmOpen(false);
      setSubmitting(false);
    }
  }, [attemptId, navigate]);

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

  useEffect(() => {
    if (!session) return undefined;
    const isMaster = session.attempt?.is_master_exam;

    const logViolation = (eventType) => {
      if (isMaster) {
        apiRequest('/controlled/violations', {
          method: 'POST',
          body: {
            examination_id: session.attempt.examination_id,
            attempt_id: Number(attemptId),
            event_type: eventType,
          },
        })
          .then((res) => {
            setViolationWarning(`Warning (${res.violation_count}): ${eventType.replace(/_/g, ' ')} recorded.`);
            if (res.auto_submitted) navigate(`/student/results/${attemptId}`, { replace: true });
          })
          .catch(() => {});
      } else {
        apiRequest(`/attempts/${attemptId}/activity`, {
          method: 'POST',
          body: { event_type: eventType },
        }).catch(() => {});
      }
    };

    const onVis = () => {
      if (document.hidden) logViolation('TAB_SWITCH');
    };
    const onFs = () => {
      if (isMaster && !document.fullscreenElement) logViolation('FULLSCREEN_EXIT');
    };
    const onBlur = () => {
      if (isMaster) logViolation('WINDOW_BLUR');
    };
    const onCopyPaste = (e) => {
      if (isMaster) {
        e.preventDefault();
        logViolation('CLIPBOARD_BLOCKED');
      }
    };
    const onCtx = (e) => {
      if (isMaster) e.preventDefault();
    };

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

  if (error) {
    return (
      <div style={{ padding: 28 }}>
        <div className="alert alert-danger" role="alert">
          {error}
        </div>
      </div>
    );
  }
  if (!session) {
    return (
      <div style={{ padding: 28, maxWidth: 960, margin: '0 auto' }}>
        <LoadingState rows={6} label="Loading secure examination environment..." />
      </div>
    );
  }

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
      ? prevIds.includes(optionId)
        ? prevIds.filter((id) => id !== optionId)
        : [...prevIds, optionId]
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
  const answeredCount = questions.filter((q) => (answers[q.id]?.selected_option_ids || []).length > 0).length;

  return (
    <div className="exam-shell">
      <header className="exam-topbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, minWidth: 0 }}>
          <RSRBrandLogo compact size="sm" />
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <StatusBadge variant="info">{session.attempt.category_name}</StatusBadge>
              <span style={{ fontSize: 13.5, color: 'var(--text-secondary)', fontWeight: 600 }}>
                Candidate: {user?.full_name}
              </span>
            </div>
            <h1 style={{ fontSize: 19, fontWeight: 800, margin: '4px 0 0', color: 'var(--text-primary)' }}>
              {session.attempt.examination_title}
            </h1>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
          <div style={{ fontSize: 13.5, color: 'var(--text-secondary)', textAlign: 'right' }}>
            <div>
              Answered: <strong>{answeredCount}</strong> / {questions.length}
            </div>
            <div>
              Max Marks: <strong>{session.attempt.total_marks}</strong>
            </div>
          </div>

          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              padding: '10px 18px',
              borderRadius: 12,
              fontSize: 17,
              fontWeight: 800,
              fontFamily: 'var(--font-mono)',
              background: remainingSeconds <= 300 ? '#fee2e2' : '#eff6ff',
              color: remainingSeconds <= 300 ? '#b91c1c' : '#1d4ed8',
              border: `1.5px solid ${remainingSeconds <= 300 ? '#fca5a5' : '#bfdbfe'}`,
            }}
            aria-live="polite"
          >
            <Clock size={18} />
            <span>
              {mins}:{secs}
            </span>
          </div>

          <button type="button" className="btn btn-danger btn-sm" onClick={() => setConfirmOpen(true)}>
            Submit Exam
          </button>
        </div>
      </header>

      <div className="exam-layout">
        <section className="exam-question-card">
          {violationWarning && (
            <div className="alert alert-danger" style={{ marginBottom: 14 }}>
              <AlertTriangle size={18} />
              <span>{violationWarning}</span>
            </div>
          )}

          {remainingSeconds > 0 && remainingSeconds <= 900 && (
            <div
              className={`alert ${remainingSeconds <= 60 ? 'alert-danger' : 'alert-warning'}`}
              style={{ marginBottom: 14 }}
            >
              <Clock size={18} />
              <span>
                {remainingSeconds <= 60
                  ? 'Final Warning: Less than 1 minute remaining! Exam will auto-submit at 00:00.'
                  : remainingSeconds <= 300
                  ? 'Time Alert: Less than 5 minutes remaining.'
                  : 'Time Reminder: Less than 15 minutes remaining.'}
              </span>
            </div>
          )}

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 10,
              marginBottom: 16,
              paddingBottom: 12,
              borderBottom: '1px solid var(--border-light)',
            }}
          >
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <StatusBadge variant="purple">
                QUESTION {String(currentIndex + 1).padStart(2, '0')} / {questions.length}
              </StatusBadge>
              {currentQ.category_name && <StatusBadge variant="info">{currentQ.category_name}</StatusBadge>}
              <StatusBadge variant="neutral">
                {currentQ.difficulty} • {currentQ.marks} Mark
              </StatusBadge>
            </div>
            <span style={{ fontSize: 13.5, fontWeight: 600, color: saving ? 'var(--primary)' : 'var(--success)' }}>
              {saving ? 'Auto-saving...' : 'Answer Saved'}
            </span>
          </div>

          <h2 className="heading-section" style={{ marginBottom: 10 }}>
            {currentQ.title}
          </h2>
          <p style={{ fontSize: 16.5, lineHeight: 1.65, margin: '0 0 16px', whiteSpace: 'pre-wrap', color: 'var(--text-primary)' }}>
            {currentQ.statement}
          </p>

          {currentQ.code_snippet && (
            <pre className="code-block">
              <code>{currentQ.code_snippet}</code>
            </pre>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 18 }}>
            {currentQ.options.map((opt) => {
              const selected = (currentAns.selected_option_ids || []).includes(opt.id);
              return (
                <label key={opt.id} className={`option-card ${selected ? 'selected' : ''}`}>
                  <input
                    type={isMulti ? 'checkbox' : 'radio'}
                    name={`q_${currentQ.id}`}
                    checked={selected}
                    onChange={() => toggleOption(opt.id)}
                    style={{ marginTop: 4 }}
                  />
                  <span>
                    <strong style={{ marginRight: 6 }}>{opt.option_label}.</strong>
                    {opt.option_text}
                  </span>
                </label>
              );
            })}
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 12,
              marginTop: 24,
              paddingTop: 18,
              borderTop: '1px solid var(--border-light)',
            }}
          >
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <SecondaryButton
                size="sm"
                disabled={currentIndex === 0}
                onClick={() => goToQuestion(currentIndex - 1)}
              >
                <ChevronLeft size={16} /> Previous
              </SecondaryButton>
              <SecondaryButton size="sm" onClick={() => persistAnswer(currentQ.id, [], false)}>
                <Eraser size={16} /> Clear Answer
              </SecondaryButton>
              <SecondaryButton
                size="sm"
                onClick={() =>
                  persistAnswer(currentQ.id, currentAns.selected_option_ids || [], !currentAns.is_marked_review)
                }
              >
                <Flag size={16} /> {currentAns.is_marked_review ? 'Unmark Review' : 'Mark for Review'}
              </SecondaryButton>
            </div>

            <GradientButton
              size="sm"
              disabled={currentIndex === questions.length - 1}
              onClick={() => goToQuestion(currentIndex + 1)}
            >
              Save & Next <ChevronRight size={16} />
            </GradientButton>
          </div>
        </section>

        <aside className="card" style={{ padding: 20 }}>
          <h3 className="heading-card" style={{ marginBottom: 14 }}>
            Question Palette
          </h3>
          <div className="palette-grid" style={{ marginBottom: 18 }}>
            {questions.map((q, idx) => (
              <button
                key={q.id}
                type="button"
                className={`palette-btn ${getPaletteState(q.id)} ${idx === currentIndex ? 'current' : ''}`}
                onClick={() => goToQuestion(idx)}
              >
                {idx + 1}
              </button>
            ))}
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: 8,
              fontSize: 12.5,
              color: 'var(--text-secondary)',
              paddingTop: 14,
              borderTop: '1px solid var(--border-light)',
            }}
          >
            <div>🟢 Answered</div>
            <div>🟡 Marked Review</div>
            <div>🟣 Ans + Review</div>
            <div>🔴 Visited / Unanswered</div>
          </div>
        </aside>
      </div>

      <ConfirmationDialog
        open={confirmOpen}
        title="Submit Final Examination?"
        message={`You have answered ${answeredCount} out of ${questions.length} questions. Once submitted, you cannot change your answers.`}
        confirmLabel="Yes, Submit Examination"
        variant="danger"
        loading={submitting}
        onConfirm={handleSubmit}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}
