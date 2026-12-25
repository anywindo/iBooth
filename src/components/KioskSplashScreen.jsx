import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Clock, Languages } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toggleLanguage } from '../i18n.js';
import { DEFAULT_KIOSK_SETTINGS } from '../core/constants.js';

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

export function KioskSplashScreen({
  isOpen,
  settings,
  onStart,
  onOpenSettings
}) {
  const { t, i18n } = useTranslation();
  const cfg = { ...DEFAULT_KIOSK_SETTINGS, ...(settings || {}) };
  const minutes = Math.max(0, Number(cfg.sessionDurationMinutes) || 0);
  const accent = cfg.welcomeAccentColor || '#6d28d9';
  const buttonTextColor = getContrastTextColor(accent);
  const textColor = cfg.welcomeTextColor || '#ffffff';
  const hasImageBg = cfg.welcomeBackgroundType === 'image' && Boolean(cfg.welcomeBackgroundImage);
  const overlayAlpha = Math.min(0.9, Math.max(0, Number(cfg.welcomeOverlayOpacity) || 0));

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          role="button"
          tabIndex={0}
          aria-label="Start your session"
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
            zIndex: 9020,
            WebkitAppRegion: 'no-drag',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '48px 28px',
            backgroundColor: cfg.welcomeBackgroundColor || '#0f172a',
            backgroundImage: hasImageBg ? `url(${cfg.welcomeBackgroundImage})` : undefined,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
            backgroundRepeat: 'no-repeat',
            color: textColor,
            textAlign: 'center',
            cursor: 'pointer',
            userSelect: 'none'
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
              color: textColor,
              fontSize: 13,
              fontWeight: 700,
              cursor: 'pointer'
            }}
          >
            <Languages size={17} />
            <span>{i18n.language === 'id' ? 'ID' : 'EN'}</span>
          </button>

          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12, scale: 0.98 }}
            transition={{ duration: 0.32, ease: 'easeOut' }}
            style={{
              position: 'relative',
              zIndex: 2,
              maxWidth: 680,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 20
            }}
          >
            <Clock size={54} style={{ color: accent }} />

            <h1
              style={{
                margin: 0,
                fontSize: 'clamp(34px, 5vw, 56px)',
                fontWeight: 800,
                lineHeight: 1.1,
                letterSpacing: '-0.02em',
                color: textColor
              }}
            >
              {minutes > 0 ? t('kiosk.splash.titleTimer', { count: minutes }) : t('kiosk.splash.titleNoTimer')}
            </h1>

            <p
              style={{
                margin: 0,
                fontSize: 'clamp(16px, 2vw, 20px)',
                lineHeight: 1.55,
                opacity: 0.86,
                maxWidth: 560,
                color: textColor
              }}
            >
              {minutes > 0
                ? t('kiosk.splash.descTimer')
                : t('kiosk.splash.descNoTimer')}
            </p>

            <motion.button
              type="button"
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
              onClick={(e) => {
                e.stopPropagation();
                onStart?.();
              }}
              style={{
                marginTop: 18,
                padding: '18px 46px',
                borderRadius: 999,
                border: 'none',
                backgroundColor: accent,
                color: buttonTextColor,
                fontSize: 'clamp(16px, 2vw, 20px)',
                fontWeight: 700,
                cursor: 'pointer',
                boxShadow: '0 14px 34px rgba(0, 0, 0, 0.28)'
              }}
            >
              {minutes > 0 ? t('kiosk.splash.beginTimer') : t('kiosk.splash.begin')}
            </motion.button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
