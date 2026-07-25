import React from 'react';

export function Select({ className = '', style, children, ...props }) {
  return (
    <select
      className={`ui-select ${className}`}
      style={{
        padding: '6px 12px',
        borderRadius: '6px',
        border: '1px solid var(--border)',
        background: 'linear-gradient(180deg, var(--bg) 0%, var(--border) 100%)',
        boxShadow: '0 1px 2px rgba(0,0,0,0.05), inset 0 1px 0 rgba(255,255,255,0.4)',
        color: 'var(--ink)',
        fontSize: '13px',
        fontWeight: 600,
        outline: 'none',
        cursor: 'pointer',
        textShadow: '0 1px 0 rgba(255,255,255,0.8)',
        ...style
      }}
      {...props}
    >
      {children}
    </select>
  );
}
