import React from 'react';

export function Sidebar({ className = '', style, children, ...props }) {
  return (
    <aside
      className={`ui-sidebar panel ${className}`}
      style={{
        display: 'flex',
        flexDirection: 'column',
        minHeight: 0,
        overflowY: 'auto',
        ...style
      }}
      {...props}
    >
      {children}
    </aside>
  );
}

export function SidebarHeader({ className = '', style, title, description, subtitle, children, ...props }) {
  const desc = description ?? subtitle;
  return (
    <div
      className={`ui-sidebar-header ${className}`}
      style={{
        height: '72px',
        padding: '0 20px',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        flexShrink: 0,
        boxSizing: 'border-box',
        borderBottom: '1px solid var(--border)',
        ...style
      }}
      {...props}
    >
      {title && <h1 style={{ fontSize: '18px', fontWeight: 800, margin: 0, color: 'var(--text-h)', lineHeight: '1.2' }}>{title}</h1>}
      {desc && <p style={{ fontSize: '12px', color: 'var(--text)', margin: '3px 0 0 0', lineHeight: '1.3' }}>{desc}</p>}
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

export function SidebarItem({ className = '', style, icon, title, description, active = false, size = 'default', onClick, ...props }) {
  const isLarge = size === 'lg';
  return (
    <div
      className={`ui-sidebar-item ${active ? 'is-active' : ''} ${className}`}
      onClick={onClick}
      style={{
        padding: isLarge ? '12px 14px' : '10px 12px',
        minHeight: isLarge ? '54px' : undefined,
        borderRadius: isLarge ? '12px' : '8px',
        cursor: 'pointer',
        background: active ? 'var(--accent-bg)' : 'transparent',
        transition: 'all 0.15s ease',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: isLarge ? 'center' : undefined,
        gap: '4px',
        touchAction: isLarge ? 'manipulation' : undefined,
        boxSizing: 'border-box',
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
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: isLarge ? '12px' : '8px',
          fontWeight: 600,
          fontSize: isLarge ? '15px' : '13px',
          color: active ? 'var(--accent)' : 'var(--text-h)'
        }}
      >
        {icon && (
          <span
            className={isLarge ? 'hig-sidebar-icon' : undefined}
            style={isLarge ? undefined : { display: 'flex', color: active ? 'var(--accent)' : 'inherit' }}
          >
            {icon}
          </span>
        )}
        <span>{title}</span>
      </div>
      {description && (
        <div
          style={{
            fontSize: isLarge ? '13px' : '12px',
            color: 'var(--muted)',
            paddingLeft: icon ? (isLarge ? '46px' : '24px') : '0'
          }}
        >
          {description}
        </div>
      )}
    </div>
  );
}
