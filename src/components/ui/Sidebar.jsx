import React from 'react';

export function Sidebar({ className = '', style, children, ...props }) {
  return (
    <aside
      className={`ui-sidebar panel ${className}`}
      style={{
        display: 'flex',
        flexDirection: 'column',
        ...style
      }}
      {...props}
    >
      {children}
    </aside>
  );
}

export function SidebarHeader({ className = '', style, title, description, children, ...props }) {
  return (
    <div
      className={`ui-sidebar-header ${className}`}
      style={{
        padding: '24px 20px 16px 20px',
        borderBottom: '1px solid var(--border)',
        ...style
      }}
      {...props}
    >
      {title && <h1 style={{ fontSize: '20px', fontWeight: 800, margin: 0, color: 'var(--text-h)', lineHeight: '1.2' }}>{title}</h1>}
      {description && <p style={{ fontSize: '12px', color: 'var(--text)', margin: '8px 0 0 0', lineHeight: '1.4' }}>{description}</p>}
      {children}
    </div>
  );
}

export function SidebarGroup({ className = '', style, title, children, ...props }) {
  return (
    <div
      className={`ui-sidebar-group panel-section ${className}`}
      style={{
        padding: '16px 20px',
        ...style
      }}
      {...props}
    >
      {title && (
        <h2 style={{ fontSize: '11px', fontWeight: 700, margin: '0 0 12px 0', color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
          {title}
        </h2>
      )}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
        {children}
      </div>
    </div>
  );
}

export function SidebarItem({ className = '', style, icon, title, description, active = false, onClick, ...props }) {
  return (
    <div
      className={`ui-sidebar-item ${className}`}
      onClick={onClick}
      style={{
        padding: '10px 12px',
        borderRadius: '8px',
        cursor: 'pointer',
        background: active ? 'var(--accent-bg)' : 'transparent',
        transition: 'all 0.15s ease',
        display: 'flex',
        flexDirection: 'column',
        gap: '4px',
        ...style
      }}
      onMouseOver={(e) => {
        if (!active) {
          e.currentTarget.style.background = 'var(--code-bg)';
        }
      }}
      onMouseOut={(e) => {
        if (!active) {
          e.currentTarget.style.background = 'transparent';
        }
      }}
      {...props}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 600, fontSize: '13px', color: active ? 'var(--accent)' : 'var(--text-h)' }}>
        {icon && <span style={{ display: 'flex', color: active ? 'var(--accent)' : 'inherit' }}>{icon}</span>}
        {title}
      </div>
      {description && (
        <div style={{ fontSize: '12px', color: 'var(--muted)', paddingLeft: icon ? '24px' : '0' }}>
          {description}
        </div>
      )}
    </div>
  );
}
