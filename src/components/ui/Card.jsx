import React from 'react';

export function Card({ className = '', style, children, ...props }) {
  return (
    <div
      className={`card ${className}`}
      style={{
        background: 'var(--panel)',
        border: '1px solid var(--line)',
        borderRadius: '8px',
        ...style
      }}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardHeader({ className = '', style, children, ...props }) {
  return (
    <div
      className={`card-header ${className}`}
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        padding: '32px 32px 0 32px',
        marginBottom: '16px',
        ...style
      }}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardTitle({ className = '', style, children, ...props }) {
  return (
    <h3
      className={`card-title ${className}`}
      style={{
        fontSize: '16px',
        fontWeight: '700',
        color: 'var(--ink)',
        margin: '0 0 4px 0',
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        ...style
      }}
      {...props}
    >
      {children}
    </h3>
  );
}

export function CardDescription({ className = '', style, children, ...props }) {
  return (
    <p
      className={`card-description ${className}`}
      style={{
        fontSize: '14px',
        color: 'var(--muted)',
        margin: 0,
        ...style
      }}
      {...props}
    >
      {children}
    </p>
  );
}

export function CardContent({ className = '', style, children, ...props }) {
  return (
    <div
      className={`card-content ${className}`}
      style={{
        padding: '32px',
        ...style
      }}
      {...props}
    >
      {children}
    </div>
  );
}
