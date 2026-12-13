import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Play, RotateCcw, Award, Clock } from 'lucide-react';
import { apiRequest } from '../services/api';

export default function StudentDashboardPage() {
  const [exams, setExams] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [selectedExam, setSelectedExam] = useState(null);
  const [acceptedInstructions, setAcceptedInstructions] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    Promise.all([
      apiRequest('/student/exams'),
      apiRequest('/analytics/student'),
    ])
      .then(([exRes, anRes]) => {
        setExams(exRes.exams || []);
        setAnalytics(anRes);
      })
      .catch((err) => setError(err.message));
  }, []);

  async function startExam(examId) {
    try {
      const data = await apiRequest('/attempts/start', {
        method: 'POST',
        body: { examination_id: examId },
      });
      navigate(`/student/exam-session/${data.attempt.id}`);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div>
      <div className="card-header">
        <div>
          <h1 style={{ margin: 0, fontSize: 24, fontWeight: 800 }}>Student Assessment Portal</h1>
          <p style={{ margin: '4px 0 0', color: 'var(--text-secondary)', fontSize: 14 }}>
            Assigned programming examinations, practice tests, and real-time progress
          </p>
        </div>
      </div>

      {error && <div className="badge badge-red" style={{ marginBottom: 14, padding: '8px 14px' }}>{error}</div>}

      {analytics?.summary && (
        <div className="grid-kpi">
          <div className="kpi-card"><div className="kpi-label">Exams Completed</div><div className="kpi-value">{analytics.summary.total_exams}</div></div>
          <div className="kpi-card"><div className="kpi-label">Exams Passed</div><div className="kpi-value">{analytics.summary.passed_exams}</div></div>
          <div className="kpi-card"><div className="kpi-label">Average Score</div><div className="kpi-value">{analytics.summary.avg_percentage}%</div></div>
          <div className="kpi-card"><div className="kpi-label">Best Score</div><div className="kpi-value">{analytics.summary.best_percentage}%</div></div>
        </div>
      )}

      <div className="grid-2">
        {exams.map((ex) => {
          const attemptsLeft = ex.attempt_limit - ex.attempts_used;
          return (
            <article className="card" key={ex.id}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                <div>
                  <span className="badge badge-blue">{ex.category_name}</span>
                  {ex.is_practice ? <span className="badge badge-amber" style={{ marginLeft: 8 }}>Practice</span> : null}
                </div>
                <span className="badge badge-gray"><Clock size={12} style={{ marginRight: 4 }} /> {ex.duration_minutes} mins</span>
              </div>

              <h3 style={{ margin: '12px 0 6px', fontSize: 18 }}>{ex.title}</h3>
              <p style={{ margin: '0 0 14px', fontSize: 13.5, color: 'var(--text-secondary)' }}>{ex.description}</p>

              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, color: 'var(--text-muted)', marginBottom: 16 }}>
                <span>Questions: <strong>{ex.total_questions}</strong></span>
                <span>Total Marks: <strong>{ex.total_marks}</strong></span>
                <span>Attempts: <strong>{ex.attempts_used} / {ex.attempt_limit}</strong></span>
              </div>

              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                {ex.active_attempt_id ? (
                  <button className="btn btn-warning btn-sm" onClick={() => navigate(`/student/exam-session/${ex.active_attempt_id}`)}>
                    <RotateCcw size={15} /> Resume Interrupted Exam
                  </button>
                ) : (
                  <button
                    className="btn btn-primary btn-sm"
                    disabled={attemptsLeft <= 0}
                    onClick={() => {
                      if (ex.is_master_exam) navigate(`/student/controlled-exam/${ex.id}`);
                      else { setSelectedExam(ex); setAcceptedInstructions(false); }
                    }}
                  >
                    <Play size={15} /> {attemptsLeft > 0 ? 'Start Examination' : 'Attempt Limit Reached'}
                  </button>
                )}

                {ex.latest_completed_attempt_id && (
                  <button className="btn btn-secondary btn-sm" onClick={() => navigate(`/student/results/${ex.latest_completed_attempt_id}`)}>
                    <Award size={15} /> View Latest Result
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>

      {selectedExam && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.55)', display: 'grid', placeItems: 'center', zIndex: 60, padding: 16 }}>
          <div className="card" style={{ maxWidth: 560, width: '100%' }}>
            <h2 style={{ margin: '0 0 8px', fontSize: 20 }}>{selectedExam.title} — Instructions</h2>
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', fontSize: 13, marginBottom: 12 }}>
              <span className="badge badge-blue">Duration: {selectedExam.duration_minutes} mins</span>
              <span className="badge badge-purple">Questions: {selectedExam.total_questions}</span>
              <span className="badge badge-green">Max Marks: {selectedExam.total_marks}</span>
              <span className="badge badge-amber">Passing: {selectedExam.passing_marks}</span>
            </div>
            <pre style={{ background: 'var(--bg-subtle)', padding: 14, borderRadius: 8, whiteSpace: 'pre-wrap', fontFamily: 'inherit', fontSize: 13.5, margin: '0 0 14px' }}>
              {selectedExam.instructions || 'Read every question carefully. Answers auto-save automatically.'}
            </pre>
            <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13.5, marginBottom: 16, cursor: 'pointer' }}>
              <input type="checkbox" checked={acceptedInstructions} onChange={(e) => setAcceptedInstructions(e.target.checked)} />
              <span>I have read and accept the examination instructions.</span>
            </label>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button className="btn btn-secondary btn-sm" onClick={() => setSelectedExam(null)}>Cancel</button>
              <button className="btn btn-primary btn-sm" disabled={!acceptedInstructions} onClick={() => startExam(selectedExam.id)}>
                <Play size={14} /> Begin Examination
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
