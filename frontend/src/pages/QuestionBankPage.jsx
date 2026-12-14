import React, { useEffect, useState } from 'react';
import { Copy, Download, Plus, Search, Trash2, Upload } from 'lucide-react';
import { apiRequest, downloadWithAuth } from '../services/api';
import {
  ConfirmationDialog,
  GradientButton,
  PageHeader,
  PremiumTable,
  SecondaryButton,
  SectionHeader,
  StatusBadge,
} from '../components/EnterpriseUI';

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
  const [deleteId, setDeleteId] = useState(null);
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
    Object.entries(filters).forEach(([k, v]) => {
      if (v) qs.set(k, v);
    });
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
    setStatusMsg('Question duplicated.');
    loadQuestions();
  }

  async function handleDeleteConfirmed() {
    if (!deleteId) return;
    await apiRequest(`/questions/${deleteId}`, { method: 'DELETE' });
    setDeleteId(null);
    setStatusMsg('Question deleted.');
    loadQuestions();
  }

  async function handleImportCsv(e) {
    e.preventDefault();
    setError('');
    try {
      const res = await apiRequest('/questions/import-csv', {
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

  const columns = [
    {
      key: 'title',
      label: 'Question',
      render: (q) => (
        <div>
          <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{q.title}</div>
          <div style={{ fontSize: 13, color: 'var(--text-muted)', maxWidth: 420 }}>
            {(q.statement || '').slice(0, 95)}
            {(q.statement || '').length > 95 ? '...' : ''}
          </div>
        </div>
      ),
    },
    {
      key: 'category_name',
      label: 'Technology',
      render: (q) => <StatusBadge variant="info">{q.category_name}</StatusBadge>,
    },
    { key: 'topic_name', label: 'Topic' },
    {
      key: 'difficulty',
      label: 'Difficulty',
      render: (q) => (
        <StatusBadge
          variant={q.difficulty === 'Advanced' || q.difficulty === 'Expert' ? 'purple' : 'neutral'}
        >
          {q.difficulty}
        </StatusBadge>
      ),
    },
    {
      key: 'marks',
      label: 'Marks',
      render: (q) => (
        <span>
          <strong>{q.marks}</strong>{' '}
          <span style={{ color: 'var(--text-muted)', fontSize: 12.5 }}>(-{q.negative_marks})</span>
        </span>
      ),
    },
    {
      key: 'actions',
      label: 'Actions',
      sortable: false,
      render: (q) => (
        <div style={{ display: 'flex', gap: 8 }}>
          <SecondaryButton size="sm" onClick={() => handleDuplicate(q.id)} title="Duplicate question">
            <Copy size={14} />
          </SecondaryButton>
          <button
            type="button"
            className="btn btn-danger btn-sm"
            onClick={() => setDeleteId(q.id)}
            title="Delete question"
          >
            <Trash2 size={14} />
          </button>
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        eyebrow="ASSESSMENT CONTENT REPOSITORY"
        title="Centralized Question Bank"
        subtitle="Manage multi-technology MCQs across HTML5, CSS3, JavaScript, PHP, React.js, Express.js, MySQL, PostgreSQL, Cloud Deployment, and GitHub."
        actions={
          <>
            <SecondaryButton size="sm" onClick={() => setShowImport((s) => !s)}>
              <Upload size={16} /> Import CSV (PHP)
            </SecondaryButton>
            <SecondaryButton
              size="sm"
              onClick={() => downloadWithAuth('/questions/export', 'rsr_question_bank.csv')}
            >
              <Download size={16} /> Export CSV
            </SecondaryButton>
            <GradientButton size="sm" onClick={() => setShowForm((s) => !s)}>
              <Plus size={16} /> New Question
            </GradientButton>
          </>
        }
      />

      {statusMsg && <div className="alert alert-success">{statusMsg}</div>}
      {error && <div className="alert alert-danger">{error}</div>}

      {showImport && (
        <section className="card">
          <SectionHeader title="Bulk CSV Import (PHP Processor)" />
          <form onSubmit={handleImportCsv} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="field">
              <label>CSV Payload</label>
              <textarea
                className="textarea mono"
                rows={5}
                value={csvContent}
                onChange={(e) => setCsvContent(e.target.value)}
              />
            </div>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
              <SecondaryButton size="sm" onClick={() => setShowImport(false)}>
                Cancel
              </SecondaryButton>
              <GradientButton type="submit" size="sm">
                Import Questions
              </GradientButton>
            </div>
          </form>
        </section>
      )}

      {showForm && (
        <section className="card">
          <SectionHeader title="Create New MCQ Question" />
          <form onSubmit={handleCreate} className="form-grid">
            <div className="field">
              <label>Programming Language</label>
              <select
                className="select"
                value={form.category_id}
                onChange={(e) => setForm({ ...form, category_id: Number(e.target.value), topic_id: '' })}
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label>Topic</label>
              <select
                className="select"
                value={form.topic_id}
                onChange={(e) => setForm({ ...form, topic_id: e.target.value })}
              >
                {filteredTopics.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label>Difficulty</label>
              <select
                className="select"
                value={form.difficulty}
                onChange={(e) => setForm({ ...form, difficulty: e.target.value })}
              >
                <option value="Beginner">Beginner</option>
                <option value="Intermediate">Intermediate</option>
                <option value="Advanced">Advanced</option>
                <option value="Expert">Expert</option>
              </select>
            </div>
            <div className="field">
              <label>Format</label>
              <select
                className="select"
                value={form.question_format}
                onChange={(e) => setForm({ ...form, question_format: e.target.value })}
              >
                <option value="single_choice">Single Choice</option>
                <option value="multiple_choice">Multiple Choice</option>
                <option value="code_output">Code Output</option>
                <option value="debugging">Debugging</option>
                <option value="sql_output">SQL Query Output</option>
                <option value="scenario">Scenario Based</option>
              </select>
            </div>
            <div className="field" style={{ gridColumn: '1 / -1' }}>
              <label>Question Title</label>
              <input
                className="input"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                required
              />
            </div>
            <div className="field" style={{ gridColumn: '1 / -1' }}>
              <label>Question Statement</label>
              <textarea
                className="textarea"
                value={form.statement}
                onChange={(e) => setForm({ ...form, statement: e.target.value })}
                required
              />
            </div>
            <div className="field" style={{ gridColumn: '1 / -1' }}>
              <label>Code Snippet (Optional)</label>
              <textarea
                className="textarea mono"
                value={form.code_snippet}
                onChange={(e) => setForm({ ...form, code_snippet: e.target.value })}
              />
            </div>
            {form.options.map((opt, idx) => (
              <div className="field" key={opt.option_label}>
                <label>
                  Option {opt.option_label}{' '}
                  <input
                    type="checkbox"
                    checked={opt.is_correct}
                    onChange={(e) => {
                      const next = form.options.map((o, i) =>
                        i === idx ? { ...o, is_correct: e.target.checked } : o
                      );
                      setForm({ ...form, options: next });
                    }}
                  />{' '}
                  Correct
                </label>
                <input
                  className="input"
                  value={opt.option_text}
                  onChange={(e) => {
                    const next = form.options.map((o, i) =>
                      i === idx ? { ...o, option_text: e.target.value } : o
                    );
                    setForm({ ...form, options: next });
                  }}
                  required
                />
              </div>
            ))}
            <div className="field" style={{ gridColumn: '1 / -1' }}>
              <label>Explanation</label>
              <textarea
                className="textarea"
                value={form.explanation}
                onChange={(e) => setForm({ ...form, explanation: e.target.value })}
              />
            </div>
            <div style={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <SecondaryButton size="sm" onClick={() => setShowForm(false)}>
                Cancel
              </SecondaryButton>
              <GradientButton type="submit" size="sm">
                Save Question
              </GradientButton>
            </div>
          </form>
        </section>
      )}

      <section className="card">
        <div className="form-grid" style={{ marginBottom: 18 }}>
          <div className="field">
            <label>Filter by Technology</label>
            <select
              className="select"
              value={filters.category_id}
              onChange={(e) => setFilters({ ...filters, category_id: e.target.value })}
            >
              <option value="">All Technologies</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label>Filter by Difficulty</label>
            <select
              className="select"
              value={filters.difficulty}
              onChange={(e) => setFilters({ ...filters, difficulty: e.target.value })}
            >
              <option value="">All Levels</option>
              <option value="Beginner">Beginner</option>
              <option value="Intermediate">Intermediate</option>
              <option value="Advanced">Advanced</option>
              <option value="Expert">Expert</option>
            </select>
          </div>
          <div className="field">
            <label>Keyword Search</label>
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                className="input"
                placeholder="Search title or statement..."
                value={filters.search}
                onChange={(e) => setFilters({ ...filters, search: e.target.value })}
              />
              <SecondaryButton size="sm" onClick={loadQuestions}>
                <Search size={16} />
              </SecondaryButton>
            </div>
          </div>
        </div>

        <PremiumTable
          columns={columns}
          data={questions}
          pageSize={12}
          searchable={false}
          emptyTitle="No questions found"
          emptyDescription="Adjust your filters or create a new MCQ question."
        />
      </section>

      <ConfirmationDialog
        open={Boolean(deleteId)}
        title="Delete Question"
        message="Are you sure you want to remove this question from the centralized bank? Existing published snapshots remain unaffected."
        confirmLabel="Delete Question"
        variant="danger"
        onConfirm={handleDeleteConfirmed}
        onCancel={() => setDeleteId(null)}
      />
    </>
  );
}
