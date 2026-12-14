import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Bell,
  ChevronLeft,
  ChevronRight,
  Inbox,
  Loader2,
  Search,
  X,
} from 'lucide-react';

/**
 * Reusable KPI / Statistic Card with gradient icon badge and bold value.
 */
export function DashboardStatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = 'blue',
  badge,
}) {
  const toneClass = `kpi-icon-${tone}`;
  return (
    <div className="kpi-card">
      <div className="kpi-card-top">
        <span className="kpi-label">{label}</span>
        {Icon && (
          <div className={`kpi-icon-box ${toneClass}`} aria-hidden="true">
            <Icon size={21} />
          </div>
        )}
      </div>
      <div className="kpi-value">{value}</div>
      {(hint || badge) && (
        <div className="kpi-hint">
          {badge}
          {hint && <span>{hint}</span>}
        </div>
      )}
    </div>
  );
}

/**
 * Primary brand gradient button.
 */
export function GradientButton({
  children,
  loading = false,
  disabled = false,
  className = '',
  size = '',
  type = 'button',
  ...props
}) {
  const sizeClass = size === 'sm' ? 'btn-sm' : size === 'lg' ? 'btn-lg' : '';
  return (
    <button
      type={type}
      className={`btn btn-primary ${sizeClass} ${className}`.trim()}
      disabled={disabled || loading}
      {...props}
    >
      {loading && <Loader2 size={17} className="spin" aria-hidden="true" />}
      {children}
    </button>
  );
}

/**
 * Primary solid/gradient button alias for consistent semantics.
 */
export function PrimaryButton(props) {
  return <GradientButton {...props} />;
}

/**
 * Secondary clean white button with royal-blue border.
 */
export function SecondaryButton({
  children,
  loading = false,
  disabled = false,
  className = '',
  size = '',
  type = 'button',
  ...props
}) {
  const sizeClass = size === 'sm' ? 'btn-sm' : size === 'lg' ? 'btn-lg' : '';
  return (
    <button
      type={type}
      className={`btn btn-secondary ${sizeClass} ${className}`.trim()}
      disabled={disabled || loading}
      {...props}
    >
      {loading && <Loader2 size={17} className="spin" aria-hidden="true" />}
      {children}
    </button>
  );
}

/**
 * Semantic status pill badge.
 */
export function StatusBadge({ children, variant = 'neutral', dot = false }) {
  const map = {
    success: 'badge-success',
    completed: 'badge-success',
    published: 'badge-success',
    active: 'badge-success',
    passed: 'badge-success',
    warning: 'badge-warning',
    pending: 'badge-warning',
    draft: 'badge-warning',
    in_progress: 'badge-info',
    info: 'badge-info',
    danger: 'badge-danger',
    failed: 'badge-danger',
    error: 'badge-danger',
    purple: 'badge-purple',
    neutral: 'badge-neutral',
  };
  const cls = map[String(variant).toLowerCase()] || 'badge-neutral';
  return (
    <span className={`badge ${cls}`}>
      {dot && (
        <span
          style={{
            width: 7,
            height: 7,
            borderRadius: '50%',
            backgroundColor: 'currentColor',
          }}
        />
      )}
      {children}
    </span>
  );
}

/**
 * Enterprise Page Header with top gradient accent bar, eyebrow, and action slot.
 */
export function PageHeader({ eyebrow, title, subtitle, actions }) {
  return (
    <header className="page-header">
      <div>
        {eyebrow && <div className="page-header-eyebrow">{eyebrow}</div>}
        <h1 className="heading-main">{title}</h1>
        {subtitle && <p className="page-header-subtitle">{subtitle}</p>}
      </div>
      {actions && <div className="page-header-actions">{actions}</div>}
    </header>
  );
}

/**
 * Section Header for cards and dashboard subsections.
 */
export function SectionHeader({ title, subtitle, actions }) {
  return (
    <div className="section-header">
      <div>
        <h3 className="heading-section">{title}</h3>
        {subtitle && <p className="section-header-subtitle">{subtitle}</p>}
      </div>
      {actions && <div className="page-header-actions">{actions}</div>}
    </div>
  );
}

/**
 * Empty State placeholder when a list/table has no items.
 */
export function EmptyState({
  icon: Icon = Inbox,
  title = 'No records found',
  description = 'There are no items matching your current view.',
  action,
}) {
  return (
    <div className="empty-state" role="status">
      <div className="empty-state-icon">
        <Icon size={26} />
      </div>
      <h4 className="heading-card">{title}</h4>
      <p className="text-body" style={{ margin: 0, maxWidth: 460 }}>
        {description}
      </p>
      {action && <div style={{ marginTop: 6 }}>{action}</div>}
    </div>
  );
}

/**
 * Skeleton Loading State for cards and tables.
 */
export function LoadingState({ rows = 4, label = 'Loading enterprise data...' }) {
  return (
    <div className="card" aria-busy="true" aria-label={label}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div className="skeleton-line" style={{ width: '36%', height: 22 }} />
        {Array.from({ length: rows }).map((_, i) => (
          <div
            key={i}
            className="skeleton-line"
            style={{ width: `${96 - (i % 3) * 10}%` }}
          />
        ))}
      </div>
    </div>
  );
}

/**
 * Accessible Confirmation Dialog modal.
 */
export function ConfirmationDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'primary',
  loading = false,
  onConfirm,
  onCancel,
}) {
  if (!open) return null;
  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="confirm-dialog-title">
      <div className="modal-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <h3 id="confirm-dialog-title" className="heading-section">
            {title}
          </h3>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={onCancel}
            aria-label="Close dialog"
          >
            <X size={18} />
          </button>
        </div>
        <p className="text-body" style={{ margin: '0 0 22px' }}>
          {message}
        </p>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12 }}>
          <SecondaryButton onClick={onCancel} disabled={loading}>
            {cancelLabel}
          </SecondaryButton>
          <button
            type="button"
            className={`btn ${variant === 'danger' ? 'btn-danger' : 'btn-primary'}`}
            onClick={onConfirm}
            disabled={loading}
          >
            {loading && <Loader2 size={16} className="spin" />}
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * Notification Card item used inside topbar notification center and alerts.
 */
export function NotificationCard({ title, message, time, unread = false, onClick }) {
  return (
    <div
      className={`notification-card ${unread ? 'unread' : ''}`}
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      style={{ cursor: onClick ? 'pointer' : 'default' }}
    >
      <div
        style={{
          width: 34,
          height: 34,
          borderRadius: 10,
          background: unread ? 'var(--gradient-brand)' : 'var(--bg-subtle)',
          color: unread ? '#ffffff' : 'var(--text-secondary)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
        }}
      >
        <Bell size={16} />
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontWeight: 700, fontSize: 14.5, color: 'var(--text-primary)' }}>
          {title}
        </div>
        {message && (
          <div style={{ fontSize: 13.5, color: 'var(--text-secondary)', marginTop: 2 }}>
            {message}
          </div>
        )}
        {time && (
          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
            {time}
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Enterprise Data Table with search, sorting, pagination, and empty state.
 * Columns: [{ key, label, sortable?, render?: (row) => ReactNode, sortValue?: (row) => any }]
 */
export function PremiumTable({
  columns = [],
  data = [],
  searchable = true,
  searchPlaceholder = 'Search records...',
  pageSize = 10,
  emptyTitle = 'No matching records',
  emptyDescription = 'Try adjusting your search or filter criteria.',
  toolbarExtra = null,
  rowKey = (row, idx) => row.id ?? idx,
}) {
  const [query, setQuery] = useState('');
  const [sortKey, setSortKey] = useState(null);
  const [sortDir, setSortDir] = useState('asc');
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return data;
    return data.filter((row) =>
      columns.some((col) => {
        const val = col.sortValue ? col.sortValue(row) : row[col.key];
        return val != null && String(val).toLowerCase().includes(q);
      })
    );
  }, [data, query, columns]);

  const sorted = useMemo(() => {
    if (!sortKey) return filtered;
    const col = columns.find((c) => c.key === sortKey);
    const copy = [...filtered];
    copy.sort((a, b) => {
      const va = col?.sortValue ? col.sortValue(a) : a[sortKey];
      const vb = col?.sortValue ? col.sortValue(b) : b[sortKey];
      if (va == null && vb == null) return 0;
      if (va == null) return 1;
      if (vb == null) return -1;
      if (typeof va === 'number' && typeof vb === 'number') {
        return sortDir === 'asc' ? va - vb : vb - va;
      }
      return sortDir === 'asc'
        ? String(va).localeCompare(String(vb))
        : String(vb).localeCompare(String(va));
    });
    return copy;
  }, [filtered, sortKey, sortDir, columns]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paged = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return sorted.slice(start, start + pageSize);
  }, [sorted, safePage, pageSize]);

  const handleSort = (key) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
    setPage(1);
  };

  return (
    <div>
      {(searchable || toolbarExtra) && (
        <div className="table-toolbar">
          {searchable ? (
            <div className="table-search-box">
              <Search size={17} className="table-search-icon" aria-hidden="true" />
              <input
                type="search"
                className="input"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPage(1);
                }}
                placeholder={searchPlaceholder}
                aria-label={searchPlaceholder}
              />
            </div>
          ) : (
            <div />
          )}
          {toolbarExtra && <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>{toolbarExtra}</div>}
        </div>
      )}

      {paged.length === 0 ? (
        <EmptyState title={emptyTitle} description={emptyDescription} />
      ) : (
        <>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  {columns.map((col) => {
                    const isSortable = col.sortable !== false && col.key;
                    const isSorted = sortKey === col.key;
                    return (
                      <th
                        key={col.key || col.label}
                        className={isSortable ? 'sortable' : ''}
                        onClick={() => isSortable && handleSort(col.key)}
                      >
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                          {col.label}
                          {isSortable &&
                            (isSorted ? (
                              sortDir === 'asc' ? (
                                <ArrowUp size={14} />
                              ) : (
                                <ArrowDown size={14} />
                              )
                            ) : (
                              <ArrowUpDown size={13} style={{ opacity: 0.45 }} />
                            ))}
                        </span>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {paged.map((row, idx) => (
                  <tr key={rowKey(row, idx)}>
                    {columns.map((col) => (
                      <td key={col.key || col.label}>
                        {col.render ? col.render(row, idx) : row[col.key] ?? '—'}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="table-pagination">
              <span>
                Showing {(safePage - 1) * pageSize + 1}–
                {Math.min(safePage * pageSize, sorted.length)} of {sorted.length} records
              </span>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <SecondaryButton
                  size="sm"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={safePage <= 1}
                >
                  <ChevronLeft size={16} /> Prev
                </SecondaryButton>
                <span style={{ fontWeight: 600 }}>
                  Page {safePage} / {totalPages}
                </span>
                <SecondaryButton
                  size="sm"
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={safePage >= totalPages}
                >
                  Next <ChevronRight size={16} />
                </SecondaryButton>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
