import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Award, CheckCircle2, Clock, Target, XCircle } from 'lucide-react';
import { apiRequest } from '../services/api';
import {
  DashboardStatCard,
  LoadingState,
  PageHeader,
  SectionHeader,
  StatusBadge,
} from '../components/EnterpriseUI';

export default function ExamResultPage() {
  const { attemptId } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    apiRequest(`/attempts/${attemptId}`)
      .then(setData)
      .catch((err) => setError(err.message));
  }, [attemptId]);

  if (error) return <div className="alert alert-danger">{error}</div>;
  if (!data) return <LoadingState rows={5} label="Loading examination results..." />;

  const { attempt, questions, answers } = data;
  if (!attempt.instant_result) {
    return (
      <section className="card">
        <h2 className="heading-page">Examination Submitted</h2>
        <p className="text-body" style={{ margin: '10px 0 18px' }}>
          Your responses have been recorded. Results are scheduled to be published by your mentor or administrator.
        </p>
        <Link to="/student" className="btn btn-primary btn-sm">
          Back to Dashboard
        </Link>
      </section>
    );
  }

  const accuracy =
    attempt.attempted_count > 0
      ? ((attempt.correct_count / attempt.attempted_count) * 100).toFixed(1)
      : '0.0';

  return (
    <>
      <PageHeader
        eyebrow="EXAMINATION PERFORMANCE REPORT"
        title={attempt.examination_title}
        subtitle={`Category: ${attempt.category_name} • Status: ${attempt.status}`}
        actions={
          <Link to="/student/history" className="btn btn-secondary btn-sm">
            <ArrowLeft size={15} /> All Results
          </Link>
        }
      />

      <section className="grid-kpi">
        <DashboardStatCard
          label="Score"
          value={`${attempt.obtained_marks} / ${attempt.total_marks}`}
          icon={Award}
          tone="blue"
          hint={`${attempt.percentage}% overall`}
        />
        <DashboardStatCard
          label="Result Status"
          value={attempt.passed ? 'PASS' : 'FAIL'}
          icon={attempt.passed ? CheckCircle2 : XCircle}
          tone={attempt.passed ? 'emerald' : 'rose'}
          hint={`Passing threshold: ${attempt.passing_marks} marks`}
        />
        <DashboardStatCard
          label="Accuracy"
          value={`${accuracy}%`}
          icon={Target}
          tone="purple"
          hint={`${attempt.correct_count} / ${attempt.attempted_count} attempted`}
        />
        <DashboardStatCard
          label="Time Consumed"
          value={`${Math.ceil((attempt.time_consumed_seconds || 0) / 60)}m`}
          icon={Clock}
          tone="amber"
          hint={`${attempt.time_consumed_seconds || 0} seconds total`}
        />
      </section>

      {attempt.show_explanations && (
        <section className="card">
          <SectionHeader
            title="Detailed Question Review"
            subtitle="Review your submitted responses alongside official technical explanations."
          />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {questions.map((q, idx) => {
              const ans = answers[q.id] || {};
              return (
                <div
                  key={q.id}
                  style={{
                    padding: 18,
                    border: '1px solid var(--border-light)',
                    borderRadius: 12,
                    background: 'var(--bg-page)',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 10,
                      flexWrap: 'wrap',
                      marginBottom: 10,
                    }}
                  >
                    <strong style={{ fontSize: 16, color: 'var(--text-primary)' }}>
                      Q{idx + 1}. {q.title}
                    </strong>
                    {ans.is_correct ? (
                      <StatusBadge variant="success">
                        <CheckCircle2 size={14} /> Correct (+{ans.marks_awarded})
                      </StatusBadge>
                    ) : (
                      <StatusBadge variant="danger">
                        <XCircle size={14} /> Incorrect ({ans.marks_awarded || 0})
                      </StatusBadge>
                    )}
                  </div>
                  <p className="text-body" style={{ margin: '0 0 10px' }}>
                    {q.statement}
                  </p>
                  {q.code_snippet && (
                    <pre className="code-block">
                      <code>{q.code_snippet}</code>
                    </pre>
                  )}
                  <div style={{ fontSize: 14, color: 'var(--text-secondary)', marginTop: 8 }}>
                    <strong>Explanation:</strong> {q.explanation}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </>
  );
}
