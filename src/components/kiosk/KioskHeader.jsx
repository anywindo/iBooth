import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { KioskLanguageToggle } from './KioskLanguageToggle.jsx';
import { KioskButton } from './KioskButton.jsx';

export function KioskHeader({
  title,
  subtitle,
  onBack,
  backLabel,
}) {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 16,
        padding: '20px 32px',
        borderBottom: '1px solid #e2e8f0',
        backgroundColor: '#f8fafc',
        flexShrink: 0,
      }}
    >
      <div style={{ textAlign: 'left' }}>
        <h1 style={{ margin: 0, fontSize: 28, fontWeight: 800, color: '#0f172a' }}>
          {title}
        </h1>
        {subtitle ? (
          <p style={{ margin: '2px 0 0', fontSize: 16, color: '#64748b' }}>
            {subtitle}
          </p>
        ) : null}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <KioskLanguageToggle variant="header" />
        {onBack && (
          <KioskButton variant="outline" onClick={onBack}>
            <ArrowLeft size={20} /> {backLabel}
          </KioskButton>
        )}
      </div>
    </div>
  );
}
