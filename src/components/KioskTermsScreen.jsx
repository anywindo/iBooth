import React, { useEffect, useRef, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import ReactMarkdown from 'react-markdown';
import { ArrowLeft, CheckCircle2, ArrowDown, Languages } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toggleLanguage } from '../i18n.js';
import { DEFAULT_KIOSK_SETTINGS } from '../core/constants.js';
import termsContentEn from '../assets/legal/terms.md?raw';
import privacyContentEn from '../assets/legal/privacy.md?raw';
import termsContentId from '../assets/legal/terms.id.md?raw';
import privacyContentId from '../assets/legal/privacy.id.md?raw';

function getContrastTextColor(hexColor) {
  if (!hexColor || typeof hexColor !== 'string') return '#ffffff';
  const clean = hexColor.replace('#', '');
  if (clean.length !== 6 && clean.length !== 3) return '#ffffff';
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return '#ffffff';
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.62 ? '#0f172a' : '#ffffff';
}

export function KioskTermsScreen({
  isOpen,
  settings,
  onAccept,
  onBack,
  onOpenSettings,
  isPreview = false
}) {
  const { t, i18n } = useTranslation();
  const cfg = { ...DEFAULT_KIOSK_SETTINGS, ...(settings || {}) };
  const scrollRef = useRef(null);
  const [hasScrolledToBottom, setHasScrolledToBottom] = useState(false);
  const accent = cfg.welcomeAccentColor || '#6d28d9';
  const buttonTextColor = getContrastTextColor(accent);
  const displayTitle = !cfg.termsTitle || cfg.termsTitle === DEFAULT_KIOSK_SETTINGS.termsTitle
    ? t('kiosk.terms.title')
    : cfg.termsTitle;

  const termsContent = i18n.language === 'id' ? termsContentId : termsContentEn;
  const privacyContent = i18n.language === 'id' ? privacyContentId : privacyContentEn;
  const combinedMarkdown = (cfg.customTermsMarkdown || '').trim()
    ? cfg.customTermsMarkdown
    : `${termsContent.trim()}\n\n---\n\n${privacyContent.trim()}`;

  const checkScrollPosition = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    if (el.scrollHeight <= el.clientHeight + 24) {
      setHasScrolledToBottom(true);
      return;
    }
    if (el.scrollTop + el.clientHeight >= el.scrollHeight - 24) {
      setHasScrolledToBottom(true);
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    setHasScrolledToBottom(false);
    const id = requestAnimationFrame(() => {
      if (scrollRef.current) scrollRef.current.scrollTop = 0;
      checkScrollPosition();
    });
    return () => cancelAnimationFrame(id);
  }, [isOpen, combinedMarkdown, checkScrollPosition]);

  const handleScrollDownClick = () => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ x: '100%' }}
          animate={{ x: 0 }}
          exit={{ x: '-100%' }}
          transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 9010,
            WebkitAppRegion: 'no-drag',
            display: 'flex',
            flexDirection: 'column',
            backgroundColor: '#ffffff',
            color: '#0f172a',
            overflow: 'hidden'
          }}
        >
          {/* Full-width top header */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 16,
              padding: '20px 32px',
              borderBottom: '1px solid #e2e8f0',
              backgroundColor: '#f8fafc',
              flexShrink: 0
            }}
          >
            <div style={{ textAlign: 'left' }}>
              <h1 style={{ margin: 0, fontSize: 28, fontWeight: 800, color: '#0f172a' }}>
                {displayTitle}
              </h1>
              <p style={{ margin: '2px 0 0', fontSize: 16, color: '#64748b' }}>
                {isPreview
                  ? t('kiosk.terms.preview')
                  : t('kiosk.terms.subtitle')}
              </p>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <button
                type="button"
                onClick={toggleLanguage}
                aria-label={t('common.language')}
                title={t('common.language')}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '12px 14px',
                  minHeight: 'auto',
                  minWidth: 'auto',
                  border: 'none',
                  borderRadius: 10,
                  background: 'transparent',
                  boxShadow: 'none',
                  color: '#334155',
                  fontSize: 16,
                  fontWeight: 700,
                  cursor: 'pointer'
                }}
              >
                <Languages size={22} />
                <span>{i18n.language === 'id' ? 'ID' : 'EN'}</span>
              </button>
              {onBack && (
                <button
                  type="button"
                  onClick={onBack}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 8,
                    padding: '14px 22px',
                    borderRadius: 12,
                    border: '1px solid #cbd5e1',
                    background: '#ffffff',
                    color: '#334155',
                    fontSize: 18,
                    fontWeight: 600,
                    cursor: 'pointer'
                  }}
                >
                  <ArrowLeft size={20} /> {t('kiosk.terms.back')}
                </button>
              )}
            </div>
          </div>

          {/* Full-screen scrollable legal content */}
          <div
            ref={scrollRef}
            onScroll={checkScrollPosition}
            style={{
              flex: 1,
              overflowY: 'auto',
              padding: '36px 24px 48px',
              WebkitOverflowScrolling: 'touch'
            }}
          >
            <div
              className="kiosk-terms-content"
              style={{
                maxWidth: 1040,
                margin: '0 auto',
                fontSize: 20,
                lineHeight: 1.75,
                color: '#1e293b',
                textAlign: 'left'
              }}
            >
              <ReactMarkdown
                components={{
                  // Block links on the kiosk: render link text only, with no clickable target
                  a: ({ children }) => <span>{children}</span>,
                }}
              >
                {combinedMarkdown}
              </ReactMarkdown>
            </div>
          </div>

          {/* Full-width sticky footer */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 16,
              height: 96,
              boxSizing: 'border-box',
              padding: '0 32px',
              borderTop: '1px solid #e2e8f0',
              backgroundColor: '#f8fafc',
              flexShrink: 0
            }}
          >
            {!hasScrolledToBottom ? (
              <button
                type="button"
                onClick={handleScrollDownClick}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '8px 0',
                  border: 'none',
                  background: 'transparent',
                  color: '#475569',
                  fontSize: 18,
                  fontWeight: 600,
                  cursor: 'pointer'
                }}
              >
                <ArrowDown size={20} /> {t('kiosk.terms.scrollHint')}
              </button>
            ) : (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 18, fontWeight: 600, color: '#059669' }}>
                <CheckCircle2 size={22} /> {t('kiosk.terms.ready')}
              </span>
            )}

            <button
              type="button"
              disabled={!hasScrolledToBottom}
              onClick={() => onAccept?.()}
              style={{
                padding: '16px 40px',
                borderRadius: 999,
                border: 'none',
                backgroundColor: hasScrolledToBottom ? accent : '#cbd5e1',
                color: hasScrolledToBottom ? buttonTextColor : '#64748b',
                fontSize: 18,
                fontWeight: 700,
                cursor: hasScrolledToBottom ? 'pointer' : 'not-allowed',
                transition: 'background-color 0.2s ease'
              }}
            >
              {t('kiosk.terms.accept')}
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
