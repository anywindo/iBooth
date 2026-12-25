import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Languages, Ticket, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toggleLanguage } from '../i18n.js';
import { DEFAULT_KIOSK_SETTINGS } from '../core/constants.js';
import { formatRupiah, redeemKioskVoucher } from '../core/kioskApi.js';
import { useKioskStore } from '../store/kioskStore.js';
import { useStore } from '../core/useStore.js';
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
  const deviceId = useKioskStore((s) => s.deviceId);
  const operationMode = useKioskStore((s) => s.operationMode);
  const grantBoothPass = useKioskStore((s) => s.grantBoothPass);
  const setPendingVoucher = useKioskStore((s) => s.setPendingVoucher);
  const clearPendingVoucher = useKioskStore((s) => s.clearPendingVoucher);
  const showToast = useStore((s) => s.showToast);

  const [voucherOpen, setVoucherOpen] = useState(false);
  const [voucherCode, setVoucherCode] = useState('');
  const [voucherBusy, setVoucherBusy] = useState(false);
  const [voucherError, setVoucherError] = useState('');

  useEffect(() => {
    if (!isOpen) {
      setVoucherOpen(false);
      setVoucherCode('');
      setVoucherBusy(false);
      setVoucherError('');
    }
  }, [isOpen]);

  const cfg = { ...DEFAULT_KIOSK_SETTINGS, ...(settings || {}) };
  const hasImageBg = cfg.welcomeBackgroundType === 'image' && Boolean(cfg.welcomeBackgroundImage);
  const buttonTextColor = getContrastTextColor(cfg.welcomeAccentColor);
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

  const handleVoucherSubmit = async (e) => {
    e.preventDefault();
    const code = voucherCode.trim().toUpperCase();
    if (!code || voucherBusy) return;
    if (isPreview || !deviceId) {
      setVoucherError(t('kiosk.welcome.voucherUnavailable'));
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
        clearPendingVoucher();
        showToast(`Voucher ${redeemed.code} berhasil! Sesi gratis aktif.`, 'success');
      } else {
        setPendingVoucher({
          code: preview.code,
          discountType: preview.discountType,
          discountValue: preview.discountValue,
          baseAmountIdr: preview.baseAmountIdr,
          discountIdr: preview.discountIdr,
          finalAmountIdr: preview.finalAmountIdr,
        });
        if (preview.discountType === 'percent') {
          showToast(
            `Voucher ${preview.code} (${preview.discountValue}%) diterapkan! Total menjadi ${formatRupiah(preview.finalAmountIdr)}.`,
            'success'
          );
        } else {
          showToast(
            `Voucher ${preview.code} diterapkan! Hemat ${formatRupiah(preview.discountIdr)}, total menjadi ${formatRupiah(preview.finalAmountIdr)}.`,
            'success'
          );
        }
      }
      setVoucherOpen(false);
      setVoucherCode('');
      onStart?.();
    } catch (err) {
      setVoucherError(err?.message || t('kiosk.welcome.voucherInvalid'));
    } finally {
      setVoucherBusy(false);
    }
  };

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

            {showVoucherCta && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setVoucherError('');
                  setVoucherOpen(true);
                }}
                style={{
                  marginTop: 4,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '10px 18px',
                  borderRadius: 999,
                  border: '1px solid rgba(255, 255, 255, 0.28)',
                  background: 'rgba(15, 23, 42, 0.28)',
                  backdropFilter: 'blur(8px)',
                  color: cfg.welcomeTextColor || '#ffffff',
                  fontSize: 14,
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                <Ticket size={16} />
                <span>{t('kiosk.welcome.voucherCta')}</span>
              </button>
            )}
          </motion.div>

          {voucherOpen && (
            <div
              role="dialog"
              aria-modal="true"
              onClick={(e) => {
                e.stopPropagation();
                if (!voucherBusy) setVoucherOpen(false);
              }}
              style={{
                position: 'fixed',
                inset: 0,
                zIndex: 9100,
                background: 'rgba(15, 23, 42, 0.65)',
                backdropFilter: 'blur(6px)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: 20,
                cursor: 'default',
              }}
            >
              <form
                onSubmit={handleVoucherSubmit}
                onClick={(e) => e.stopPropagation()}
                style={{
                  width: '100%',
                  maxWidth: 420,
                  borderRadius: 20,
                  background: '#ffffff',
                  color: '#0f172a',
                  padding: 28,
                  boxShadow: '0 24px 60px rgba(0, 0, 0, 0.45)',
                  textAlign: 'left',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 14,
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <div
                      style={{
                        width: 36,
                        height: 36,
                        borderRadius: 10,
                        background: `${cfg.welcomeAccentColor || '#6d28d9'}18`,
                        color: cfg.welcomeAccentColor || '#6d28d9',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Ticket size={18} />
                    </div>
                    <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>
                      {t('kiosk.welcome.voucherTitle')}
                    </h2>
                  </div>
                  <button
                    type="button"
                    disabled={voucherBusy}
                    onClick={() => setVoucherOpen(false)}
                    aria-label={t('common.close', { defaultValue: 'Close' })}
                    style={{
                      border: 'none',
                      background: 'transparent',
                      color: '#64748b',
                      padding: 6,
                      borderRadius: 8,
                      cursor: 'pointer',
                    }}
                  >
                    <X size={18} />
                  </button>
                </div>

                <p style={{ margin: 0, fontSize: 13, lineHeight: 1.5, color: '#475569' }}>
                  {t('kiosk.welcome.voucherSubtitle')}
                </p>

                <input
                  type="text"
                  autoFocus
                  value={voucherCode}
                  disabled={voucherBusy}
                  onChange={(e) => {
                    setVoucherCode(e.target.value.toUpperCase());
                    if (voucherError) setVoucherError('');
                  }}
                  placeholder={t('kiosk.welcome.voucherPlaceholder')}
                  style={{
                    width: '100%',
                    height: 46,
                    borderRadius: 12,
                    border: voucherError ? '1.5px solid #dc2626' : '1.5px solid #cbd5e1',
                    padding: '0 14px',
                    fontSize: 15,
                    fontWeight: 700,
                    letterSpacing: '0.06em',
                    textTransform: 'uppercase',
                    color: '#0f172a',
                    background: '#f8fafc',
                    outline: 'none',
                    boxSizing: 'border-box',
                  }}
                />

                {voucherError && (
                  <p style={{ margin: 0, fontSize: 13, fontWeight: 600, color: '#dc2626' }}>
                    {voucherError}
                  </p>
                )}

                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'flex-end',
                    gap: 10,
                    marginTop: 4,
                  }}
                >
                  <button
                    type="button"
                    disabled={voucherBusy}
                    onClick={() => setVoucherOpen(false)}
                    style={{
                      height: 42,
                      padding: '0 16px',
                      borderRadius: 10,
                      border: '1px solid #cbd5e1',
                      background: '#ffffff',
                      color: '#334155',
                      fontSize: 14,
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    {t('common.cancel')}
                  </button>
                  <button
                    type="submit"
                    disabled={voucherBusy || !voucherCode.trim()}
                    style={{
                      height: 42,
                      padding: '0 20px',
                      borderRadius: 10,
                      border: 'none',
                      background: cfg.welcomeAccentColor || '#6d28d9',
                      color: buttonTextColor,
                      fontSize: 14,
                      fontWeight: 700,
                      cursor: voucherBusy || !voucherCode.trim() ? 'not-allowed' : 'pointer',
                      opacity: voucherBusy || !voucherCode.trim() ? 0.65 : 1,
                    }}
                  >
                    {voucherBusy
                      ? t('kiosk.welcome.voucherChecking')
                      : t('kiosk.welcome.voucherApply')}
                  </button>
                </div>
              </form>
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
