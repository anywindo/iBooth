import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowRight, ChevronRight, Ticket, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { DEFAULT_KIOSK_SETTINGS } from '../core/constants.js';
import { redeemKioskVoucher } from '../core/kioskApi.js';
import { useKioskStore } from '../store/kioskStore.js';
import whiteLogo from '../assets/ibootlogo-cw.png';
import {
  getContrastTextColor,
  hexToRgba,
  KioskButton,
  KioskCodeField,
  KioskIconButton,
  KioskKeypad,
  KioskLanguageToggle,
  KioskSheet,
  KioskSlideOverlay,
} from './kiosk/index.js';

const VOUCHER_MAX_LENGTH = 32;
const VOUCHER_CHAR_REGEX = /^[A-Z0-9_-]$/;

export function KioskWelcomeScreen({
  isOpen,
  settings,
  onStart,
  onOpenSettings,
  isPreview = false
}) {
  const { t } = useTranslation();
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
    <KioskSlideOverlay
      isOpen={isOpen}
      zIndex={9000}
      role="button"
      tabIndex={0}
      aria-label={displayButtonText || 'Start'}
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
      }}
    >
      <KioskLanguageToggle variant="welcome" color={textColor} />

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

        <KioskButton
          variant="welcome"
          accent={accent}
          textColor={buttonTextColor}
          motionButton
          motionProps={{
            animate: { scale: [1, 1.035, 1] },
            transition: { duration: 2.4, repeat: Infinity, ease: 'easeInOut' },
            whileHover: { scale: 1.05 },
            whileTap: { scale: 0.96 },
          }}
          onClick={(e) => {
            e.stopPropagation();
            onStart?.();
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
        </KioskButton>
      </motion.div>

      {showVoucherCta && (
        <motion.button
          type="button"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.15, ease: 'easeOut' }}
          whileHover={{ scale: 1.02 }}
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
            gap: 12,
            minWidth: 'auto',
            maxWidth: 'calc(100vw - 48px)',
            minHeight: 'auto',
            padding: '8px 18px 8px 10px',
            borderRadius: 999,
            border: '1px solid #e2e8f0',
            background: '#ffffff',
            boxShadow: '0 8px 24px rgba(15, 23, 42, 0.12)',
            backdropFilter: 'none',
            WebkitBackdropFilter: 'none',
            color: '#0f172a',
            textAlign: 'left',
            cursor: 'pointer'
          }}
        >
          <span
            aria-hidden="true"
            style={{
              width: 40,
              height: 40,
              flexShrink: 0,
              borderRadius: 999,
              background: '#f1f5f9',
              color: '#0f172a',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            <Ticket size={19} />
          </span>
          <span style={{ display: 'flex', flexDirection: 'column', gap: 2, flex: 1 }}>
            <span style={{ fontSize: 15, fontWeight: 700, lineHeight: 1.2 }}>
              {t('kiosk.welcome.voucherCtaTitle')}
            </span>
            <span style={{ fontSize: 13, fontWeight: 500, lineHeight: 1.25, color: '#64748b' }}>
              {t('kiosk.welcome.voucherCtaSubtitle')}
            </span>
          </span>
          <ChevronRight size={18} style={{ color: '#64748b', flexShrink: 0 }} />
        </motion.button>
      )}

      <KioskSheet
        isOpen={voucherOpen}
        onClose={closeVoucher}
        ariaLabel={t('kiosk.welcome.voucherTitle')}
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key="voucher-entry"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            style={{ display: 'flex', flexDirection: 'column', gap: 16 }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
              <h2
                style={{
                  margin: 0,
                  fontSize: 20,
                  fontWeight: 800,
                  color: '#0f172a',
                  letterSpacing: '-0.015em',
                }}
              >
                {t('kiosk.welcome.voucherTitle')}
              </h2>
              <KioskIconButton
                disabled={voucherBusy}
                onClick={(e) => {
                  e.stopPropagation();
                  closeVoucher();
                }}
                aria-label={t('kiosk.welcome.voucherClose')}
              >
                <X size={18} />
              </KioskIconButton>
            </div>

            <KioskCodeField
              value={voucherCode}
              placeholder={t('kiosk.welcome.voucherPlaceholder')}
              error={Boolean(voucherError)}
              accent={accent}
              busy={voucherBusy}
              shakeKey={errorNonce}
              clearLabel={t('kiosk.welcome.voucherClear')}
              onClear={() => {
                setVoucherCode('');
                setVoucherError('');
              }}
            />

            <div style={{ minHeight: 20, marginTop: -6 }}>
              {voucherError && (
                <p style={{ margin: 0, fontSize: 14, fontWeight: 600, color: '#dc2626', textAlign: 'center' }}>
                  {voucherError}
                </p>
              )}
            </div>

            <KioskKeypad
              disabled={voucherBusy}
              backspaceDisabled={!voucherCode}
              backspaceLabel={t('kiosk.welcome.voucherBackspace')}
              onChar={appendChar}
              onBackspace={removeChar}
            />

            <KioskButton
              variant="sheet"
              accent={accent}
              textColor={buttonTextColor}
              motionButton
              motionProps={{
                whileTap: voucherBusy || !voucherCode ? undefined : { scale: 0.98 },
              }}
              disabled={voucherBusy || !voucherCode}
              onClick={(e) => {
                e.stopPropagation();
                submitVoucher();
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
            </KioskButton>
          </motion.div>
        </AnimatePresence>
      </KioskSheet>
    </KioskSlideOverlay>
  );
}
