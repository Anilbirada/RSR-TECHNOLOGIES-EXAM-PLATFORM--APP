import React, { useEffect, useState } from 'react';
import { Plus, Copy, Trash2, Upload, Download, Search } from 'lucide-react';
import { apiRequest, downloadWithAuth } from '../services/api';

const EMPTY_FORM = {
  category_id: 1,
  topic_id: '',
  difficulty: 'Intermediate',
  question_format: 'single_choice',
  title: '',
  statement: '',
  code_snippet: '',
  explanation: '',
  marks: 2,
  negative_marks: 0.5,
  tags: '',
  options: [
    { option_label: 'A', option_text: '', is_correct: true },
    { option_label: 'B', option_text: '', is_correct: false },
    { option_label: 'C', option_text: '', is_correct: false },
    { option_label: 'D', option_text: '', is_correct: false },
  ],
};

export default function QuestionBankPage() {
  const [categories, setCategories] = useState([]);
  const [topics, setTopics] = useState([]);
  const [questions, setQuestions] = useState([]);
  const [filters, setFilters] = useState({ category_id: '', difficulty: '', question_format: '', search: '' });
  const [form, setForm] = useState(EMPTY_FORM);
  const [showForm, setShowForm] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [csvContent, setCsvContent] = useState(
    'category,topic,difficulty,question_format,title,statement,code_snippet,option_a,option_b,option_c,option_d,correct_option,explanation,marks,negative_marks,tags\n' +
    'JavaScript,Functions,Intermediate,single_choice,Closure Scope,What does a closure capture in JavaScript?,,Its outer lexical environment,Only global variables,Only primitive arguments,Nothing,A,Closures retain references to their outer lexical scope.,2,0.5,js'
  );
  const [statusMsg, setStatusMsg] = useState('');
  const [error, setError] = useState('');

  async function loadMeta() {
    const [catRes, topRes] = await Promise.all([apiRequest('/categories'), apiRequest('/topics')]);
    setCategories(catRes.categories || []);
    setTopics(topRes.topics || []);
  }

  async function loadQuestions() {
    const qs = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => { if (v) qs.set(k, v); });
    const data = await apiRequest(`/questions?${qs.toString()}`);
    setQuestions(data.questions || []);
  }

  useEffect(() => {
    loadMeta();
  }, []);

  useEffect(() => {
    loadQuestions();
  }, [filters.category_id, filters.difficulty, filters.question_format]);

  const filteredTopics = topics.filter((t) => Number(t.category_id) === Number(form.category_id));

  async function handleCreate(e) {
    e.preventDefault();
    setError('');
    setStatusMsg('');
    try {
      const topicId = form.topic_id || filteredTopics[0]?.id;
      await apiRequest('/questions', {
        method: 'POST',
        body: { ...form, topic_id: topicId },
      });
      setStatusMsg('Question added to bank.');
      setForm(EMPTY_FORM);
      setShowForm(false);
      loadQuestions();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDuplicate(id) {
    await apiRequest(`/questions/${id}/duplicate`, { method: 'POST' });
    loadQuestions();
  }

  async function handleDelete(id) {
    await apiRequest(`/questions/${id}`, { method: 'DELETE' });
    loadQuestions();
  }

  async function handleImportCsv(e) {
    e.preventDefault();
    setError('');
    try {
      const res = await apiRequest('/questions/import', {
        method: 'POST',
        body: { csv_content: csvContent },
      });
      setStatusMsg(res.message);
      setShowImport(false);
      loadQuestions();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div>
      <div className="card-header">
        <div>
          <h1 style={{ margin: 0, fontSize: 24, fontWeight: 800 }}>Centralized Programming Question Bank</h1>
          <p style={{ margin: '4px 0 0', color: 'var(--text-secondary)', fontSize: 14 }}>
            8 Programming Languages &bull; 4 Difficulty Levels &bull; 7 MCQ Formats &bull; PHP CSV Import/Export
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button className="btn btn-primary btn-sm" onClick={() => setShowForm((s) => !s)}><Plus size={15} /> New Question</button>
          <button className="btn btn-secondary btn-sm" onClick={() => setShowImport((s) => !s)}><Upload size={15} /> Import CSV (PHP)</button>
          <button className="btn btn-secondary btn-sm" onClick={() => downloadWithAuth('/questions/export', 'rsr_question_bank.csv')}><Download size={15} /> Export CSV (PHP)</button>
        </div>
      </div>

      {statusMsg && <div className="badge badge-green" style={{ marginBottom: 14, padding: '8px 14px' }}>{statusMsg}</div>}
      {error && <div className="badge badge-red" style={{ marginBottom: 14, padding: '8px 14px' }}>{error}</div>}

      {showImport && (
        <form className="card" style={{ marginBottom: 20 }} onSubmit={handleImportCsv}>
          <h3 className="card-title" style={{ marginBottom: 10 }}>Bulk Import Questions via PHP Importer</h3>
          <div className="field">
            <label>CSV Content (Header + Rows)</label>
            <textarea className="textarea" rows={5} value={csvContent} onChange={(e) => setCsvContent(e.target.value)} />
          </div>
          <button className="btn btn-primary btn-sm">Run PHP Import</button>
        </form>
      )}

      {showForm && (
        <form className="card" style={{ marginBottom: 20 }} onSubmit={handleCreate}>
          <h3 className="card-title" style={{ marginBottom: 14 }}>Create Programming MCQ</h3>
          <div className="form-grid">
            <div className="field">
              <label>Programming Language</label>
              <select className="select" value={form.category_id} onChange={(e) => setForm({ ...form, category_id: Number(e.target.value), topic_id: '' })}>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div className="field">
              <label>Topic</label>
              <select className="select" value={form.topic_id || filteredTopics[0]?.id || ''} onChange={(e) => setForm({ ...form, topic_id: Number(e.target.value) })}>
                {filteredTopics.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </div>
            <div className="field">
              <label>Difficulty</label>
              <select className="select" value={form.difficulty} onChange={(e) => setForm({ ...form, difficulty: e.target.value })}>
                {['Beginner', 'Intermediate', 'Advanced', 'Expert'].map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
            </div>
            <div className="field">
              <label>MCQ Format</label>
              <select className="select" value={form.question_format} onChange={(e) => setForm({ ...form, question_format: e.target.value })}>
                <option value="single_choice">Single Correct Answer</option>
                <option value="multiple_choice">Multiple Correct Answers</option>
                <option value="code_output">Code Output</option>
                <option value="fill_concept">Fill in the Concept</option>
                <option value="scenario">Scenario Based</option>
                <option value="error_identification">Error Identification</option>
                <option value="sql_query">SQL Query Based</option>
              </select>
            </div>
            <div className="field">
              <label>Marks</label>
              <input className="input" type="number" step="0.5" value={form.marks} onChange={(e) => setForm({ ...form, marks: Number(e.target.value) })} />
            </div>
            <div className="field">
              <label>Negative Marks</label>
              <input className="input" type="number" step="0.25" value={form.negative_marks} onChange={(e) => setForm({ ...form, negative_marks: Number(e.target.value) })} />
            </div>
          </div>

          <div className="field"><label>Question Title</label><input className="input" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></div>
          <div className="field"><label>Question Statement</label><textarea className="textarea" rows={3} required value={form.statement} onChange={(e) => setForm({ ...form, statement: e.target.value })} /></div>
          <div className="field"><label>Code Snippet (optional)</label><textarea className="textarea" rows={3} value={form.code_snippet} onChange={(e) => setForm({ ...form, code_snippet: e.target.value })} /></div>

          <div style={{ marginBottom: 14 }}>
            <label style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)', display: 'block', marginBottom: 8 }}>Answer Options (Check Correct Answer(s))</label>
            {form.options.map((opt, idx) => (
              <div key={idx} style={{ display: 'flex', gap: 10, alignItems: 'center', marginBottom: 8 }}>
                <input
                  type="checkbox"
                  checked={opt.is_correct}
                  onChange={(e) => {
                    const next = [...form.options];
                    next[idx] = { ...next[idx], is_correct: e.target.checked };
                    setForm({ ...form, options: next });
                  }}
                />
                <span className="badge badge-gray">{opt.option_label}</span>
                <input
                  className="input"
                  required
                  placeholder={`Option ${opt.option_label}`}
                  value={opt.option_text}
                  onChange={(e) => {
                    const next = [...form.options];
                    next[idx] = { ...next[idx], option_text: e.target.value };
                    setForm({ ...form, options: next });
                  }}
                />
              </div>
            ))}
          </div>

          <div className="field"><label>Explanation</label><textarea className="textarea" rows={2} required value={form.explanation} onChange={(e) => setForm({ ...form, explanation: e.target.value })} /></div>
          <button className="btn btn-primary">Save Question</button>
        </form>
      )}

      <div className="card" style={{ marginBottom: 20 }}>
        <div className="form-grid">
          <div className="field">
            <label>Filter Language</label>
            <select className="select" value={filters.category_id} onChange={(e) => setFilters({ ...filters, category_id: e.target.value })}>
              <option value="">All 8 Languages</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.question_count})</option>)}
            </select>
          </div>
          <div className="field">
            <label>Filter Difficulty</label>
            <select className="select" value={filters.difficulty} onChange={(e) => setFilters({ ...filters, difficulty: e.target.value })}>
              <option value="">All Levels</option>
              {['Beginner', 'Intermediate', 'Advanced', 'Expert'].map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
          </div>
          <div className="field">
            <label>Search Statement / Tags</label>
            <div style={{ display: 'flex', gap: 6 }}>
              <input className="input" value={filters.search} onChange={(e) => setFilters({ ...filters, search: e.target.value })} placeholder="Search..." />
              <button className="btn btn-secondary" type="button" onClick={loadQuestions}><Search size={16} /></button>
            </div>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr><th>ID</th><th>Language & Topic</th><th>Difficulty & Format</th><th>Question</th><th>Marks</th><th>Actions</th></tr>
            </thead>
            <tbody>
              {questions.map((q) => (
                <tr key={q.id}>
                  <td>#{q.id}</td>
                  <td>
                    <span className="badge badge-blue">{q.category_name}</span>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>{q.topic_name}</div>
                  </td>
                  <td>
                    <span className="badge badge-purple">{q.difficulty}</span>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>{q.question_format}</div>
                  </td>
                  <td style={{ maxWidth: 420 }}>
                    <strong>{q.title}</strong>
                    <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 2 }}>{q.statement}</div>
                  </td>
                  <td>{q.marks} <span style={{ color: 'var(--danger)', fontSize: 12 }}>(-{q.negative_marks})</span></td>
                  <td>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button className="btn btn-secondary btn-sm" onClick={() => handleDuplicate(q.id)} title="Duplicate"><Copy size={14} /></button>
                      <button className="btn btn-danger btn-sm" onClick={() => handleDelete(q.id)} title="Archive"><Trash2 size={14} /></button>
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
