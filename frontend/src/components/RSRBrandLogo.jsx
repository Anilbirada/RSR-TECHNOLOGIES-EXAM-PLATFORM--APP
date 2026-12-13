import React from 'react';

export default function RSRBrandLogo({
  variant = 'full', // 'full' | 'compact'
  height = 36,
  maxWidth = 220,
  alt = 'RSR Technologies Official Logo',
  showAppLabel = false,
  className = '',
  style = {},
}) {
  const src = variant === 'compact'
    ? '/assets/rsr-symbol.png'
    : '/assets/rsr-technologies-logo.png';

  return (
    <span
      className={`rsr-brand-logo-wrap ${className}`}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 10,
        ...style,
      }}
    >
      <img
        src={src}
        alt={alt}
        style={{
          height,
          width: 'auto',
          maxWidth: variant === 'compact' ? height + 8 : maxWidth,
          objectFit: 'contain',
          display: 'block',
          borderRadius: 6,
        }}
      />
      {showAppLabel && (
        <span style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.15 }}>
          <span style={{ fontWeight: 800, fontSize: 13.5, color: '#0f172a', letterSpacing: '-0.01em' }}>
            RSR TECH EXAM
          </span>
          <span style={{ fontSize: 10.5, color: '#64748b', fontWeight: 600 }}>
            Assessment Platform
          </span>
        </span>
      )}
    </span>
  );
}
