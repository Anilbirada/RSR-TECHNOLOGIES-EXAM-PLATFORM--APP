import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  Check,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  History,
} from 'lucide-react';
import { apiRequest, getToken } from '../services/api';
import {
  DashboardStatCard,
  GradientButton,
  PageHeader,
  PremiumTable,
  SecondaryButton,
  SectionHeader,
  StatusBadge,
} from '../components/EnterpriseUI';

const API_BASE = import.meta.env.VITE_API_URL || 'http://127.0.0.1:5000/api/v1';

export default function ExcelImportPage() {
  const [tab, setTab] = useState('upload');
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [batches, setBatches] = useState([]);
  const [reviewQueue, setReviewQueue] = useState([]);
  const [categories, setCategories] = useState([]);
  const [editingItem, setEditingItem] = useState(null);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  async function loadMeta() {
    const [bRes, rRes, cRes] = await Promise.all([
      apiRequest('/excel-import/batches'),
      apiRequest('/questions/review-queue'),
      apiRequest('/categories'),
    ]);
    setBatches(bRes.batches || []);
    setReviewQueue(rRes.questions || []);
    setCategories(cRes.categories || []);
  }

  useEffect(() => {
    loadMeta();
  }, []);

  async function handlePreview(e) {
    e.preventDefault();
    if (!file) return;
    setErr('');
    setMsg('');
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch(`${API_BASE}/excel-import/preview`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${getToken()}` },
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Preview failed');
      setPreview(data);
    } catch (e2) {
      setErr(e2.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleApprove() {
    if (!file) return;
    setErr('');
    setMsg('');
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch(`${API_BASE}/excel-import/approve`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${getToken()}` },
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Import failed');
      setMsg(
        data.already_imported
          ? data.message
          : `Approved & imported ${data.total_imported} questions (Batch ${data.batch_uid}).`
      );
      setPreview(null);
      setFile(null);
      loadMeta();
    } catch (e2) {
      setErr(e2.message);
    } finally {
      setBusy(false);
    }
  }

  function downloadValidationReport() {
    if (!preview) return;
    const blob = new Blob([JSON.stringify(preview, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `validation_report_${preview.summary.filename}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function saveReviewResolution(e) {
    e.preventDefault();
    if (!editingItem) return;
    await apiRequest(`/questions/${editingItem.id}/review`, {
      method: 'PATCH',
      body: {
        category_id: editingItem.category_id,
        statement: editingItem.statement,
        explanation: editingItem.explanation,
        review_status: 'approved',
        options: editingItem.options,
      },
    });
    setMsg(
      `Question #${editingItem.source_question_no || editingItem.id} approved and moved to active Question Bank.`
    );
    setEditingItem(null);
    loadMeta();
  }

  async function archiveReviewQuestion(id) {
    await apiRequest(`/questions/${id}/review`, {
      method: 'PATCH',
      body: { review_status: 'archived' },
    });
    loadMeta();
  }

  return (
    <>
      <PageHeader
        eyebrow="WORKBOOK PIPELINE"
        title="Excel Question Bank Integration"
        subtitle="Upload .xlsx, .xls, or .csv workbooks, inspect worksheets, validate answer keys, and resolve flagged questions."
        actions={
          <>
            <button
              type="button"
              className={`btn btn-sm ${tab === 'upload' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setTab('upload')}
            >
              <FileSpreadsheet size={15} /> Import Workbook
            </button>
            <button
              type="button"
              className={`btn btn-sm ${tab === 'review' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setTab('review')}
            >
              <AlertTriangle size={15} /> Review Queue ({reviewQueue.length})
            </button>
            <button
              type="button"
              className={`btn btn-sm ${tab === 'history' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setTab('history')}
            >
              <History size={15} /> Import History ({batches.length})
            </button>
          </>
        }
      />

      {msg && <div className="alert alert-success">{msg}</div>}
      {err && <div className="alert alert-danger">{err}</div>}

      {tab === 'upload' && (
        <>
          <form className="card" onSubmit={handlePreview}>
            <SectionHeader title="Step 1: Upload & Inspect Excel Workbook (.xlsx, .xls, .csv)" />
            <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
              <input
                type="file"
                accept=".xlsx,.xls,.csv"
                className="input"
                style={{ maxWidth: 420 }}
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                required
              />
              <GradientButton type="submit" size="sm" disabled={!file} loading={busy}>
                Inspect & Validate Workbook
              </GradientButton>
            </div>
          </form>

          {preview && (
            <>
              <section className="grid-kpi">
                <DashboardStatCard
                  label="Worksheets"
                  value={preview.summary.total_worksheets}
                  icon={FileSpreadsheet}
                  tone="blue"
                />
                <DashboardStatCard
                  label="Total Detected"
                  value={preview.summary.total_detected}
                  icon={FileSpreadsheet}
                  tone="purple"
                />
                <DashboardStatCard
                  label="Valid Questions"
                  value={preview.summary.total_valid}
                  icon={CheckCircle2}
                  tone="emerald"
                />
                <DashboardStatCard
                  label="Flagged / Review"
                  value={(preview.summary.total_flagged || 0) + (preview.summary.total_duplicates || 0)}
                  icon={AlertTriangle}
                  tone="amber"
                />
              </section>

              <section className="card">
                <SectionHeader
                  title="Step 2: Validation Summary & Approval"
                  subtitle={`File: ${preview.summary.filename}`}
                  actions={
                    <>
                      <SecondaryButton size="sm" onClick={downloadValidationReport}>
                        <Download size={15} /> Validation Report (JSON)
                      </SecondaryButton>
                      <GradientButton size="sm" onClick={handleApprove} loading={busy}>
                        <Check size={15} /> Approve & Import Questions
                      </GradientButton>
                    </>
                  }
                />
                <PremiumTable
                  columns={[
                    { key: 'source_worksheet', label: 'Worksheet' },
                    { key: 'category_name', label: 'Category', render: (q) => <StatusBadge variant="info">{q.category_name || 'Unmapped'}</StatusBadge> },
                    { key: 'statement', label: 'Question Statement', render: (q) => (q.statement || '').slice(0, 90) },
                    {
                      key: 'validation_status',
                      label: 'Status',
                      render: (q) => (
                        <StatusBadge variant={q.validation_status === 'valid' ? 'success' : 'warning'}>
                          {q.validation_status || 'valid'}
                        </StatusBadge>
                      ),
                    },
                  ]}
                  data={preview.questions || []}
                  pageSize={10}
                  searchPlaceholder="Filter previewed questions..."
                />
              </section>
            </>
          )}
        </>
      )}

      {tab === 'review' && (
        <section className="card">
          <SectionHeader
            title="Flagged & Unmapped Questions Review Queue"
            subtitle="Inspect incomplete or unmapped questions before moving them to the active Question Bank."
          />
          <PremiumTable
            columns={[
              { key: 'source_worksheet', label: 'Source Sheet' },
              { key: 'statement', label: 'Statement', render: (q) => (q.statement || '').slice(0, 90) },
              {
                key: 'review_notes',
                label: 'Flags',
                render: (q) => <StatusBadge variant="warning">{q.review_notes || 'Needs Review'}</StatusBadge>,
              },
              {
                key: 'actions',
                label: 'Actions',
                sortable: false,
                render: (q) => (
                  <div style={{ display: 'flex', gap: 8 }}>
                    <SecondaryButton size="sm" onClick={() => setEditingItem({ ...q })}>
                      Review & Approve
                    </SecondaryButton>
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      onClick={() => archiveReviewQuestion(q.id)}
                    >
                      <Archive size={14} /> Archive
                    </button>
                  </div>
                ),
              },
            ]}
            data={reviewQueue}
            pageSize={10}
            emptyTitle="Review queue is empty"
            emptyDescription="All imported questions have been validated and resolved."
          />
        </section>
      )}

      {tab === 'history' && (
        <section className="card">
          <SectionHeader title="Excel Import Batch History" />
          <PremiumTable
            columns={[
              { key: 'batch_uid', label: 'Batch ID', render: (b) => <span className="mono">{b.batch_uid}</span> },
              { key: 'filename', label: 'Filename' },
              { key: 'total_imported', label: 'Imported' },
              { key: 'total_flagged', label: 'Flagged' },
              {
                key: 'created_at',
                label: 'Imported At',
                render: (b) => new Date(b.created_at).toLocaleString(),
              },
            ]}
            data={batches}
            pageSize={10}
            emptyTitle="No import batches yet"
          />
        </section>
      )}

      {editingItem && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card">
            <h3 className="heading-section" style={{ marginBottom: 14 }}>
              Resolve Flagged Question
            </h3>
            <form onSubmit={saveReviewResolution} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="field">
                <label>Category</label>
                <select
                  className="select"
                  value={editingItem.category_id || ''}
                  onChange={(e) => setEditingItem({ ...editingItem, category_id: Number(e.target.value) })}
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>Question Statement</label>
                <textarea
                  className="textarea"
                  value={editingItem.statement || ''}
                  onChange={(e) => setEditingItem({ ...editingItem, statement: e.target.value })}
                  required
                />
              </div>
              <div className="field">
                <label>Explanation</label>
                <textarea
                  className="textarea"
                  value={editingItem.explanation || ''}
                  onChange={(e) => setEditingItem({ ...editingItem, explanation: e.target.value })}
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <SecondaryButton size="sm" onClick={() => setEditingItem(null)}>
                  Cancel
                </SecondaryButton>
                <GradientButton type="submit" size="sm">
                  <Check size={15} /> Approve & Move to Bank
                </GradientButton>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
