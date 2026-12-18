import React from 'react';
import { Button } from '../Button.jsx';

export function SaveSuccessModal({ isOpen, onContinue, onGoCatalog }) {
  if (!isOpen) return null;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(0,0,0,0.6)',
        zIndex: 9999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        backdropFilter: 'blur(3px)'
      }}
    >
      <div
        style={{
          background: 'var(--panel)',
          padding: '24px',
          borderRadius: '12px',
          maxWidth: '400px',
          width: '90vw',
          border: '1px solid var(--border)'
        }}
      >
        <h3 style={{ margin: '0 0 12px 0', fontSize: '18px' }}>Template Saved</h3>
        <p style={{ margin: '0 0 24px 0', fontSize: '14px', color: 'var(--muted)' }}>
          Your template has been successfully saved. What would you like to do next?
        </p>
        <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end' }}>
          <Button variant="secondary" onClick={onContinue}>
            Continue Editing
          </Button>
          <Button variant="primary" onClick={onGoCatalog}>
            Go to Catalog
          </Button>
        </div>
      </div>
    </div>
  );
}
