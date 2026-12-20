import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import QRCode from 'qrcode';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  ExternalLink,
  Languages,
  RefreshCw,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toggleLanguage } from '../i18n.js';
import { DEFAULT_KIOSK_SETTINGS } from '../core/constants.js';
import {
  checkKioskPaymentStatus,
  createKioskPayment,
} from '../core/dokuQrisService.js';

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

const POLL_INTERVAL_MS = 3000;

export function KioskPaymentScreen({
  isOpen,
  settings,
  onPaid,
  onCancel,
  isPreview = false
}) {
  const { t, i18n } = useTranslation();
  const cfg = { ...DEFAULT_KIOSK_SETTINGS, ...(settings || {}) };
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [payment, setPayment] = useState(null);
  const [status, setStatus] = useState('idle'); // 'idle' | 'loading' | 'pending' | 'paid' | 'expired' | 'failed' | 'mock'
  const [errorMsg, setErrorMsg] = useState('');
  const [isConfirming, setIsConfirming] = useState(false);
  const [attemptKey, setAttemptKey] = useState(0);
  const paidTriggeredRef = useRef(false);
  const onPaidRef = useRef(onPaid);
  const paymentRef = useRef(payment);
  const isElectronApp = typeof window !== 'undefined' && Boolean(window.electronAPI?.payment?.openCheckout);

  useEffect(() => { onPaidRef.current = onPaid; }, [onPaid]);
  useEffect(() => { paymentRef.current = payment; }, [payment]);

  const accent = cfg.welcomeAccentColor || '#6d28d9';
  const buttonTextColor = getContrastTextColor(accent);
  const displayInstructions = !cfg.paymentSubtitle || cfg.paymentSubtitle === DEFAULT_KIOSK_SETTINGS.paymentSubtitle
    ? t('kiosk.payment.instructions')
    : cfg.paymentSubtitle;

  const merchantName = cfg.paymentMerchantName || 'iBooth Studio';
  const amountIdr = Number(cfg.paymentAmountIdr) || 0;

  const renderQr = useCallback(async (payload) => {
    const url = await QRCode.toDataURL(payload, {
      width: 320,
      margin: 2,
      color: {
        dark: '#0f172a',
        light: '#ffffff'
      }
    });
    return url;
  }, []);

  // Create payment & generate QR code when opened
  useEffect(() => {
    if (!isOpen) return;

    let cancelled = false;
    paidTriggeredRef.current = false;
    setIsConfirming(false);
    setErrorMsg('');
    setPayment(null);
    setQrDataUrl('');

    if (isPreview || amountIdr <= 0) {
      setStatus('mock');
      const mockPayload = `QRIS-MOCK|MERCHANT:${merchantName}|AMOUNT:${amountIdr}|TS:${Date.now()}`;
      renderQr(mockPayload)
        .then((url) => { if (!cancelled) setQrDataUrl(url); })
        .catch(() => { if (!cancelled) setQrDataUrl(''); });
      return () => { cancelled = true; };
    }

    setStatus('loading');
    createKioskPayment({
      amountIdr,
      merchantName,
      itemName: `${merchantName} Session`,
      validityMinutes: 15,
    })
      .then(async (created) => {
        if (cancelled) return;
        const url = await renderQr(created.qrPayload);
        if (cancelled) return;
        setPayment(created);
        setQrDataUrl(url);
        setStatus('pending');
      })
      .catch(async (err) => {
        if (cancelled) return;
        console.warn('[KioskPaymentScreen] live payment failed, falling back to mock:', err);
        setErrorMsg(err?.message || 'Unable to connect to payment service');
        setStatus('mock');
        const fallbackPayload = `QRIS-MOCK|MERCHANT:${merchantName}|AMOUNT:${amountIdr}|TS:${Date.now()}`;
        renderQr(fallbackPayload)
          .then((url) => { if (!cancelled) setQrDataUrl(url); })
          .catch(() => { if (!cancelled) setQrDataUrl(''); });
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, isPreview, merchantName, amountIdr, attemptKey, renderQr]);

  // Auto-close native Electron checkout modal once payment finishes/fails
  useEffect(() => {
    if (!isOpen || !isElectronApp) return;
    if (status === 'paid' || status === 'expired' || status === 'failed') {
      window.electronAPI.payment.closeCheckout().catch(() => {});
    }
  }, [isOpen, isElectronApp, status]);

  // Ensure checkout modal closes when payment screen closes/unmounts
  useEffect(() => {
    if (!isOpen && isElectronApp) {
      window.electronAPI.payment.closeCheckout().catch(() => {});
    }
    return () => {
      if (isElectronApp) {
        window.electronAPI.payment.closeCheckout().catch(() => {});
      }
    };
  }, [isOpen, isElectronApp]);

  // Advance cleanly to next kiosk step once payment is confirmed
  useEffect(() => {
    if (!isOpen || status !== 'paid') return;
    const timer = setTimeout(() => {
      onPaidRef.current?.(paymentRef.current);
    }, 650);
    return () => clearTimeout(timer);
  }, [isOpen, status]);

  // Poll payment status while pending
  useEffect(() => {
    if (!isOpen || status !== 'pending' || !payment?.referenceNo) return;

    let cancelled = false;
    let timerId = null;

    const poll = async () => {
      try {
        const res = await checkKioskPaymentStatus(payment);
        if (cancelled) return;

        const nextStatus = String(res?.status || 'PENDING').toUpperCase();
        if (nextStatus === 'PAID') {
          if (!paidTriggeredRef.current) {
            paidTriggeredRef.current = true;
            setStatus('paid');
          }
          return;
        }
        if (nextStatus === 'EXPIRED') {
          setStatus('expired');
          return;
        }
        if (nextStatus === 'FAILED' || nextStatus === 'CANCELED') {
          setStatus('failed');
          return;
        }
      } catch (err) {
        console.warn('[KioskPaymentScreen] status poll error:', err);
      }

      if (!cancelled) {
        timerId = setTimeout(poll, POLL_INTERVAL_MS);
      }
    };

    timerId = setTimeout(poll, POLL_INTERVAL_MS);

    return () => {
      cancelled = true;
      if (timerId) clearTimeout(timerId);
    };
  }, [isOpen, status, payment]);

  const handleSimulatePaid = () => {
    if (isConfirming) return;
    setIsConfirming(true);
    setTimeout(() => {
      onPaid?.();
      setIsConfirming(false);
    }, 350);
  };

  const handleRetry = () => {
    setAttemptKey((k) => k + 1);
  };

  const isMockMode = status === 'mock';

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
              <h1 style={{ margin: 0, fontSize: 22, fontWeight: 800, color: '#0f172a' }}>
                {t('kiosk.payment.title')}
              </h1>
              <p style={{ margin: '2px 0 0', fontSize: 13, color: '#64748b' }}>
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
                  gap: 6,
                  padding: '8px 10px',
                  minHeight: 'auto',
                  minWidth: 'auto',
                  border: 'none',
                  borderRadius: 10,
                  background: 'transparent',
                  boxShadow: 'none',
                  color: '#334155',
                  fontSize: 13,
                  fontWeight: 700,
                  cursor: 'pointer'
                }}
              >
                <Languages size={16} />
                <span>{i18n.language === 'id' ? 'ID' : 'EN'}</span>
              </button>
              {onCancel && (
                <button
                  type="button"
                  onClick={onCancel}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    padding: '10px 16px',
                    borderRadius: 10,
                    border: '1px solid #cbd5e1',
                    background: '#ffffff',
                    color: '#334155',
                    fontSize: 14,
                    fontWeight: 600,
                    cursor: 'pointer'
                  }}
                >
                  <ArrowLeft size={16} /> {t('kiosk.terms.back')}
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
                maxWidth: 880,
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '48px 64px'
              }}
            >
              {/* Left: Merchant & Price */}
              <div style={{ flex: '1 1 320px', maxWidth: 420, textAlign: 'left', display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div style={{ fontSize: 14, fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                  {merchantName}
                </div>

                <div style={{ fontSize: 'clamp(40px, 5vw, 56px)', fontWeight: 800, lineHeight: 1.05, color: '#0f172a' }}>
                  {formatIdr(amountIdr)}
                </div>

                {displayInstructions && (
                  <p style={{ margin: 0, fontSize: 16, color: '#475569', lineHeight: 1.55 }}>
                    {displayInstructions}
                  </p>
                )}

                {payment?.referenceNo && (
                  <div style={{ fontSize: 12, color: '#64748b', fontFamily: 'monospace' }}>
                    {payment.referenceNo}
                    {payment.env === 'sandbox' ? ' · SANDBOX' : ''}
                    {payment.provider === 'doku_checkout' ? ' · CHECKOUT' : ' · QRIS'}
                  </div>
                )}

                {payment?.paymentUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      if (isElectronApp) {
                        window.electronAPI.payment.openCheckout(payment.paymentUrl).catch(() => {});
                      } else {
                        const width = Math.min(1100, Math.round(window.outerWidth * 0.9));
                        const height = Math.min(840, Math.round(window.outerHeight * 0.9));
                        const left = Math.round(window.screenX + (window.outerWidth - width) / 2);
                        const top = Math.round(window.screenY + (window.outerHeight - height) / 2);
                        window.open(
                          payment.paymentUrl,
                          'doku-checkout',
                          `popup=yes,width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes`
                        );
                      }
                    }}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 8,
                      width: 'fit-content',
                      padding: '12px 22px',
                      borderRadius: 999,
                      border: 'none',
                      backgroundColor: accent,
                      color: buttonTextColor,
                      fontSize: 14,
                      fontWeight: 700,
                      cursor: 'pointer',
                      marginTop: 4
                    }}
                  >
                    <ExternalLink size={16} /> Open DOKU Checkout
                  </button>
                )}

                {isMockMode && (
                  <div style={{ fontSize: 13, color: '#64748b', marginTop: 4 }}>
                    {errorMsg ? `${t('kiosk.payment.mockupNote')} (${errorMsg})` : t('kiosk.payment.mockupNote')}
                  </div>
                )}
              </div>

              {/* Right: Large QR Code */}
              <div
                style={{
                  flex: '0 0 auto',
                  padding: 20,
                  borderRadius: 24,
                  border: status === 'paid' ? '2px solid #16a34a' : '2px dashed #cbd5e1',
                  backgroundColor: status === 'paid' ? '#f0fdf4' : '#f8fafc',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  minWidth: 344,
                  minHeight: 344
                }}
              >
                {status === 'paid' ? (
                  <div style={{ width: 300, height: 300, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 12, color: '#15803d' }}>
                    <CheckCircle2 size={64} />
                    <span style={{ fontSize: 20, fontWeight: 800 }}>Payment Confirmed</span>
                  </div>
                ) : status === 'expired' || status === 'failed' ? (
                  <div style={{ width: 300, height: 300, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 14, color: '#475569', textAlign: 'center' }}>
                    <span style={{ fontSize: 16, fontWeight: 700 }}>
                      {status === 'expired' ? 'Payment Expired' : 'Payment Failed'}
                    </span>
                    <button
                      type="button"
                      onClick={handleRetry}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6,
                        padding: '10px 20px',
                        borderRadius: 999,
                        border: 'none',
                        backgroundColor: accent,
                        color: buttonTextColor,
                        fontSize: 14,
                        fontWeight: 700,
                        cursor: 'pointer'
                      }}
                    >
                      <RefreshCw size={15} /> Generate New QR
                    </button>
                  </div>
                ) : qrDataUrl ? (
                  <img
                    src={qrDataUrl}
                    alt={payment?.provider === 'doku_qris' ? 'QRIS Payment Code' : 'DOKU Payment QR Code'}
                    style={{ width: 300, height: 300, display: 'block', borderRadius: 12 }}
                  />
                ) : (
                  <div style={{ width: 300, height: 300, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b', fontSize: 14 }}>
                    {t('kiosk.payment.generatingQr')}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Full-width sticky footer */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 16,
              flexWrap: 'wrap',
              minHeight: 88,
              boxSizing: 'border-box',
              padding: '20px 32px',
              borderTop: '1px solid #e2e8f0',
              backgroundColor: '#f8fafc',
              flexShrink: 0
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 14, fontWeight: 600, color: status === 'paid' ? '#15803d' : '#475569' }}>
              {status === 'paid' ? (
                <>
                  <CheckCircle2 size={16} /> Payment Confirmed
                </>
              ) : (
                <>
                  <Clock size={16} /> {status === 'loading' ? t('kiosk.payment.generatingQr') : t('kiosk.payment.waiting')}
                </>
              )}
            </span>

            {isMockMode ? (
              <button
                type="button"
                disabled={isConfirming}
                onClick={handleSimulatePaid}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                  padding: '14px 34px',
                  borderRadius: 999,
                  border: 'none',
                  backgroundColor: accent,
                  color: buttonTextColor,
                  fontSize: 16,
                  fontWeight: 700,
                  cursor: isConfirming ? 'wait' : 'pointer'
                }}
              >
                <CheckCircle2 size={18} />
                {isConfirming ? t('kiosk.payment.confirming') : t('kiosk.payment.simulatePaid')}
              </button>
            ) : null}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
