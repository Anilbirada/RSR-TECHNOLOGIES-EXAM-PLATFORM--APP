import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { CheckCircle2, XCircle, ArrowLeft } from 'lucide-react';
import { apiRequest } from '../services/api';

export default function ExamResultPage() {
  const { attemptId } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    apiRequest(`/attempts/${attemptId}`)
      .then(setData)
      .catch((err) => setError(err.message));
  }, [attemptId]);

  if (error) return <div className="card badge-red">{error}</div>;
  if (!data) return <div className="card">Loading examination results...</div>;

  const { attempt, questions, answers } = data;
  if (!attempt.instant_result) {
    return (
      <div className="card">
        <h2>Examination Submitted</h2>
        <p>Your responses have been recorded. Results are scheduled to be published by your mentor/administrator.</p>
        <Link to="/student" className="btn btn-primary btn-sm">Back to Dashboard</Link>
      </div>
    );
  }

  const accuracy = attempt.attempted_count > 0
    ? ((attempt.correct_count / attempt.attempted_count) * 100).toFixed(1)
    : '0.0';

  return (
    <div>
      <div className="card-header">
        <div>
          <h1 style={{ margin: 0, fontSize: 24, fontWeight: 800 }}>Examination Result: {attempt.examination_title}</h1>
          <p style={{ margin: '4px 0 0', color: 'var(--text-secondary)', fontSize: 14 }}>
            Category: {attempt.category_name} &bull; Status: {attempt.status}
          </p>
        </div>
        <Link to="/student/history" className="btn btn-secondary btn-sm"><ArrowLeft size={15} /> All Results</Link>
      </div>

      <div className="grid-kpi">
        <div className="kpi-card"><div className="kpi-label">Score</div><div className="kpi-value">{attempt.obtained_marks} / {attempt.total_marks}</div><div className="kpi-sub">{attempt.percentage}%</div></div>
        <div className="kpi-card"><div className="kpi-label">Status</div><div className="kpi-value">{attempt.passed ? 'PASS' : 'FAIL'}</div><div className="kpi-sub">Pass Marks: {attempt.passing_marks}</div></div>
        <div className="kpi-card"><div className="kpi-label">Accuracy</div><div className="kpi-value">{accuracy}%</div><div className="kpi-sub">{attempt.correct_count} / {attempt.attempted_count} Attempted</div></div>
        <div className="kpi-card"><div className="kpi-label">Time Consumed</div><div className="kpi-value">{Math.ceil((attempt.time_consumed_seconds || 0) / 60)}m</div><div className="kpi-sub">{attempt.time_consumed_seconds}s</div></div>
      </div>

      {attempt.show_explanations && (
        <div className="card">
          <h3 className="card-title" style={{ marginBottom: 16 }}>Detailed Question Review</h3>
          {questions.map((q, idx) => {
            const ans = answers[q.id] || {};
            return (
              <div key={q.id} style={{ padding: 16, border: '1px solid var(--border-light)', borderRadius: 12, marginBottom: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <strong>Q{idx + 1}. {q.title}</strong>
                  {ans.is_correct ? (
                    <span className="badge badge-green"><CheckCircle2 size={14} style={{ marginRight: 4 }} /> Correct (+{ans.marks_awarded})</span>
                  ) : (
                    <span className="badge badge-red"><XCircle size={14} style={{ marginRight: 4 }} /> Incorrect ({ans.marks_awarded || 0})</span>
                  )}
                </div>
                <p style={{ margin: '0 0 10px', fontSize: 14 }}>{q.statement}</p>
                {q.code_snippet && <pre className="code-block"><code>{q.code_snippet}</code></pre>}
                <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 8 }}>
                  <strong>Explanation:</strong> {q.explanation}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
