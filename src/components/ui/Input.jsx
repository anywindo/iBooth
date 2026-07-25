import React from 'react';

export function Input({ className = '', style, type = 'text', ...props }) {
  return (
    <input
      type={type}
      className={`ui-input ${className}`}
      style={{
        width: '100%',
        padding: '12px 14px',
        border: '1px solid var(--border)',
        borderRadius: '8px',
        background: 'var(--bg)',
        color: 'var(--ink)',
        fontSize: '15px',
        outline: 'none',
        transition: 'all 0.15s ease',
        boxSizing: 'border-box',
        ...style
      }}
      onFocus={(e) => {
        e.target.style.borderColor = 'var(--accent)';
        e.target.style.boxShadow = '0 0 0 3px var(--accent-bg)';
      }}
      onBlur={(e) => {
        e.target.style.borderColor = style?.borderColor || 'var(--border)';
        e.target.style.boxShadow = 'none';
      }}
      {...props}
    />
  );
}
