import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Award,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Play,
  RotateCcw,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import { apiRequest } from '../services/api';
import { useAuth } from '../context/AuthContext';
import {
  DashboardStatCard,
  EmptyState,
  GradientButton,
  LoadingState,
  PageHeader,
  SecondaryButton,
  SectionHeader,
  StatusBadge,
} from '../components/EnterpriseUI';

export default function StudentDashboardPage() {
  const { user } = useAuth();
  const [exams, setExams] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedExam, setSelectedExam] = useState(null);
  const [acceptedInstructions, setAcceptedInstructions] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    Promise.all([apiRequest('/student/exams'), apiRequest('/analytics/student')])
      .then(([exRes, anRes]) => {
        setExams(exRes.exams || []);
        setAnalytics(anRes);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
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

  if (loading) return <LoadingState rows={5} label="Loading student portal..." />;

  return (
    <>
      <PageHeader
        eyebrow="DSATM • STUDENT ASSESSMENT PORTAL"
        title={`Welcome, ${user?.full_name || 'Student'}`}
        subtitle="Access your assigned programming examinations, review rules, track real-time performance, and download verified certificates."
      />

      {error && (
        <div className="alert alert-danger" role="alert">
          {error}
        </div>
      )}

      {analytics?.summary && (
        <section className="grid-kpi" aria-label="Student performance summary">
          <DashboardStatCard
            label="Exams Completed"
            value={analytics.summary.total_exams}
            icon={ClipboardCheck}
            tone="blue"
            hint="Submitted assessments"
          />
          <DashboardStatCard
            label="Exams Passed"
            value={analytics.summary.passed_exams}
            icon={CheckCircle2}
            tone="emerald"
            hint="Qualified for certification"
          />
          <DashboardStatCard
            label="Average Score"
            value={`${analytics.summary.avg_percentage}%`}
            icon={TrendingUp}
            tone="purple"
            hint="Cumulative accuracy"
          />
          <DashboardStatCard
            label="Best Score"
            value={`${analytics.summary.best_percentage}%`}
            icon={Award}
            tone="amber"
            hint="Highest recorded attempt"
          />
        </section>
      )}

      <section>
        <SectionHeader
          title="Assigned & Available Examinations"
          subtitle="Select an active examination to review instructions or resume an in-progress session."
        />

        {exams.length === 0 ? (
          <EmptyState
            icon={ClipboardCheck}
            title="No Examinations Assigned Yet"
            description="Once your institution administrator or mentor assigns an examination to your batch, it will appear here."
          />
        ) : (
          <div className="grid-2">
            {exams.map((ex) => {
              const attemptsLeft = ex.attempt_limit - ex.attempts_used;
              return (
                <article
                  className="card"
                  key={ex.id}
                  style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 16 }}
                >
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        <StatusBadge variant="info">{ex.category_name}</StatusBadge>
                        {ex.is_master_exam ? (
                          <StatusBadge variant="purple">
                            <ShieldCheck size={13} /> Controlled Assessment
                          </StatusBadge>
                        ) : null}
                        {ex.is_practice ? <StatusBadge variant="warning">Practice</StatusBadge> : null}
                      </div>
                      <StatusBadge variant="neutral">
                        <Clock size={13} /> {ex.duration_minutes} mins
                      </StatusBadge>
                    </div>

                    <h3 className="heading-section" style={{ marginTop: 14 }}>
                      {ex.title}
                    </h3>
                    <p className="text-body" style={{ margin: '8px 0 0' }}>
                      {ex.description}
                    </p>
                  </div>

                  <div>
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(3, 1fr)',
                        gap: 10,
                        padding: '12px 14px',
                        borderRadius: 12,
                        background: 'var(--bg-page)',
                        border: '1px solid var(--border-light)',
                        marginBottom: 16,
                        fontSize: 14,
                      }}
                    >
                      <div>
                        <div style={{ color: 'var(--text-muted)', fontSize: 12.5 }}>Questions</div>
                        <strong style={{ color: 'var(--text-primary)' }}>{ex.total_questions}</strong>
                      </div>
                      <div>
                        <div style={{ color: 'var(--text-muted)', fontSize: 12.5 }}>Total Marks</div>
                        <strong style={{ color: 'var(--text-primary)' }}>{ex.total_marks}</strong>
                      </div>
                      <div>
                        <div style={{ color: 'var(--text-muted)', fontSize: 12.5 }}>Attempts</div>
                        <strong style={{ color: 'var(--text-primary)' }}>
                          {ex.attempts_used} / {ex.attempt_limit}
                        </strong>
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                      {ex.active_attempt_id ? (
                        <button
                          type="button"
                          className="btn btn-success btn-sm"
                          onClick={() => navigate(`/student/exam-session/${ex.active_attempt_id}`)}
                        >
                          <RotateCcw size={15} /> Resume Interrupted Exam
                        </button>
                      ) : (
                        <GradientButton
                          size="sm"
                          disabled={attemptsLeft <= 0}
                          onClick={() => {
                            if (ex.is_master_exam) navigate(`/student/controlled-exam/${ex.id}`);
                            else {
                              setSelectedExam(ex);
                              setAcceptedInstructions(false);
                            }
                          }}
                        >
                          <Play size={15} /> {attemptsLeft > 0 ? 'Start Examination' : 'Attempt Limit Reached'}
                        </GradientButton>
                      )}

                      {ex.latest_completed_attempt_id && (
                        <SecondaryButton
                          size="sm"
                          onClick={() => navigate(`/student/results/${ex.latest_completed_attempt_id}`)}
                        >
                          <Award size={15} /> View Latest Result
                        </SecondaryButton>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {selectedExam && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card">
            <h2 className="heading-section" style={{ marginBottom: 12 }}>
              {selectedExam.title} — Instructions
            </h2>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
              <StatusBadge variant="info">Duration: {selectedExam.duration_minutes} mins</StatusBadge>
              <StatusBadge variant="purple">Questions: {selectedExam.total_questions}</StatusBadge>
              <StatusBadge variant="success">Max Marks: {selectedExam.total_marks}</StatusBadge>
              <StatusBadge variant="warning">Passing: {selectedExam.passing_marks}</StatusBadge>
            </div>
            <pre
              style={{
                background: 'var(--bg-page)',
                border: '1px solid var(--border-light)',
                padding: 16,
                borderRadius: 12,
                whiteSpace: 'pre-wrap',
                fontFamily: 'inherit',
                fontSize: 14.5,
                lineHeight: 1.6,
                margin: '0 0 16px',
              }}
            >
              {selectedExam.instructions || 'Read every question carefully. Answers auto-save automatically.'}
            </pre>
            <label
              style={{
                display: 'flex',
                gap: 10,
                alignItems: 'center',
                fontSize: 14.5,
                fontWeight: 500,
                marginBottom: 18,
                cursor: 'pointer',
              }}
            >
              <input
                type="checkbox"
                checked={acceptedInstructions}
                onChange={(e) => setAcceptedInstructions(e.target.checked)}
              />
              <span>I have read and accept the examination instructions.</span>
            </label>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12 }}>
              <SecondaryButton size="sm" onClick={() => setSelectedExam(null)}>
                Cancel
              </SecondaryButton>
              <GradientButton
                size="sm"
                disabled={!acceptedInstructions}
                onClick={() => startExam(selectedExam.id)}
              >
                <Play size={15} /> Begin Examination
              </GradientButton>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
