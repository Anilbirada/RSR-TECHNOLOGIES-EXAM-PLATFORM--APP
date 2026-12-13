import React from 'react';

export function BarChart({ items = [], labelKey = 'label', valueKey = 'value', suffix = '%' }) {
  if (!items.length) {
    return <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>No data available yet.</p>;
  }
  const maxVal = Math.max(100, ...items.map((i) => Number(i[valueKey] || 0)));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {items.map((item, idx) => {
        const val = Number(item[valueKey] || 0);
        const pct = Math.min(100, Math.max(2, (val / maxVal) * 100));
        return (
          <div key={idx}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 4 }}>
              <span style={{ fontWeight: 600 }}>{item[labelKey]}</span>
              <span style={{ color: 'var(--text-secondary)', fontWeight: 700 }}>{val}{suffix}</span>
            </div>
            <div style={{ height: 10, borderRadius: 999, background: 'var(--bg-subtle)', overflow: 'hidden' }}>
              <div
                style={{
                  width: `${pct}%`,
                  height: '100%',
                  borderRadius: 999,
                  background: 'linear-gradient(90deg, #2563eb, #7c3aed)',
                  transition: 'width 0.4s ease',
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
