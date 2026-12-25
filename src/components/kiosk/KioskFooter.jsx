import React from 'react';
import { KIOSK_FOOTER_HEIGHT } from './kioskTheme.js';

export function KioskFooter({ children }) {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 16,
        height: KIOSK_FOOTER_HEIGHT,
        boxSizing: 'border-box',
        padding: '0 32px',
        borderTop: '1px solid #e2e8f0',
        backgroundColor: '#f8fafc',
        flexShrink: 0,
      }}
    >
      {children}
    </div>
  );
}
