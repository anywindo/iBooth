import React from 'react';

export function HigSettingsPane({ children, className = '' }) {
  return (
    <div className={`hig-settings-pane ${className}`}>
      {children}
    </div>
  );
}

export function HigSettingsHeader({ icon, title, subtitle, action }) {
  return (
    <header className="hig-pane-header">
      <div className="hig-pane-header-main">
        {icon && <div className="hig-pane-icon">{icon}</div>}
        <div className="hig-pane-title-wrap">
          <h2 className="hig-pane-title">{title}</h2>
          {subtitle && <p className="hig-pane-subtitle">{subtitle}</p>}
        </div>
      </div>
      {action && <div className="hig-pane-action">{action}</div>}
    </header>
  );
}

export function HigSettingsSection({ title, action, footer, children, className = '' }) {
  return (
    <section className={`hig-section ${className}`}>
      {(title || action) && (
        <div className="hig-section-header">
          {title && <h3 className="hig-section-title">{title}</h3>}
          {action && <div className="hig-section-action">{action}</div>}
        </div>
      )}
      <div className="hig-group">
        {children}
      </div>
      {footer && <p className="hig-section-footer">{footer}</p>}
    </section>
  );
}

export function HigSettingsRow({
  label,
  description,
  htmlFor,
  icon,
  stacked = false,
  align = 'center',
  children,
  className = '',
}) {
  const LabelTag = htmlFor ? 'label' : 'span';
  const hasInfo = Boolean(label || description || icon);
  return (
    <div
      className={`hig-row ${stacked ? 'hig-row--stacked' : ''} ${align === 'start' ? 'hig-row--align-start' : ''} ${!hasInfo ? 'hig-row--actions' : ''} ${className}`}
    >
      {hasInfo && (
        <div className="hig-row-info">
          {icon && <span className="hig-row-icon">{icon}</span>}
          <div className="hig-row-text">
            {label && (
              <LabelTag
                {...(htmlFor ? { htmlFor } : {})}
                className="hig-row-label"
              >
                {label}
              </LabelTag>
            )}
            {description && <span className="hig-row-desc">{description}</span>}
          </div>
        </div>
      )}
      {children != null && <div className="hig-row-control">{children}</div>}
    </div>
  );
}

export function HigSwitch({ id, checked = false, onChange, disabled = false, ariaLabel }) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={Boolean(checked)}
      aria-label={ariaLabel}
      disabled={disabled}
      className={`hig-switch ${checked ? 'is-checked' : ''}`}
      onClick={() => {
        if (!disabled && onChange) {
          onChange(!checked);
        }
      }}
    >
      <span className="hig-switch-thumb" />
    </button>
  );
}
