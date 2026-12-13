import React, { useEffect, useState } from 'react';
import { FileSpreadsheet, CheckCircle2, AlertTriangle, History, Download, Check, Archive } from 'lucide-react';
import { apiRequest, getToken } from '../services/api';

const API_BASE = import.meta.env.VITE_API_URL || 'http://127.0.0.1:5000/api/v1';

export default function ExcelImportPage() {
  const [tab, setTab] = useState('upload'); // upload | review | history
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
      setMsg(data.already_imported ? data.message : `Approved & imported ${data.total_imported} questions (Batch ${data.batch_uid}).`);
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
    setMsg(`Question #${editingItem.source_question_no || editingItem.id} approved and moved to active Question Bank.`);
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
    <div>
      <div className="card-header">
        <div>
          <h1 style={{ margin: 0, fontSize: 24, fontWeight: 800 }}>Excel Question Bank Integration</h1>
          <p style={{ margin: '4px 0 0', color: 'var(--text-secondary)', fontSize: 14 }}>
            Upload .xlsx / .xls / .csv workbooks, inspect worksheets, validate answers, and manage flagged/unmapped questions
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className={`btn btn-sm ${tab === 'upload' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setTab('upload')}>
            <FileSpreadsheet size={15} /> Import Workbook
          </button>
          <button className={`btn btn-sm ${tab === 'review' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setTab('review')}>
            <AlertTriangle size={15} /> Review Queue ({reviewQueue.length})
          </button>
          <button className={`btn btn-sm ${tab === 'history' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setTab('history')}>
            <History size={15} /> Import History ({batches.length})
          </button>
        </div>
      </div>

      {msg && <div className="badge badge-green" style={{ marginBottom: 14, padding: '8px 14px' }}>{msg}</div>}
      {err && <div className="badge badge-red" style={{ marginBottom: 14, padding: '8px 14px' }}>{err}</div>}

      {tab === 'upload' && (
        <div>
          <form className="card" style={{ marginBottom: 20 }} onSubmit={handlePreview}>
            <h3 className="card-title" style={{ marginBottom: 12 }}>Step 1: Upload & Inspect Excel Workbook (.xlsx, .xls, .csv)</h3>
            <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
              <input
                type="file"
                accept=".xlsx,.xls,.csv"
                className="input"
                style={{ maxWidth: 420 }}
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                required
              />
              <button className="btn btn-primary btn-sm" disabled={busy || !file}>
                {busy ? 'Analyzing Workbook...' : 'Inspect & Validate Workbook'}
              </button>
            </div>
          </form>

          {preview && (
            <div className="card">
              <div className="card-header">
                <h3 className="card-title">Step 2: Validation Summary — {preview.summary.filename}</h3>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button className="btn btn-secondary btn-sm" onClick={downloadValidationReport}><Download size={14} /> Validation Report</button>
                  <button className="btn btn-primary btn-sm" disabled={busy} onClick={handleApprove}><CheckCircle2 size={15} /> Approve & Import to DB</button>
                </div>
              </div>

              <div className="grid-kpi">
                <div className="kpi-card"><div className="kpi-label">Worksheets</div><div className="kpi-value">{preview.summary.total_worksheets}</div></div>
                <div className="kpi-card"><div className="kpi-label">Detected</div><div className="kpi-value">{preview.summary.total_detected}</div></div>
                <div className="kpi-card"><div className="kpi-label">Valid</div><div className="kpi-value">{preview.summary.total_valid}</div></div>
                <div className="kpi-card"><div className="kpi-label">Duplicates</div><div className="kpi-value">{preview.summary.total_duplicates}</div></div>
                <div className="kpi-card"><div className="kpi-label">Flagged</div><div className="kpi-value">{preview.summary.total_flagged}</div></div>
                <div className="kpi-card"><div className="kpi-label">Unmapped</div><div className="kpi-value">{preview.summary.total_unmapped}</div></div>
              </div>

              <h4 style={{ marginBottom: 8 }}>Detected Questions Preview (First 25 Rows)</h4>
              <div className="table-wrap">
                <table className="table">
                  <thead><tr><th>No.</th><th>Sheet / Row</th><th>Category</th><th>Statement</th><th>Correct</th><th>Status</th></tr></thead>
                  <tbody>
                    {preview.questions.slice(0, 25).map((q, idx) => (
                      <tr key={idx}>
                        <td>#{q.source_question_no}</td>
                        <td>{q.source_worksheet} (R{q.source_row_number})</td>
                        <td><span className="badge badge-blue">{q.mapped_category_name}</span></td>
                        <td>{q.statement}</td>
                        <td><strong>{q.correct_option || '-'}</strong></td>
                        <td>
                          {q.flags.length > 0 ? (
                            <span className="badge badge-red">{q.flags.join('; ')}</span>
                          ) : q.is_duplicate ? (
                            <span className="badge badge-amber">Duplicate</span>
                          ) : (
                            <span className="badge badge-green">{q.review_status}</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'review' && (
        <div className="card">
          <h3 className="card-title" style={{ marginBottom: 14 }}>Flagged & Unmapped Questions Requiring Administrator Review</h3>

          {editingItem && (
            <form className="card" style={{ marginBottom: 20, borderColor: '#2563eb' }} onSubmit={saveReviewResolution}>
              <h4 style={{ margin: '0 0 12px' }}>Edit & Approve Question #{editingItem.source_question_no || editingItem.id} (Row {editingItem.source_row_number})</h4>
              <div className="form-grid">
                <div className="field">
                  <label>Target Programming Category</label>
                  <select className="select" value={editingItem.category_id} onChange={(e) => setEditingItem({ ...editingItem, category_id: Number(e.target.value) })}>
                    {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
              </div>
              <div className="field"><label>Statement</label><textarea className="textarea" rows={2} value={editingItem.statement} onChange={(e) => setEditingItem({ ...editingItem, statement: e.target.value })} /></div>
              {(editingItem.options || []).map((opt, idx) => (
                <div key={opt.id} style={{ display: 'flex', gap: 10, alignItems: 'center', marginBottom: 8 }}>
                  <input
                    type="radio"
                    name="correct_opt"
                    checked={Boolean(opt.is_correct)}
                    onChange={() => {
                      const next = editingItem.options.map((o, i) => ({ ...o, is_correct: i === idx ? 1 : 0 }));
                      setEditingItem({ ...editingItem, options: next });
                    }}
                  />
                  <span className="badge badge-gray">{opt.option_label}</span>
                  <input
                    className="input"
                    value={opt.option_text}
                    onChange={(e) => {
                      const next = [...editingItem.options];
                      next[idx] = { ...next[idx], option_text: e.target.value };
                      setEditingItem({ ...editingItem, options: next });
                    }}
                  />
                </div>
              ))}
              <div className="field"><label>Explanation</label><textarea className="textarea" rows={2} value={editingItem.explanation || ''} onChange={(e) => setEditingItem({ ...editingItem, explanation: e.target.value })} /></div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button className="btn btn-primary btn-sm"><Check size={14} /> Approve Question</button>
                <button className="btn btn-secondary btn-sm" type="button" onClick={() => setEditingItem(null)}>Cancel</button>
              </div>
            </form>
          )}

          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Q.No</th><th>Source</th><th>Excel Label</th><th>Statement</th><th>Issue / Status</th><th>Actions</th></tr></thead>
              <tbody>
                {reviewQueue.map((q) => (
                  <tr key={q.id}>
                    <td>#{q.source_question_no || q.id}</td>
                    <td style={{ fontSize: 12 }}>{q.source_worksheet} R{q.source_row_number}</td>
                    <td><span className="badge badge-purple">{q.source_category_label || q.category_name}</span></td>
                    <td style={{ maxWidth: 360 }}>{q.statement}</td>
                    <td>
                      <span className={`badge ${q.review_status === 'flagged' ? 'badge-red' : 'badge-amber'}`}>{q.review_status}</span>
                      {q.review_notes && <div style={{ fontSize: 12, color: 'var(--danger)', marginTop: 4 }}>{q.review_notes}</div>}
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button className="btn btn-primary btn-sm" onClick={() => setEditingItem(q)}>Review / Fix</button>
                        <button className="btn btn-secondary btn-sm" onClick={() => archiveReviewQuestion(q.id)}><Archive size={13} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'history' && (
        <div className="card">
          <h3 className="card-title" style={{ marginBottom: 12 }}>Excel Import Batch History</h3>
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Batch UID</th><th>Filename</th><th>Detected</th><th>Valid</th><th>Imported</th><th>Flagged</th><th>Unmapped</th><th>Date</th></tr></thead>
              <tbody>
                {batches.map((b) => (
                  <tr key={b.id}>
                    <td><strong>{b.batch_uid}</strong></td>
                    <td>{b.filename}</td>
                    <td>{b.total_detected}</td>
                    <td>{b.total_valid}</td>
                    <td><span className="badge badge-green">{b.total_imported}</span></td>
                    <td><span className="badge badge-red">{b.total_flagged}</span></td>
                    <td><span className="badge badge-amber">{b.total_unmapped}</span></td>
                    <td>{new Date(b.created_at).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
