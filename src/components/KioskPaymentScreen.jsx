import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import QRCode from 'qrcode';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Languages,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toggleLanguage } from '../i18n.js';
import { DEFAULT_KIOSK_SETTINGS } from '../core/constants.js';
import {
  cancelDokuQris,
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
  amount,
  onPaid,
  onCancel,
  isPreview = false
}) {
  const { t, i18n } = useTranslation();
  const cfg = { ...DEFAULT_KIOSK_SETTINGS, ...(settings || {}) };
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [payment, setPayment] = useState(null);
  const [status, setStatus] = useState('idle'); // 'idle' | 'loading' | 'pending' | 'confirming' | 'paid' | 'expired' | 'failed' | 'mock'
  const [errorMsg, setErrorMsg] = useState('');
  const [isConfirming, setIsConfirming] = useState(false);
  const [attemptKey, setAttemptKey] = useState(0);
  const paidTriggeredRef = useRef(false);
  const onPaidRef = useRef(onPaid);
  const paymentRef = useRef(payment);
  const confirmTimerRef = useRef(null);
  const paidTimerRef = useRef(null);

  const clearTimers = useCallback(() => {
    if (confirmTimerRef.current) {
      clearTimeout(confirmTimerRef.current);
      confirmTimerRef.current = null;
    }
    if (paidTimerRef.current) {
      clearTimeout(paidTimerRef.current);
      paidTimerRef.current = null;
    }
  }, []);

  useEffect(() => { onPaidRef.current = onPaid; }, [onPaid]);
  useEffect(() => { paymentRef.current = payment; }, [payment]);
  useEffect(() => () => clearTimers(), [clearTimers]);

  const accent = cfg.welcomeAccentColor || '#6d28d9';
  const buttonTextColor = getContrastTextColor(accent);
  const displayInstructions = !cfg.paymentSubtitle || cfg.paymentSubtitle === DEFAULT_KIOSK_SETTINGS.paymentSubtitle
    ? t('kiosk.payment.instructions')
    : cfg.paymentSubtitle;

  const merchantName = cfg.paymentMerchantName || 'iBooth Studio';
  const amountIdr = amount !== undefined ? (Number(amount) || 0) : (Number(cfg.paymentAmountIdr) || 0);

  const renderQr = useCallback(async (payload) => {
    const url = await QRCode.toDataURL(payload, {
      width: 760,
      margin: 0,
      color: {
        dark: '#0f172a',
        light: '#ffffff'
      }
    });
    return url;
  }, []);

  const showPaidThenContinue = useCallback(() => {
    setStatus('paid');
    paidTimerRef.current = setTimeout(() => {
      onPaidRef.current?.(paymentRef.current);
    }, 1500);
  }, []);

  // Create payment & generate QR code when opened
  useEffect(() => {
    if (!isOpen) {
      clearTimers();
      return;
    }

    let cancelled = false;
    clearTimers();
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
  }, [isOpen, isPreview, merchantName, amountIdr, attemptKey, renderQr, clearTimers]);

  // Cancel pending QRIS when user backs out or screen closes
  const handleCancel = useCallback(() => {
    clearTimers();
    const activePayment = paymentRef.current;
    if (activePayment?.referenceNo && status === 'pending') {
      cancelDokuQris({
        partnerReferenceNo: activePayment.referenceNo,
        referenceNo: activePayment.providerReferenceNo,
        reason: 'Canceled by customer',
      }).catch(() => {});
    }
    onCancel?.();
  }, [status, onCancel, clearTimers]);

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
            setStatus('confirming');
            confirmTimerRef.current = setTimeout(() => {
              showPaidThenContinue();
            }, 3000);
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
  }, [isOpen, status, payment, showPaidThenContinue]);

  const handleSimulatePaid = () => {
    if (isConfirming || status === 'confirming' || status === 'paid') return;
    setIsConfirming(true);
    setStatus('confirming');
    confirmTimerRef.current = setTimeout(() => {
      setIsConfirming(false);
      showPaidThenContinue();
    }, 3000);
  };

  const handleRetry = () => {
    clearTimers();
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
                  onClick={handleCancel}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 8,
                    padding: '14px 22px',
                    borderRadius: 12,
                    border: '1px solid #cbd5e1',
                    background: '#ffffff',
                    color: '#334155',
                    fontSize: 16,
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
                <div style={{ fontSize: 16, fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                  {merchantName}
                </div>

                <div style={{ fontSize: 'clamp(40px, 5vw, 56px)', fontWeight: 800, lineHeight: 1.05, color: '#0f172a' }}>
                  {formatIdr(amountIdr)}
                </div>

                {displayInstructions && (
                  <p style={{ margin: 0, fontSize: 18, color: '#475569', lineHeight: 1.55 }}>
                    {displayInstructions}
                  </p>
                )}

                {payment?.referenceNo && (
                  <div style={{ fontSize: 13, color: '#64748b', fontFamily: 'monospace' }}>
                    {payment.referenceNo}
                    {payment.env === 'sandbox' ? ' · SANDBOX' : ''}
                    {' · QRIS'}
                  </div>
                )}

                {isMockMode && (
                  <div style={{ fontSize: 15, color: '#64748b', marginTop: 4 }}>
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
                  minWidth: 400,
                  minHeight: 400
                }}
              >
                {status === 'confirming' ? (
                  <div style={{ width: 360, height: 360, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 14, color: '#475569' }}>
                    <Loader2 size={72} className="animate-spin" />
                    <span style={{ fontSize: 20, fontWeight: 700 }}>{t('kiosk.payment.confirming')}</span>
                  </div>
                ) : status === 'paid' ? (
                  <div style={{ width: 360, height: 360, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 14, color: '#15803d' }}>
                    <CheckCircle2 size={72} />
                    <span style={{ fontSize: 22, fontWeight: 800 }}>Payment Confirmed</span>
                  </div>
                ) : status === 'expired' || status === 'failed' ? (
                  <div style={{ width: 360, height: 360, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 14, color: '#475569', textAlign: 'center' }}>
                    <span style={{ fontSize: 18, fontWeight: 700 }}>
                      {status === 'expired' ? 'Payment Expired' : 'Payment Failed'}
                    </span>
                    <button
                      type="button"
                      onClick={handleRetry}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 8,
                        padding: '14px 28px',
                        borderRadius: 999,
                        border: 'none',
                        backgroundColor: accent,
                        color: buttonTextColor,
                        fontSize: 16,
                        fontWeight: 700,
                        cursor: 'pointer'
                      }}
                    >
                      <RefreshCw size={16} /> Generate New QR
                    </button>
                  </div>
                ) : qrDataUrl ? (
                  <img
                    src={qrDataUrl}
                    alt="QRIS Payment Code"
                    style={{ width: 360, height: 360, display: 'block', borderRadius: 12 }}
                  />
                ) : (
                  <div style={{ width: 360, height: 360, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b', fontSize: 16 }}>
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
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 16, fontWeight: 600, color: status === 'paid' ? '#15803d' : '#475569' }}>
              {status === 'confirming' ? (
                <>
                  <Loader2 size={18} className="animate-spin" /> {t('kiosk.payment.confirming')}
                </>
              ) : status === 'paid' ? (
                <>
                  <CheckCircle2 size={18} /> Payment Confirmed
                </>
              ) : (
                <>
                  <Clock size={18} /> {status === 'loading' ? t('kiosk.payment.generatingQr') : t('kiosk.payment.waiting')}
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
                  padding: '16px 38px',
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
            ) : null}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
