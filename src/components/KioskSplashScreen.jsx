import React from 'react';
import { motion } from 'framer-motion';
import { Clock } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { DEFAULT_KIOSK_SETTINGS } from '../core/constants.js';
import {
  getContrastTextColor,
  KioskButton,
  KioskLanguageToggle,
  KioskSlideOverlay,
} from './kiosk/index.js';

export function KioskSplashScreen({
  isOpen,
  settings,
  onStart,
  onOpenSettings
}) {
  const { t } = useTranslation();
  const cfg = { ...DEFAULT_KIOSK_SETTINGS, ...(settings || {}) };
  const minutes = Math.max(0, Number(cfg.sessionDurationMinutes) || 0);
  const accent = cfg.welcomeAccentColor || '#6d28d9';
  const buttonTextColor = getContrastTextColor(accent);
  const textColor = cfg.welcomeTextColor || '#ffffff';
  const hasImageBg = cfg.welcomeBackgroundType === 'image' && Boolean(cfg.welcomeBackgroundImage);
  const overlayAlpha = Math.min(0.9, Math.max(0, Number(cfg.welcomeOverlayOpacity) || 0));

  return (
    <KioskSlideOverlay
      isOpen={isOpen}
      zIndex={9020}
      role="button"
      tabIndex={0}
      aria-label="Start your session"
      onClick={() => onStart?.()}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onStart?.();
        }
      }}
      style={{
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
      <KioskLanguageToggle variant="splash" color={textColor} />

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

        <KioskButton
          variant="splash"
          accent={accent}
          textColor={buttonTextColor}
          motionButton
          motionProps={{
            whileHover: { scale: 1.03 },
            whileTap: { scale: 0.97 },
          }}
          onClick={(e) => {
            e.stopPropagation();
            onStart?.();
          }}
        >
          {minutes > 0 ? t('kiosk.splash.beginTimer') : t('kiosk.splash.begin')}
        </KioskButton>
      </motion.div>
    </KioskSlideOverlay>
  );
}
