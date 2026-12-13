import React from 'react';

const PARTICLES = [
  { size: 28, top: '16%', left: '10%', delay: '0s' },
  { size: 20, top: '42%', left: '48%', delay: '1.8s' },
  { size: 34, top: '70%', left: '16%', delay: '3.2s' },
  { size: 24, top: '26%', right: '12%', delay: '1.2s' },
  { size: 30, top: '74%', right: '18%', delay: '2.5s' },
];

export default function InstitutionalBackground() {
  return (
    <div className="dsatm-bg-layer" aria-hidden="true">
      <div className="dsatm-grid-overlay" />
      <div className="dsatm-wave" />
      <div className="dsatm-wave dsatm-wave-secondary" />
      {PARTICLES.map((p, i) => (
        <span
          key={i}
          className="dsatm-particle"
          style={{
            width: p.size,
            height: p.size,
            top: p.top,
            left: p.left,
            right: p.right,
            animationDelay: p.delay,
          }}
        />
      ))}
    </div>
  );
}
