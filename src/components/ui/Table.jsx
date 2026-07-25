import React from 'react';

export function Table({ className = '', style, children, ...props }) {
  return (
    <div
      className={`ui-table-container ${className}`}
      style={{
        overflowX: 'auto',
        background: 'var(--panel)',
        border: '1px solid var(--line)',
        borderRadius: '8px',
        ...style
      }}
    >
      <table
        style={{
          width: '100%',
          borderCollapse: 'collapse',
          textAlign: 'left'
        }}
        {...props}
      >
        {children}
      </table>
    </div>
  );
}

export function TableHeader({ className = '', style, children, ...props }) {
  return (
    <thead
      className={`ui-table-header ${className}`}
      style={{
        borderBottom: '1px solid var(--line)',
        background: 'var(--bg)',
        ...style
      }}
      {...props}
    >
      {children}
    </thead>
  );
}

export function TableBody({ className = '', style, children, ...props }) {
  return <tbody className={`ui-table-body ${className}`} style={style} {...props}>{children}</tbody>;
}

export function TableRow({ className = '', style, children, interactive = false, ...props }) {
  const rowStyle = {
    borderBottom: '1px solid var(--line)',
    transition: 'background 0.15s ease',
    cursor: interactive ? 'pointer' : 'default',
    ...style
  };

  return (
    <tr
      className={`ui-table-row ${className}`}
      style={rowStyle}
      onMouseOver={(e) => interactive && (e.currentTarget.style.background = 'var(--bg)')}
      onMouseOut={(e) => interactive && (e.currentTarget.style.background = 'transparent')}
      {...props}
    >
      {children}
    </tr>
  );
}

export function TableHead({ className = '', style, children, ...props }) {
  return (
    <th
      className={`ui-table-head ${className}`}
      style={{
        padding: '12px 16px',
        fontWeight: '600',
        color: 'var(--muted)',
        fontSize: '12px',
        textTransform: 'uppercase',
        ...style
      }}
      {...props}
    >
      {children}
    </th>
  );
}

export function TableCell({ className = '', style, children, ...props }) {
  return (
    <td
      className={`ui-table-cell ${className}`}
      style={{
        padding: '12px 16px',
        ...style
      }}
      {...props}
    >
      {children}
    </td>
  );
}
