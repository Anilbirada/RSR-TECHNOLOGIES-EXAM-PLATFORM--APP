import React from 'react';

const PALETTE = [
  'linear-gradient(90deg, #2563EB 0%, #7C3AED 100%)',
  'linear-gradient(90deg, #1D4ED8 0%, #3B82F6 100%)',
  'linear-gradient(90deg, #06B6D4 0%, #2563EB 100%)',
  'linear-gradient(90deg, #7C3AED 0%, #8B5CF6 100%)',
  'linear-gradient(90deg, #059669 0%, #0D9488 100%)',
];

/**
 * Clean enterprise horizontal BarChart with high-contrast labels and gradient bars.
 */
export function BarChart({
  data,
  items,
  labelKey = 'label',
  valueKey = 'value',
  max,
  unit = '%',
  title,
  subtitle,
}) {
  const chartData = data || items || [];
  if (!chartData || chartData.length === 0) {
    return (
      <div style={{ padding: '24px 0', textAlign: 'center', color: 'var(--text-muted)', fontSize: 15 }}>
        No analytics data available yet.
      </div>
    );
  }

  const computedMax =
    max ??
    Math.max(
      1,
      ...chartData.map((d) => Number(d[valueKey] ?? 0))
    );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {(title || subtitle) && (
        <div>
          {title && <h4 className="heading-card">{title}</h4>}
          {subtitle && <div style={{ fontSize: 13.5, color: 'var(--text-muted)', marginTop: 2 }}>{subtitle}</div>}
        </div>
      )}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 13 }}>
        {chartData.map((item, idx) => {
          const val = Number(item[valueKey] ?? 0);
          const pct = Math.max(2, Math.min(100, (val / computedMax) * 100));
          const bg = PALETTE[idx % PALETTE.length];
          return (
            <div key={`${item[labelKey]}-${idx}`} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                <span style={{ fontSize: 14.5, fontWeight: 600, color: 'var(--text-primary)' }}>
                  {item[labelKey]}
                </span>
                <span style={{ fontSize: 14.5, fontWeight: 700, color: 'var(--primary-deep)' }}>
                  {Number.isInteger(val) ? val : val.toFixed(1)}{unit}
                </span>
              </div>
              <div
                style={{
                  height: 10,
                  borderRadius: 999,
                  background: 'var(--bg-subtle)',
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    width: `${pct}%`,
                    height: '100%',
                    borderRadius: 999,
                    background: bg,
                    transition: 'width 0.45s cubic-bezier(0.22, 1, 0.36, 1)',
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Clean SVG DonutChart for pass/fail or completion distribution.
 */
export function DonutChart({ percentage = 0, label = 'Pass Rate', sublabel = '', color = '#2563EB' }) {
  const clamped = Math.max(0, Math.min(100, Number(percentage) || 0));
  const r = 44;
  const c = 2 * Math.PI * r;
  const offset = c - (clamped / 100) * c;

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
      <svg width="112" height="112" viewBox="0 0 112 112" aria-label={`${label}: ${clamped}%`}>
        <circle cx="56" cy="56" r={r} fill="none" stroke="#F1F5F9" strokeWidth="12" />
        <circle
          cx="56"
          cy="56"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="12"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
          transform="rotate(-90 56 56)"
        />
        <text
          x="56"
          y="60"
          textAnchor="middle"
          fontSize="20"
          fontWeight="800"
          fill="#111827"
        >
          {Math.round(clamped)}%
        </text>
      </svg>
      <div>
        <div style={{ fontSize: 17, fontWeight: 700, color: 'var(--text-primary)' }}>{label}</div>
        {sublabel && <div style={{ fontSize: 14, color: 'var(--text-secondary)', marginTop: 2 }}>{sublabel}</div>}
      </div>
    </div>
  );
}
