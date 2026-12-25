import React from 'react';

export function KioskIconButton({
  children,
  disabled = false,
  size = 40,
  style,
  ...props
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      style={{
        width: size,
        height: size,
        minHeight: 'auto',
        minWidth: 'auto',
        flexShrink: 0,
        border: 'none',
        borderRadius: 999,
        background: 'rgba(255, 255, 255, 0.08)',
        color: 'rgba(248, 250, 252, 0.75)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 0,
        boxShadow: 'none',
        cursor: disabled ? 'not-allowed' : 'pointer',
        ...style,
      }}
      {...props}
    >
      {children}
    </button>
  );
}
