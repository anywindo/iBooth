import React, { useState, useEffect } from 'react';
import { Cookie } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from './Button';
import Dialog from './Dialog';
import { isElectron } from '../core/platform.js';
import { legalPath } from '../utils/legalPaths.js';
import './LegalPageLayout.css';

export function StorageNoticeDialog() {
  const [isVisible, setIsVisible] = useState(false);
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();

  useEffect(() => {
    // Desktop users already accept cookies and terms when they download the app.
    if (isElectron()) {
      window.localStorage.setItem('ibooth-cookie-consent', 'true');
      window.dispatchEvent(new CustomEvent('ibooth:cookie-consent-resolved'));
      return;
    }

    const hasConsented = window.localStorage.getItem('ibooth-cookie-consent');
    if (!hasConsented) {
      const timer = setTimeout(() => setIsVisible(true), 1500);
      return () => clearTimeout(timer);
    }
  }, []);

  if (isElectron()) {
    return null;
  }

  const handleAccept = () => {
    window.localStorage.setItem('ibooth-cookie-consent', 'true');
    window.dispatchEvent(new CustomEvent('ibooth:cookie-consent-resolved'));
    setIsVisible(false);
  };

  const handleDecline = () => {
    window.localStorage.setItem('ibooth-cookie-consent', 'false');
    window.dispatchEvent(new CustomEvent('ibooth:cookie-consent-resolved'));
    setIsVisible(false);
  };

  const openLegal = (page) => {
    navigate(legalPath(page, i18n.language));
  };

  const footer = (
    <div style={{ display: 'flex', gap: '12px', width: '100%' }}>
      <Button onClick={handleDecline} style={{ flex: 1, background: 'transparent', color: 'var(--text-h)', border: '1px solid var(--border)' }}>
        {t('legal.decline')}
      </Button>
      <Button onClick={handleAccept} style={{ flex: 1, background: 'var(--accent)', color: '#fff' }}>
        {t('legal.accept')}
      </Button>
    </div>
  );

  const title = (
    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
      <Cookie size={24} color="var(--accent)" />
      <span>{t('legal.cookieTitle')}</span>
    </div>
  );

  return (
    <Dialog
      isOpen={isVisible}
      onClose={() => {}}
      title={title}
      footer={footer}
      size="md"
      closeOnOverlayClick={false}
      showCloseButton={false}
    >
      <p style={{ margin: 0, fontSize: '0.95rem', color: 'var(--text)', lineHeight: '1.5' }}>
        {t('legal.cookieBody')}{' '}
        <button type="button" className="legal-inline-link" onClick={() => openLegal('cookies')}>
          {t('info.cookieName')}
        </button>
        {', '}
        <button type="button" className="legal-inline-link" onClick={() => openLegal('privacy')}>
          {t('info.privacyName')}
        </button>
        {', '}
        {t('download.consentAnd')}{' '}
        <button type="button" className="legal-inline-link" onClick={() => openLegal('terms')}>
          {t('info.termsName')}
        </button>
        .
      </p>
    </Dialog>
  );
}
