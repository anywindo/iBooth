import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import QRCode from 'qrcode';
import { ArrowLeft, CheckCircle2, Clock, Languages } from 'lucide-react';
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

function formatIdr(amount) {
  const num = Number(amount) || 0;
  try {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0
    }).format(num);
  } catch {
    return `Rp ${num.toLocaleString('id-ID')}`;
  }
}

export function KioskPaymentScreen({
  isOpen,
  settings,
  onPaid,
  onCancel,
  isPreview = false,
  amount
}) {
  const { t, i18n } = useTranslation();
  const cfg = { ...DEFAULT_KIOSK_SETTINGS, ...(settings || {}) };
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [isConfirming, setIsConfirming] = useState(false);
  const accent = cfg.welcomeAccentColor || '#6d28d9';
  const buttonTextColor = getContrastTextColor(accent);
  const displayInstructions = !cfg.paymentSubtitle || cfg.paymentSubtitle === DEFAULT_KIOSK_SETTINGS.paymentSubtitle
    ? t('kiosk.payment.instructions')
    : cfg.paymentSubtitle;
  const payableAmount = amount != null ? (Number(amount) || 0) : (Number(cfg.paymentAmountIdr) || 0);

  useEffect(() => {
    if (!isOpen) return;
    setIsConfirming(false);
    let cancelled = false;
    const mockPayload = `QRIS-MOCK|MERCHANT:${cfg.paymentMerchantName || 'iBooth Studio'}|AMOUNT:${payableAmount}|TS:${Date.now()}`;
    QRCode.toDataURL(mockPayload, {
      width: 760,
      margin: 0,
      color: {
        dark: '#0f172a',
        light: '#ffffff'
      }
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, cfg.paymentMerchantName, payableAmount]);

  const handleSimulatePaid = () => {
    if (isConfirming) return;
    setIsConfirming(true);
    setTimeout(() => {
      onPaid?.();
      setIsConfirming(false);
    }, 350);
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
            zIndex: 9015,
            display: 'flex',
            flexDirection: 'column',
            backgroundColor: '#ffffff',
            color: '#0f172a',
            overflow: 'hidden'
          }}
        >
          {/* Full-width top header (matching Terms & Privacy layout) */}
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
                {t('kiosk.payment.title')}
              </h1>
              <p style={{ margin: '2px 0 0', fontSize: 16, color: '#64748b' }}>
                {isPreview
                  ? t('kiosk.payment.preview')
                  : t('kiosk.payment.subtitle')}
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
              {onCancel && (
                <button
                  type="button"
                  onClick={onCancel}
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

          {/* Full-screen balanced body */}
          <div
            style={{
              flex: 1,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '32px 24px',
              overflowY: 'auto'
            }}
          >
            <div
              style={{
                width: '100%',
                maxWidth: 1180,
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '56px 72px'
              }}
            >
              {/* Left: Merchant & Price */}
              <div style={{ flex: '1 1 360px', maxWidth: 520, textAlign: 'left', display: 'flex', flexDirection: 'column', gap: 20 }}>
                <div style={{ fontSize: 18, fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                  {cfg.paymentMerchantName || 'iBooth Studio'}
                </div>

                <div style={{ fontSize: 'clamp(52px, 6vw, 72px)', fontWeight: 800, lineHeight: 1.05, color: '#0f172a' }}>
                  {formatIdr(payableAmount)}
                </div>

                {displayInstructions && (
                  <p style={{ margin: 0, fontSize: 22, color: '#475569', lineHeight: 1.55 }}>
                    {displayInstructions}
                  </p>
                )}

                <div style={{ fontSize: 16, color: '#64748b', marginTop: 4 }}>
                  {t('kiosk.payment.mockupNote')}
                </div>
              </div>

              {/* Right: Large QR Code */}
              <div
                style={{
                  flex: '0 0 auto',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                {qrDataUrl ? (
                  <img
                    src={qrDataUrl}
                    alt="Mock QRIS Payment Code"
                    style={{ width: 'min(640px, 60vw)', height: 'auto', maxHeight: '74vh', aspectRatio: '1 / 1', objectFit: 'contain', display: 'block' }}
                  />
                ) : (
                  <div style={{ width: 'min(640px, 60vw)', height: 'auto', aspectRatio: '1 / 1', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b', fontSize: 18 }}>
                    {t('kiosk.payment.generatingQr')}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Full-width sticky footer (matching Terms & Privacy layout) */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 16,
              flexWrap: 'wrap',
              padding: '20px 32px',
              borderTop: '1px solid #e2e8f0',
              backgroundColor: '#f8fafc',
              flexShrink: 0
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10, fontSize: 18, fontWeight: 600, color: '#475569' }}>
              <Clock size={20} /> {t('kiosk.payment.waiting')}
            </span>

            <button
              type="button"
              disabled={isConfirming}
              onClick={handleSimulatePaid}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                padding: '16px 40px',
                borderRadius: 999,
                border: 'none',
                backgroundColor: accent,
                color: buttonTextColor,
                fontSize: 18,
                fontWeight: 700,
                cursor: isConfirming ? 'wait' : 'pointer'
              }}
            >
              <CheckCircle2 size={20} />
              {isConfirming ? t('kiosk.payment.confirming') : t('kiosk.payment.simulatePaid')}
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
