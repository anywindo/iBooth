import React from 'react';

export function Label({ className = '', style, children, ...props }) {
  return (
    <label
      className={`ui-label ${className}`}
      style={{
        display: 'block',
        fontSize: '13px',
        fontWeight: '600',
        color: 'var(--ink)',
        textTransform: 'uppercase',
        letterSpacing: '0.5px',
        marginBottom: '8px',
        ...style
      }}
      {...props}
    >
      {children}
    </label>
  );
}
