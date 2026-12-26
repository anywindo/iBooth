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
        border: '1px solid #e2e8f0',
        borderRadius: 999,
        background: '#f1f5f9',
        color: '#475569',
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
