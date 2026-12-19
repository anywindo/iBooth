import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Languages } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toggleLanguage } from '../i18n.js';
import { DEFAULT_KIOSK_SETTINGS } from '../core/constants.js';
import whiteLogo from '../assets/ibootlogo-cw.png';

function getContrastTextColor(hexColor) {
  if (!hexColor || typeof hexColor !== 'string') return '#ffffff';
  const clean = hexColor.replace('#', '');
  if (clean.length !== 6 && clean.length !== 3) return '#ffffff';
  const full = clean.length === 3
    ? clean.split('').map((c) => c + c).join('')
    : clean;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return '#ffffff';
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.62 ? '#0f172a' : '#ffffff';
}

export function KioskWelcomeScreen({
  isOpen,
  settings,
  onStart,
  onOpenSettings,
  isPreview = false
}) {
  const { t, i18n } = useTranslation();
  const cfg = { ...DEFAULT_KIOSK_SETTINGS, ...(settings || {}) };
  const hasImageBg = cfg.welcomeBackgroundType === 'image' && Boolean(cfg.welcomeBackgroundImage);
  const buttonTextColor = getContrastTextColor(cfg.welcomeAccentColor);
  const overlayAlpha = Math.min(0.9, Math.max(0, Number(cfg.welcomeOverlayOpacity) || 0));
  const displayTitle = !cfg.welcomeTitle || cfg.welcomeTitle === DEFAULT_KIOSK_SETTINGS.welcomeTitle
    ? t('kiosk.welcome.title')
    : cfg.welcomeTitle;
  const displaySubtitle = !cfg.welcomeSubtitle || cfg.welcomeSubtitle === DEFAULT_KIOSK_SETTINGS.welcomeSubtitle
    ? t('kiosk.welcome.subtitle')
    : cfg.welcomeSubtitle;
  const displayButtonText = !cfg.welcomeButtonText || cfg.welcomeButtonText === DEFAULT_KIOSK_SETTINGS.welcomeButtonText
    ? t('kiosk.welcome.button')
    : cfg.welcomeButtonText;

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          role="button"
          tabIndex={0}
          aria-label={cfg.welcomeButtonText || 'Start'}
          initial={{ x: '100%' }}
          animate={{ x: 0 }}
          exit={{ x: '-100%' }}
          transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
          onClick={() => onStart?.()}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onStart?.();
            }
          }}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 9000,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '40px 24px',
            textAlign: 'center',
            cursor: 'pointer',
            userSelect: 'none',
            backgroundColor: cfg.welcomeBackgroundColor || '#0f172a',
            backgroundImage: hasImageBg ? `url(${cfg.welcomeBackgroundImage})` : undefined,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
            backgroundRepeat: 'no-repeat',
            color: cfg.welcomeTextColor || '#ffffff',
            overflow: 'hidden'
          }}
        >
          {hasImageBg && (
            <div
              aria-hidden="true"
              style={{
                position: 'absolute',
                inset: 0,
                backgroundColor: `rgba(0, 0, 0, ${overlayAlpha})`,
                pointerEvents: 'none'
              }}
            />
          )}

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              toggleLanguage();
            }}
            aria-label={t('common.language')}
            title={t('common.language')}
            style={{
              position: 'absolute',
              top: 20,
              right: 20,
              zIndex: 3,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '8px 12px',
              minHeight: 'auto',
              minWidth: 'auto',
              border: 'none',
              borderRadius: 10,
              background: 'transparent',
              boxShadow: 'none',
              color: cfg.welcomeTextColor || '#ffffff',
              fontSize: 13,
              fontWeight: 700,
              cursor: 'pointer'
            }}
          >
            <Languages size={17} />
            <span>{i18n.language === 'id' ? 'ID' : 'EN'}</span>
          </button>

          {isPreview && (
            <div
              style={{
                position: 'absolute',
                top: 20,
                left: 20,
                zIndex: 2,
                fontSize: 13,
                fontWeight: 600,
                color: cfg.welcomeTextColor || '#ffffff',
                opacity: 0.8
              }}
            >
              {t('kiosk.welcome.preview')}
            </div>
          )}

          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12, scale: 0.98 }}
            transition={{ duration: 0.35, ease: 'easeOut' }}
            style={{
              position: 'relative',
              zIndex: 2,
              maxWidth: 760,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 20
            }}
          >
            <img
              src={cfg.welcomeLogoUrl || whiteLogo}
              alt={cfg.welcomeLogoUrl ? 'Brand Logo' : 'iBooth'}
              style={{
                maxHeight: cfg.welcomeLogoUrl ? 120 : 64,
                maxWidth: 320,
                width: 'auto',
                height: 'auto',
                objectFit: 'contain',
                marginBottom: 8
              }}
              draggable="false"
            />

            {displayTitle && (
              <h1
                style={{
                  margin: 0,
                  fontSize: 'clamp(32px, 5vw, 56px)',
                  fontWeight: 800,
                  lineHeight: 1.12,
                  letterSpacing: '-0.02em',
                  color: cfg.welcomeTextColor || '#ffffff',
                  textShadow: hasImageBg ? '0 2px 18px rgba(0,0,0,0.35)' : undefined
                }}
              >
                {displayTitle}
              </h1>
            )}

            {displaySubtitle && (
              <p
                style={{
                  margin: 0,
                  fontSize: 'clamp(16px, 2.2vw, 22px)',
                  lineHeight: 1.5,
                  opacity: 0.88,
                  maxWidth: 580,
                  color: cfg.welcomeTextColor || '#ffffff',
                  textShadow: hasImageBg ? '0 1px 10px rgba(0,0,0,0.3)' : undefined
                }}
              >
                {displaySubtitle}
              </p>
            )}

            <motion.button
              type="button"
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
              onClick={(e) => {
                e.stopPropagation();
                onStart?.();
              }}
              style={{
                marginTop: 16,
                padding: '18px 42px',
                borderRadius: 999,
                border: 'none',
                backgroundColor: cfg.welcomeAccentColor || '#6d28d9',
                color: buttonTextColor,
                fontSize: 'clamp(16px, 2vw, 20px)',
                fontWeight: 700,
                cursor: 'pointer',
                boxShadow: '0 14px 34px rgba(0, 0, 0, 0.3)',
                letterSpacing: '0.01em'
              }}
            >
              {displayButtonText}
            </motion.button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
