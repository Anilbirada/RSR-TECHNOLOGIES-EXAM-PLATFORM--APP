import React, { useEffect, useState } from 'react';
import { Plus, Send, Eye } from 'lucide-react';
import { apiRequest } from '../services/api';

export default function ExamsManagementPage() {
  const [exams, setExams] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [categories, setCategories] = useState([]);
  const [batches, setBatches] = useState([]);
  const [showCreate, setShowCreate] = useState(false);
  const [assignTarget, setAssignTarget] = useState(null);
  const [selectedBatchId, setSelectedBatchId] = useState('');
  const [attemptsModal, setAttemptsModal] = useState(null);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const [form, setForm] = useState({
    title: '',
    category_id: 3,
    template_id: '',
    difficulty_filter: 'All',
    total_questions: 4,
    duration_minutes: 30,
    negative_marking_enabled: false,
    randomize_questions: true,
    attempt_limit: 2,
    instant_result: true,
    show_explanations: true,
    certificate_enabled: true,
    is_practice: false,
  });

  async function loadAll() {
    const [exRes, tplRes, catRes, batRes] = await Promise.all([
      apiRequest('/exams'),
      apiRequest('/templates'),
      apiRequest('/categories'),
      apiRequest('/batches'),
    ]);
    setExams(exRes.exams || []);
    setTemplates(tplRes.templates || []);
    setCategories(catRes.categories || []);
    setBatches(batRes.batches || []);
  }

  useEffect(() => {
    loadAll();
  }, []);

  function applyTemplate(tplId) {
    const tpl = templates.find((t) => Number(t.id) === Number(tplId));
    if (!tpl) return;
    setForm((f) => ({
      ...f,
      template_id: tpl.id,
      category_id: tpl.category_id || f.category_id,
      title: `${tpl.name} - ${new Date().toLocaleDateString()}`,
      duration_minutes: tpl.default_duration_minutes,
      total_questions: Math.min(tpl.default_total_questions, 10),
    }));
  }

  async function handleCreate(e) {
    e.preventDefault();
    setErr('');
    setMsg('');
    try {
      const res = await apiRequest('/exams', { method: 'POST', body: form });
      setMsg(`${res.message} (${res.total_questions} questions, ${res.total_marks} marks)`);
      setShowCreate(false);
      loadAll();
    } catch (error) {
      setErr(error.message);
    }
  }

  async function handleAssign(e) {
    e.preventDefault();
    if (!selectedBatchId || !assignTarget) return;
    const res = await apiRequest(`/exams/${assignTarget.id}/assign`, {
      method: 'POST',
      body: { batch_ids: [Number(selectedBatchId)] },
    });
    setMsg(`${res.message} (${res.notified_count} students notified)`);
    setAssignTarget(null);
    loadAll();
  }

  async function viewAttempts(exam) {
    const data = await apiRequest(`/exams/${exam.id}/attempts`);
    setAttemptsModal({ exam, attempts: data.attempts || [] });
  }

  return (
    <div>
      <div className="card-header">
        <div>
          <h1 style={{ margin: 0, fontSize: 24, fontWeight: 800 }}>Examination Creation & Scheduling</h1>
          <p style={{ margin: '4px 0 0', color: 'var(--text-secondary)', fontSize: 14 }}>
            Use standardized assessment templates, configure negative marking, and assign to student batches
          </p>
        </div>
        <button className="btn btn-primary btn-sm" onClick={() => setShowCreate((s) => !s)}><Plus size={15} /> Create Examination</button>
      </div>

      {msg && <div className="badge badge-green" style={{ marginBottom: 14, padding: '8px 14px' }}>{msg}</div>}
      {err && <div className="badge badge-red" style={{ marginBottom: 14, padding: '8px 14px' }}>{err}</div>}

      {showCreate && (
        <form className="card" style={{ marginBottom: 20 }} onSubmit={handleCreate}>
          <h3 className="card-title" style={{ marginBottom: 14 }}>Configure New Examination</h3>
          <div className="form-grid">
            <div className="field">
              <label>Reuse Assessment Template</label>
              <select className="select" value={form.template_id} onChange={(e) => applyTemplate(e.target.value)}>
                <option value="">-- Custom Configuration --</option>
                {templates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </div>
            <div className="field">
              <label>Programming Language</label>
              <select className="select" value={form.category_id} onChange={(e) => setForm({ ...form, category_id: Number(e.target.value) })}>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div className="field">
              <label>Difficulty Filter</label>
              <select className="select" value={form.difficulty_filter} onChange={(e) => setForm({ ...form, difficulty_filter: e.target.value })}>
                {['All', 'Beginner', 'Intermediate', 'Advanced', 'Expert'].map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
            </div>
            <div className="field">
              <label>Total Questions</label>
              <input className="input" type="number" min={1} max={100} value={form.total_questions} onChange={(e) => setForm({ ...form, total_questions: Number(e.target.value) })} />
            </div>
            <div className="field">
              <label>Duration (Minutes)</label>
              <input className="input" type="number" min={5} max={180} value={form.duration_minutes} onChange={(e) => setForm({ ...form, duration_minutes: Number(e.target.value) })} />
            </div>
            <div className="field">
              <label>Attempt Limit</label>
              <input className="input" type="number" min={1} max={10} value={form.attempt_limit} onChange={(e) => setForm({ ...form, attempt_limit: Number(e.target.value) })} />
            </div>
          </div>

          <div className="field"><label>Examination Title</label><input className="input" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></div>

          <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap', marginBottom: 14, fontSize: 13.5 }}>
            <label><input type="checkbox" checked={form.negative_marking_enabled} onChange={(e) => setForm({ ...form, negative_marking_enabled: e.target.checked })} /> Negative Marking</label>
            <label><input type="checkbox" checked={form.randomize_questions} onChange={(e) => setForm({ ...form, randomize_questions: e.target.checked })} /> Randomize Questions</label>
            <label><input type="checkbox" checked={form.instant_result} onChange={(e) => setForm({ ...form, instant_result: e.target.checked })} /> Instant Result</label>
            <label><input type="checkbox" checked={form.certificate_enabled} onChange={(e) => setForm({ ...form, certificate_enabled: e.target.checked })} /> Issue Certificate</label>
            <label><input type="checkbox" checked={form.is_practice} onChange={(e) => setForm({ ...form, is_practice: e.target.checked })} /> Open Practice Test</label>
          </div>

          <button className="btn btn-primary">Publish Examination</button>
        </form>
      )}

      {assignTarget && (
        <form className="card" style={{ marginBottom: 20, borderColor: '#2563eb' }} onSubmit={handleAssign}>
          <h3 className="card-title">Assign "{assignTarget.title}" to Student Batch</h3>
          <div style={{ display: 'flex', gap: 12, marginTop: 12 }}>
            <select className="select" required value={selectedBatchId} onChange={(e) => setSelectedBatchId(e.target.value)}>
              <option value="">Select Batch...</option>
              {batches.map((b) => <option key={b.id} value={b.id}>{b.name} ({b.student_count} students)</option>)}
            </select>
            <button className="btn btn-primary btn-sm">Assign & Notify</button>
            <button className="btn btn-secondary btn-sm" type="button" onClick={() => setAssignTarget(null)}>Cancel</button>
          </div>
        </form>
      )}

      {attemptsModal && (
        <div className="card" style={{ marginBottom: 20 }}>
          <div className="card-header">
            <h3 className="card-title">Attempts for {attemptsModal.exam.title}</h3>
            <button className="btn btn-secondary btn-sm" onClick={() => setAttemptsModal(null)}>Close</button>
          </div>
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Student</th><th>Batch</th><th>Status</th><th>Score</th><th>Percentage</th><th>Result</th></tr></thead>
              <tbody>
                {attemptsModal.attempts.length === 0 ? <tr><td colSpan={6}>No attempts yet.</td></tr> : attemptsModal.attempts.map((a) => (
                  <tr key={a.id}>
                    <td>{a.student_name}</td>
                    <td>{a.batch_name || '-'}</td>
                    <td><span className="badge badge-blue">{a.status}</span></td>
                    <td>{a.obtained_marks} / {a.total_marks}</td>
                    <td>{a.percentage}%</td>
                    <td><span className={`badge ${a.passed ? 'badge-green' : 'badge-red'}`}>{a.passed ? 'PASS' : 'FAIL'}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="card">
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr><th>Title</th><th>Category</th><th>Config</th><th>Status</th><th>Attempts</th><th>Actions</th></tr>
            </thead>
            <tbody>
              {exams.map((ex) => (
                <tr key={ex.id}>
                  <td><strong>{ex.title}</strong>{ex.is_practice ? <span className="badge badge-amber" style={{ marginLeft: 8 }}>Practice</span> : null}</td>
                  <td><span className="badge badge-blue">{ex.category_name}</span></td>
                  <td style={{ fontSize: 12.5 }}>{ex.total_questions} Qs &bull; {ex.duration_minutes} mins &bull; {ex.total_marks} marks</td>
                  <td><span className="badge badge-green">{ex.status}</span></td>
                  <td>{ex.completed_attempts} completed</td>
                  <td>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button className="btn btn-secondary btn-sm" onClick={() => setAssignTarget(ex)}><Send size={13} /> Assign</button>
                      <button className="btn btn-secondary btn-sm" onClick={() => viewAttempts(ex)}><Eye size={13} /> Attempts</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
