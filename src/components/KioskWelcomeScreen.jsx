import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowRight, ChevronRight, Delete, Languages, Ticket, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toggleLanguage } from '../i18n.js';
import { DEFAULT_KIOSK_SETTINGS } from '../core/constants.js';
import { redeemKioskVoucher } from '../core/kioskApi.js';
import { useKioskStore } from '../store/kioskStore.js';
import whiteLogo from '../assets/ibootlogo-cw.png';

const VOUCHER_MAX_LENGTH = 32;
const VOUCHER_CHAR_REGEX = /^[A-Z0-9_-]$/;
const KEYBOARD_ROWS = [
  ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'],
  ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', '-'],
  ['Z', 'X', 'C', 'V', 'B', 'N', 'M', '_'],
];

function parseHex(hexColor) {
  if (!hexColor || typeof hexColor !== 'string') return null;
  const clean = hexColor.replace('#', '');
  if (clean.length !== 6 && clean.length !== 3) return null;
  const full = clean.length === 3
    ? clean.split('').map((c) => c + c).join('')
    : clean;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return null;
  return { r, g, b };
}

function getContrastTextColor(hexColor) {
  const rgb = parseHex(hexColor);
  if (!rgb) return '#ffffff';
  const luminance = (0.299 * rgb.r + 0.587 * rgb.g + 0.114 * rgb.b) / 255;
  return luminance > 0.62 ? '#0f172a' : '#ffffff';
}

function hexToRgba(hexColor, alpha, fallback = `rgba(255, 255, 255, ${alpha})`) {
  const rgb = parseHex(hexColor);
  if (!rgb) return fallback;
  return `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${alpha})`;
}

function KeypadKey({ children, onPress, disabled, wide = false, label, accent = false, accentColor, accentTextColor }) {
  return (
    <motion.button
      type="button"
      aria-label={label}
      disabled={disabled}
      whileTap={disabled ? undefined : { scale: 0.92 }}
      onClick={(e) => {
        e.stopPropagation();
        if (!disabled) onPress();
      }}
      style={{
        gridColumn: wide ? 'span 2' : undefined,
        height: 'clamp(62px, 8.2vh, 92px)',
        minWidth: 0,
        minHeight: 'auto',
        padding: 0,
        borderRadius: 10,
        border: accent ? 'none' : '1px solid rgba(255, 255, 255, 0.1)',
        background: accent ? accentColor : 'rgba(255, 255, 255, 0.08)',
        color: accent ? accentTextColor : '#f8fafc',
        fontSize: 'clamp(22px, 2.2vw, 30px)',
        fontWeight: 700,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        cursor: disabled ? 'not-allowed' : 'pointer',
        opacity: disabled ? 0.45 : 1,
        boxShadow: 'none',
        touchAction: 'manipulation',
      }}
    >
      {children}
    </motion.button>
  );
}

export function KioskWelcomeScreen({
  isOpen,
  settings,
  onStart,
  onOpenSettings,
  isPreview = false
}) {
  const { t, i18n } = useTranslation();
  const deviceId = useKioskStore((s) => s.deviceId);
  const operationMode = useKioskStore((s) => s.operationMode);
  const grantBoothPass = useKioskStore((s) => s.grantBoothPass);
  const setPendingVoucher = useKioskStore((s) => s.setPendingVoucher);

  const [voucherOpen, setVoucherOpen] = useState(false);
  const [voucherCode, setVoucherCode] = useState('');
  const [voucherBusy, setVoucherBusy] = useState(false);
  const [voucherError, setVoucherError] = useState('');
  const [errorNonce, setErrorNonce] = useState(0);

  useEffect(() => {
    if (!isOpen) {
      setVoucherOpen(false);
      setVoucherCode('');
      setVoucherBusy(false);
      setVoucherError('');
    }
  }, [isOpen]);

  const cfg = { ...DEFAULT_KIOSK_SETTINGS, ...(settings || {}) };
  const accent = cfg.welcomeAccentColor || '#6d28d9';
  const textColor = cfg.welcomeTextColor || '#ffffff';
  const hasImageBg = cfg.welcomeBackgroundType === 'image' && Boolean(cfg.welcomeBackgroundImage);
  const buttonTextColor = getContrastTextColor(accent);
  const overlayAlpha = Math.min(0.9, Math.max(0, Number(cfg.welcomeOverlayOpacity) || 0));
  const showVoucherCta = Boolean(cfg.paymentEnabled && operationMode !== 'free_event');
  const displayTitle = !cfg.welcomeTitle || cfg.welcomeTitle === DEFAULT_KIOSK_SETTINGS.welcomeTitle
    ? t('kiosk.welcome.title')
    : cfg.welcomeTitle;
  const displaySubtitle = !cfg.welcomeSubtitle || cfg.welcomeSubtitle === DEFAULT_KIOSK_SETTINGS.welcomeSubtitle
    ? t('kiosk.welcome.subtitle')
    : cfg.welcomeSubtitle;
  const displayButtonText = !cfg.welcomeButtonText || cfg.welcomeButtonText === DEFAULT_KIOSK_SETTINGS.welcomeButtonText
    ? t('kiosk.welcome.button')
    : cfg.welcomeButtonText;

  const showError = (message) => {
    setVoucherError(message);
    setErrorNonce((n) => n + 1);
  };

  const openVoucher = () => {
    setVoucherCode('');
    setVoucherError('');
    setVoucherOpen(true);
  };

  const closeVoucher = () => {
    if (voucherBusy) return;
    setVoucherOpen(false);
    setVoucherError('');
  };

  const appendChar = (char) => {
    if (voucherBusy) return;
    setVoucherError('');
    setVoucherCode((prev) => (prev.length >= VOUCHER_MAX_LENGTH ? prev : prev + char));
  };

  const removeChar = () => {
    if (voucherBusy) return;
    setVoucherError('');
    setVoucherCode((prev) => prev.slice(0, -1));
  };

  const submitVoucher = async () => {
    const code = voucherCode.trim().toUpperCase();
    if (!code || voucherBusy) return;
    if (isPreview || !deviceId) {
      showError(t('kiosk.welcome.voucherUnavailable'));
      return;
    }

    setVoucherBusy(true);
    setVoucherError('');
    try {
      const preview = await redeemKioskVoucher({ deviceId, code, dryRun: true });
      if (preview.isFree) {
        const redeemed = await redeemKioskVoucher({ deviceId, code, dryRun: false });
        grantBoothPass({
          id: `VOUCHER-${redeemed.code}`,
          templateId: null,
          type: 'free',
        });
        setPendingVoucher({
          code: redeemed.code,
          isFree: true,
          discountType: preview.discountType,
          discountValue: preview.discountValue,
          baseAmountIdr: preview.baseAmountIdr,
          discountIdr: preview.discountIdr ?? preview.baseAmountIdr,
          finalAmountIdr: 0,
        });
      } else {
        setPendingVoucher({
          code: preview.code,
          discountType: preview.discountType,
          discountValue: preview.discountValue,
          baseAmountIdr: preview.baseAmountIdr,
          discountIdr: preview.discountIdr,
          finalAmountIdr: preview.finalAmountIdr,
        });
      }
      // Voucher applied — skip any confirmation and go straight to the next step
      setVoucherOpen(false);
      setVoucherCode('');
      onStart?.();
    } catch (err) {
      showError(err?.message || t('kiosk.welcome.voucherInvalid'));
    } finally {
      setVoucherBusy(false);
    }
  };

  // Physical keyboard support while the voucher sheet is open (touch kiosks use the on-screen keypad)
  useEffect(() => {
    if (!voucherOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeVoucher();
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        removeChar();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        submitVoucher();
      } else if (e.key.length === 1 && !e.metaKey && !e.ctrlKey) {
        const upper = e.key.toUpperCase();
        if (VOUCHER_CHAR_REGEX.test(upper)) {
          e.preventDefault();
          appendChar(upper);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const backgroundLayers = hasImageBg
    ? `linear-gradient(rgba(0, 0, 0, ${overlayAlpha}), rgba(0, 0, 0, ${overlayAlpha})), url(${cfg.welcomeBackgroundImage})`
    : 'none';

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          role="button"
          tabIndex={0}
          aria-label={displayButtonText || 'Start'}
          initial={{ x: '100%' }}
          animate={{ x: 0 }}
          exit={{ x: '-100%' }}
          transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
          onClick={() => {
            if (!voucherOpen) onStart?.();
          }}
          onKeyDown={(e) => {
            if (voucherOpen) return;
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onStart?.();
            }
          }}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 9000,
            WebkitAppRegion: 'no-drag',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '40px 24px 140px',
            textAlign: 'center',
            cursor: 'pointer',
            userSelect: 'none',
            backgroundColor: cfg.welcomeBackgroundColor || '#0f172a',
            backgroundImage: backgroundLayers,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
            backgroundRepeat: 'no-repeat',
            color: textColor,
            overflow: 'hidden'
          }}
        >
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
              padding: '8px 14px',
              minHeight: 'auto',
              minWidth: 'auto',
              border: `1px solid ${hexToRgba(textColor, 0.18)}`,
              borderRadius: 999,
              background: hexToRgba(textColor, 0.08),
              backdropFilter: 'blur(10px)',
              boxShadow: 'none',
              color: textColor,
              fontSize: 13,
              fontWeight: 700,
              cursor: 'pointer'
            }}
          >
            <Languages size={16} />
            <span>{i18n.language === 'id' ? 'ID' : 'EN'}</span>
          </button>

          {isPreview && (
            <div
              style={{
                position: 'absolute',
                top: 24,
                left: 24,
                zIndex: 2,
                fontSize: 13,
                fontWeight: 600,
                color: textColor,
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
              gap: 18
            }}
          >
            <img
              src={cfg.welcomeLogoUrl || whiteLogo}
              alt={cfg.welcomeLogoUrl ? 'Brand Logo' : 'iBooth'}
              style={{
                maxHeight: cfg.welcomeLogoUrl ? 120 : 72,
                maxWidth: 320,
                width: 'auto',
                height: 'auto',
                objectFit: 'contain',
                marginBottom: 10
              }}
              draggable="false"
            />

            {displayTitle && (
              <h1
                style={{
                  margin: 0,
                  fontSize: 'clamp(36px, 5.4vw, 64px)',
                  fontWeight: 800,
                  lineHeight: 1.08,
                  letterSpacing: '-0.025em',
                  color: textColor,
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
                  fontSize: 'clamp(16px, 2.1vw, 21px)',
                  lineHeight: 1.5,
                  opacity: 0.78,
                  maxWidth: 580,
                  color: textColor,
                  textShadow: hasImageBg ? '0 1px 10px rgba(0,0,0,0.3)' : undefined
                }}
              >
                {displaySubtitle}
              </p>
            )}

            <motion.button
              type="button"
              animate={{ scale: [1, 1.035, 1] }}
              transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.96 }}
              onClick={(e) => {
                e.stopPropagation();
                onStart?.();
              }}
              style={{
                marginTop: 22,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 12,
                padding: '20px 30px 20px 44px',
                borderRadius: 999,
                border: 'none',
                backgroundColor: accent,
                color: buttonTextColor,
                fontSize: 'clamp(17px, 2vw, 21px)',
                fontWeight: 700,
                cursor: 'pointer',
                boxShadow: 'none',
                letterSpacing: '0.01em'
              }}
            >
              <span>{displayButtonText}</span>
              <span
                aria-hidden="true"
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 999,
                  background: hexToRgba(buttonTextColor, 0.16),
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                <ArrowRight size={19} />
              </span>
            </motion.button>
          </motion.div>

          {showVoucherCta && (
            <motion.button
              type="button"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.15, ease: 'easeOut' }}
              whileTap={{ scale: 0.97 }}
              onClick={(e) => {
                e.stopPropagation();
                openVoucher();
              }}
              style={{
                position: 'absolute',
                bottom: 36,
                left: '50%',
                x: '-50%',
                zIndex: 2,
                display: 'flex',
                alignItems: 'center',
                gap: 14,
                minWidth: 340,
                minHeight: 'auto',
                padding: '10px 16px 10px 10px',
                borderRadius: 20,
                border: `1px solid ${hexToRgba(textColor, 0.2)}`,
                background: hexToRgba(textColor, 0.1),
                backdropFilter: 'blur(16px)',
                WebkitBackdropFilter: 'blur(16px)',
                boxShadow: '0 12px 32px rgba(0, 0, 0, 0.22)',
                color: textColor,
                textAlign: 'left',
                cursor: 'pointer'
              }}
            >
              <span
                aria-hidden="true"
                style={{
                  width: 48,
                  height: 48,
                  flexShrink: 0,
                  borderRadius: 14,
                  background: accent,
                  color: buttonTextColor,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                <Ticket size={22} />
              </span>
              <span
                aria-hidden="true"
                style={{
                  alignSelf: 'stretch',
                  borderLeft: `2px dashed ${hexToRgba(textColor, 0.28)}`,
                  margin: '2px 0'
                }}
              />
              <span style={{ display: 'flex', flexDirection: 'column', gap: 2, flex: 1 }}>
                <span style={{ fontSize: 15, fontWeight: 700, lineHeight: 1.25 }}>
                  {t('kiosk.welcome.voucherCtaTitle')}
                </span>
                <span style={{ fontSize: 13, lineHeight: 1.3, opacity: 0.72 }}>
                  {t('kiosk.welcome.voucherCtaSubtitle')}
                </span>
              </span>
              <ChevronRight size={20} style={{ opacity: 0.7, flexShrink: 0 }} />
            </motion.button>
          )}

          <AnimatePresence>
            {voucherOpen && (
              <motion.div
                key="voucher-backdrop"
                role="dialog"
                aria-modal="true"
                aria-label={t('kiosk.welcome.voucherTitle')}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
                onClick={(e) => {
                  e.stopPropagation();
                  closeVoucher();
                }}
                style={{
                  position: 'fixed',
                  inset: 0,
                  zIndex: 9100,
                  background: 'rgba(2, 6, 23, 0.6)',
                  backdropFilter: 'blur(8px)',
                  WebkitBackdropFilter: 'blur(8px)',
                  display: 'flex',
                  alignItems: 'flex-end',
                  justifyContent: 'center',
                  cursor: 'default'
                }}
              >
                <motion.div
                  initial={{ y: '100%' }}
                  animate={{ y: 0 }}
                  exit={{ y: '100%' }}
                  transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
                  onClick={(e) => e.stopPropagation()}
                  style={{
                    width: '100%',
                    borderRadius: 0,
                    background: '#111525',
                    borderTop: '1px solid rgba(255, 255, 255, 0.1)',
                    boxShadow: '0 -24px 60px rgba(0, 0, 0, 0.5)',
                    color: '#f8fafc',
                    padding: '16px 24px 28px',
                    textAlign: 'left',
                    position: 'relative'
                  }}
                >
                  <div
                    aria-hidden="true"
                    style={{
                      width: 44,
                      height: 5,
                      borderRadius: 999,
                      background: 'rgba(255, 255, 255, 0.18)',
                      margin: '0 auto 16px'
                    }}
                  />

                  <AnimatePresence mode="wait" initial={false}>
                    <motion.div
                      key="voucher-entry"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.18 }}
                        style={{ display: 'flex', flexDirection: 'column', gap: 16 }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                          <button
                            type="button"
                            disabled={voucherBusy}
                            onClick={(e) => {
                              e.stopPropagation();
                              closeVoucher();
                            }}
                            aria-label={t('kiosk.welcome.voucherClose')}
                            style={{
                              width: 40,
                              height: 40,
                              minHeight: 'auto',
                              minWidth: 'auto',
                              flexShrink: 0,
                              border: 'none',
                              borderRadius: 999,
                              background: 'rgba(255, 255, 255, 0.08)',
                              color: 'rgba(248, 250, 252, 0.75)',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              padding: 0,
                              boxShadow: 'none',
                              cursor: 'pointer'
                            }}
                          >
                            <X size={18} />
                          </button>
                        </div>

                        <motion.div
                          key={errorNonce}
                          animate={errorNonce > 0 ? { x: [0, -10, 10, -7, 7, -3, 0] } : undefined}
                          transition={{ duration: 0.42 }}
                          style={{
                            position: 'relative',
                            height: 86,
                            borderRadius: 18,
                            border: `2px dashed ${voucherError ? 'rgba(248, 113, 113, 0.75)' : voucherCode ? hexToRgba(accent, 0.75, 'rgba(255, 255, 255, 0.3)') : 'rgba(255, 255, 255, 0.2)'}`,
                            background: voucherError ? 'rgba(248, 113, 113, 0.08)' : 'rgba(255, 255, 255, 0.04)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            padding: '0 64px',
                            transition: 'border-color 0.2s, background 0.2s'
                          }}
                        >
                          <span
                            style={{
                              fontSize: voucherCode.length > 16 ? 26 : 36,
                              fontWeight: 800,
                              letterSpacing: '0.16em',
                              fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
                              color: voucherCode ? '#f8fafc' : 'rgba(248, 250, 252, 0.28)',
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              display: 'inline-flex',
                              alignItems: 'center'
                            }}
                          >
                            {voucherCode || t('kiosk.welcome.voucherPlaceholder')}
                            {!voucherBusy && (
                              <motion.span
                                aria-hidden="true"
                                animate={{ opacity: [1, 0, 1] }}
                                transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
                                style={{
                                  display: 'inline-block',
                                  width: 3,
                                  height: '1.05em',
                                  marginLeft: voucherCode ? 4 : 10,
                                  borderRadius: 2,
                                  background: accent
                                }}
                              />
                            )}
                          </span>
                          {voucherCode && !voucherBusy && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setVoucherCode('');
                                setVoucherError('');
                              }}
                              aria-label={t('kiosk.welcome.voucherClear')}
                              style={{
                                position: 'absolute',
                                right: 14,
                                top: '50%',
                                transform: 'translateY(-50%)',
                                width: 32,
                                height: 32,
                                minHeight: 'auto',
                                minWidth: 'auto',
                                padding: 0,
                                border: 'none',
                                borderRadius: 999,
                                background: 'rgba(255, 255, 255, 0.12)',
                                color: 'rgba(248, 250, 252, 0.8)',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                boxShadow: 'none',
                                cursor: 'pointer'
                              }}
                            >
                              <X size={16} />
                            </button>
                          )}
                        </motion.div>

                        <div style={{ minHeight: 20, marginTop: -6 }}>
                          {voucherError && (
                            <p style={{ margin: 0, fontSize: 14, fontWeight: 600, color: '#fca5a5', textAlign: 'center' }}>
                              {voucherError}
                            </p>
                          )}
                        </div>

                        <div
                          style={{
                            display: 'grid',
                            gridTemplateColumns: 'repeat(10, minmax(0, 1fr))',
                            gap: 10
                          }}
                        >
                          {KEYBOARD_ROWS.flatMap((row, rowIdx) => {
                            const keys = row.map((char) => (
                              <KeypadKey
                                key={char}
                                label={char}
                                disabled={voucherBusy}
                                onPress={() => appendChar(char)}
                              >
                                {char}
                              </KeypadKey>
                            ));
                            if (rowIdx === KEYBOARD_ROWS.length - 1) {
                              keys.push(
                                <KeypadKey
                                  key="backspace"
                                  wide
                                  label={t('kiosk.welcome.voucherBackspace')}
                                  disabled={voucherBusy || !voucherCode}
                                  onPress={removeChar}
                                >
                                  <Delete size={28} />
                                </KeypadKey>
                              );
                            }
                            return keys;
                          })}
                        </div>

                        <motion.button
                          type="button"
                          whileTap={voucherBusy || !voucherCode ? undefined : { scale: 0.98 }}
                          disabled={voucherBusy || !voucherCode}
                          onClick={(e) => {
                            e.stopPropagation();
                            submitVoucher();
                          }}
                          style={{
                            width: '100%',
                            height: 68,
                            marginTop: 6,
                            borderRadius: 18,
                            border: 'none',
                            background: accent,
                            color: buttonTextColor,
                            fontSize: 20,
                            fontWeight: 700,
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: 10,
                            cursor: voucherBusy || !voucherCode ? 'not-allowed' : 'pointer',
                            opacity: voucherBusy || !voucherCode ? 0.5 : 1,
                            transition: 'opacity 0.2s'
                          }}
                        >
                          {voucherBusy ? (
                            <>
                              <motion.span
                                aria-hidden="true"
                                animate={{ rotate: 360 }}
                                transition={{ duration: 0.9, repeat: Infinity, ease: 'linear' }}
                                style={{
                                  width: 20,
                                  height: 20,
                                  borderRadius: 999,
                                  border: `2.5px solid ${hexToRgba(buttonTextColor, 0.3)}`,
                                  borderTopColor: buttonTextColor
                                }}
                              />
                              {t('kiosk.welcome.voucherChecking')}
                            </>
                          ) : (
                            t('kiosk.welcome.voucherApply')
                          )}
                        </motion.button>
                    </motion.div>
                  </AnimatePresence>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
