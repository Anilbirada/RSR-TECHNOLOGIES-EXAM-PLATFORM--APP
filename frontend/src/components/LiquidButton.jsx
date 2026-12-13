import React, { useRef } from 'react';

export default function LiquidButton({
  children,
  variant = 'primary', // 'primary' | 'glass' | 'subtle'
  size = 'md', // 'sm' | 'md'
  loading = false,
  disabled = false,
  className = '',
  onClick,
  type = 'button',
  style = {},
  ...rest
}) {
  const btnRef = useRef(null);

  function handleMouseMove(e) {
    const el = btnRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    el.style.setProperty('--mx', `${e.clientX - rect.left}px`);
    el.style.setProperty('--my', `${e.clientY - rect.top}px`);
  }

  return (
    <button
      ref={btnRef}
      type={type}
      disabled={disabled || loading}
      onClick={onClick}
      onMouseMove={handleMouseMove}
      className={`liquid-btn liquid-btn-${variant} liquid-btn-${size} ${loading ? 'is-loading' : ''} ${className}`}
      style={style}
      {...rest}
    >
      <span className="liquid-btn-shine" aria-hidden="true" />
      <span className="liquid-btn-content">
        {loading && <span className="liquid-spinner" aria-hidden="true" />}
        {children}
      </span>
    </button>
  );
}
