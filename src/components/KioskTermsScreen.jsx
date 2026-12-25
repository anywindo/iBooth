import React, { useEffect, useRef, useState, useCallback } from 'react';
import ReactMarkdown from 'react-markdown';
import { CheckCircle2, ArrowDown } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { DEFAULT_KIOSK_SETTINGS } from '../core/constants.js';
import termsContentEn from '../assets/legal/terms.md?raw';
import privacyContentEn from '../assets/legal/privacy.md?raw';
import termsContentId from '../assets/legal/terms.id.md?raw';
import privacyContentId from '../assets/legal/privacy.id.md?raw';
import {
  getContrastTextColor,
  KioskButton,
  KioskFooter,
  KioskHeader,
  KioskSlideOverlay,
} from './kiosk/index.js';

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
    <KioskSlideOverlay
      isOpen={isOpen}
      zIndex={9010}
      style={{
        display: 'flex',
        flexDirection: 'column',
        backgroundColor: '#ffffff',
        color: '#0f172a',
      }}
    >
      <KioskHeader
        title={displayTitle}
        subtitle={isPreview ? t('kiosk.terms.preview') : t('kiosk.terms.subtitle')}
        onBack={onBack}
        backLabel={t('kiosk.terms.back')}
      />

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

      <KioskFooter>
        {!hasScrolledToBottom ? (
          <KioskButton variant="text" onClick={handleScrollDownClick}>
            <ArrowDown size={20} /> {t('kiosk.terms.scrollHint')}
          </KioskButton>
        ) : (
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 18, fontWeight: 600, color: '#059669' }}>
            <CheckCircle2 size={22} /> {t('kiosk.terms.ready')}
          </span>
        )}

        <KioskButton
          variant="accent"
          accent={accent}
          textColor={buttonTextColor}
          disabled={!hasScrolledToBottom}
          onClick={() => onAccept?.()}
        >
          {t('kiosk.terms.accept')}
        </KioskButton>
      </KioskFooter>
    </KioskSlideOverlay>
  );
}
