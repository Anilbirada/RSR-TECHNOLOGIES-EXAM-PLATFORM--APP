import React, { useEffect, useState } from 'react';
import { Eye, Plus, Send } from 'lucide-react';
import { apiRequest } from '../services/api';
import {
  GradientButton,
  PageHeader,
  PremiumTable,
  SecondaryButton,
  SectionHeader,
  StatusBadge,
} from '../components/EnterpriseUI';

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

  const examColumns = [
    {
      key: 'title',
      label: 'Examination Title',
      render: (ex) => (
        <div>
          <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{ex.title}</div>
          <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
            {ex.is_master_exam ? 'Unified Controlled Master Exam' : 'Standard Assessment'}
          </div>
        </div>
      ),
    },
    {
      key: 'category_name',
      label: 'Category',
      render: (ex) => <StatusBadge variant="info">{ex.category_name}</StatusBadge>,
    },
    { key: 'total_questions', label: 'Questions' },
    {
      key: 'duration_minutes',
      label: 'Duration',
      render: (ex) => `${ex.duration_minutes} mins`,
    },
    {
      key: 'status',
      label: 'Status',
      render: (ex) => (
        <StatusBadge variant={ex.status === 'published' ? 'success' : 'warning'} dot>
          {ex.status}
        </StatusBadge>
      ),
    },
    {
      key: 'actions',
      label: 'Actions',
      sortable: false,
      render: (ex) => (
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <SecondaryButton size="sm" onClick={() => setAssignTarget(ex)}>
            <Send size={14} /> Assign Batch
          </SecondaryButton>
          <SecondaryButton size="sm" onClick={() => viewAttempts(ex)}>
            <Eye size={14} /> Attempts
          </SecondaryButton>
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        eyebrow="ASSESSMENT LIFECYCLE"
        title="Examinations & Templates"
        subtitle="Create examinations from templates, configure marking rules, assign to student batches, and inspect candidate attempts."
        actions={
          <GradientButton size="sm" onClick={() => setShowCreate((s) => !s)}>
            <Plus size={16} /> Create Examination
          </GradientButton>
        }
      />

      {msg && <div className="alert alert-success">{msg}</div>}
      {err && <div className="alert alert-danger">{err}</div>}

      {showCreate && (
        <section className="card">
          <SectionHeader title="Configure New Examination" />
          <form onSubmit={handleCreate} className="form-grid">
            <div className="field">
              <label>Use Template (Optional)</label>
              <select
                className="select"
                value={form.template_id}
                onChange={(e) => applyTemplate(e.target.value)}
              >
                <option value="">Custom Examination</option>
                {templates.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label>Examination Title</label>
              <input
                className="input"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                required
              />
            </div>
            <div className="field">
              <label>Primary Category</label>
              <select
                className="select"
                value={form.category_id}
                onChange={(e) => setForm({ ...form, category_id: Number(e.target.value) })}
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label>Total Questions</label>
              <input
                type="number"
                className="input"
                min={1}
                value={form.total_questions}
                onChange={(e) => setForm({ ...form, total_questions: Number(e.target.value) })}
              />
            </div>
            <div className="field">
              <label>Duration (Minutes)</label>
              <input
                type="number"
                className="input"
                min={5}
                value={form.duration_minutes}
                onChange={(e) => setForm({ ...form, duration_minutes: Number(e.target.value) })}
              />
            </div>
            <div className="field">
              <label>Attempt Limit</label>
              <input
                type="number"
                className="input"
                min={1}
                value={form.attempt_limit}
                onChange={(e) => setForm({ ...form, attempt_limit: Number(e.target.value) })}
              />
            </div>
            <div style={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <SecondaryButton size="sm" onClick={() => setShowCreate(false)}>
                Cancel
              </SecondaryButton>
              <GradientButton type="submit" size="sm">
                Publish Examination
              </GradientButton>
            </div>
          </form>
        </section>
      )}

      <section className="card">
        <SectionHeader title="Configured Examinations" />
        <PremiumTable
          columns={examColumns}
          data={exams}
          pageSize={10}
          searchPlaceholder="Search examinations..."
          emptyTitle="No examinations created yet"
        />
      </section>

      {assignTarget && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card">
            <h3 className="heading-section" style={{ marginBottom: 12 }}>
              Assign "{assignTarget.title}" to Batch
            </h3>
            <form onSubmit={handleAssign} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div className="field">
                <label>Select Student Batch</label>
                <select
                  className="select"
                  value={selectedBatchId}
                  onChange={(e) => setSelectedBatchId(e.target.value)}
                  required
                >
                  <option value="">Choose batch...</option>
                  {batches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name} ({b.department_name || 'Department'})
                    </option>
                  ))}
                </select>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <SecondaryButton size="sm" onClick={() => setAssignTarget(null)}>
                  Cancel
                </SecondaryButton>
                <GradientButton type="submit" size="sm">
                  Assign Batch
                </GradientButton>
              </div>
            </form>
          </div>
        </div>
      )}

      {attemptsModal && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card" style={{ maxWidth: 760 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h3 className="heading-section">Attempts — {attemptsModal.exam.title}</h3>
              <SecondaryButton size="sm" onClick={() => setAttemptsModal(null)}>
                Close
              </SecondaryButton>
            </div>
            <PremiumTable
              columns={[
                { key: 'student_name', label: 'Student' },
                { key: 'status', label: 'Status', render: (a) => <StatusBadge variant="info">{a.status}</StatusBadge> },
                { key: 'obtained_marks', label: 'Marks' },
                { key: 'percentage', label: 'Score %', render: (a) => `${a.percentage ?? 0}%` },
              ]}
              data={attemptsModal.attempts}
              pageSize={8}
              searchable={false}
              emptyTitle="No attempts recorded yet"
            />
          </div>
        </div>
      )}
    </>
  );
}
