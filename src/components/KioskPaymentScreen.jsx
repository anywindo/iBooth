import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import QRCode from 'qrcode';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Languages,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toggleLanguage } from '../i18n.js';
import { DEFAULT_KIOSK_SETTINGS } from '../core/constants.js';
import {
  cancelQrisTransaction,
  createQrisCharge,
  getQrisStatus,
} from '../core/midtransService.js';
import { isElectron } from '../core/platform.js';
import { createKioskQris, fetchKioskQrisStatus } from '../core/kioskApi.js';
import { useKioskStore } from '../store/kioskStore.js';
import { supabase } from '../utils/supabase.js';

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
      maximumFractionDigits: 0,
    }).format(num);
  } catch {
    return `Rp ${num.toLocaleString('id-ID')}`;
  }
}

function formatCountdown(seconds) {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function KioskPaymentScreen({
  isOpen,
  settings,
  onPaid,
  onCancel,
  isPreview = false,
  amount,
  transactionType = 'session',
}) {
  const { t, i18n } = useTranslation();
  const cfg = { ...DEFAULT_KIOSK_SETTINGS, ...(settings || {}) };
  const timeoutSec = Math.min(900, Math.max(60, Number(cfg.paymentTimeoutSeconds) || 300));
  const accent = cfg.welcomeAccentColor || '#6d28d9';
  const buttonTextColor = getContrastTextColor(accent);
  const displayInstructions = !cfg.paymentSubtitle || cfg.paymentSubtitle === DEFAULT_KIOSK_SETTINGS.paymentSubtitle
    ? t('kiosk.payment.instructions')
    : cfg.paymentSubtitle;
  const payableAmount = amount != null ? (Number(amount) || 0) : (Number(cfg.paymentAmountIdr) || 0);

  const kioskModeEnabled = useKioskStore((s) => s.kioskModeEnabled);
  const deviceId = useKioskStore((s) => s.deviceId);
  const dashMerchantName = useKioskStore((s) => s.merchantName);
  const dashPriceIdr = useKioskStore((s) => s.defaultPriceIdr);
  const freeSessionCredits = useKioskStore((s) => s.freeSessionCredits);
  const consumeFreeSessionForTemplate = useKioskStore((s) => s.consumeFreeSessionForTemplate);
  const grantBoothPass = useKioskStore((s) => s.grantBoothPass);

  const isReprint = transactionType === 'reprint';
  // Reprint juga wajib lewat Dash agar transaksinya masuk catatan transaksi.
  const useDashApi = Boolean(isElectron() && kioskModeEnabled && deviceId && (amount == null || isReprint));

  const [phase, setPhase] = useState('loading'); // loading | pending | confirming | paid | expired | error
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [charge, setCharge] = useState(null);
  const [errorMessage, setErrorMessage] = useState('');
  const [secondsLeft, setSecondsLeft] = useState(timeoutSec);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);
  const [appliedVoucher, setAppliedVoucher] = useState(null);

  const attemptRef = useRef(0);
  const activeOrderIdRef = useRef(null);
  const phaseRef = useRef('loading');

  const updatePhase = useCallback((nextPhase) => {
    phaseRef.current = nextPhase;
    setPhase(nextPhase);
  }, []);

  const showPaidThenContinue = useCallback((attemptId) => {
    if (attemptRef.current !== attemptId) return;
    useKioskStore.getState().clearPendingVoucher();
    updatePhase('paid');
    setTimeout(() => {
      if (attemptRef.current === attemptId) {
        onPaid?.();
      }
    }, 1500);
  }, [onPaid, updatePhase]);

  const renderQrFromPayload = useCallback(async (payload, fallbackUrl, attemptId) => {
    if (payload) {
      try {
        const url = await QRCode.toDataURL(payload, {
          width: 760,
          margin: 0,
          color: { dark: '#0f172a', light: '#ffffff' },
        });
        if (attemptRef.current === attemptId) {
          setQrDataUrl(url);
        }
        return;
      } catch {
        // Fall through to Midtrans-hosted PNG URL
      }
    }
    if (attemptRef.current === attemptId) {
      setQrDataUrl(fallbackUrl || '');
    }
  }, []);

  const startLiveCharge = useCallback(async () => {
    if (useKioskStore.getState().freeSessionCredits > 0) {
      return;
    }
    if (!isReprint && useKioskStore.getState().authorizedBoothPass) {
      onPaid?.();
      return;
    }

    const attemptId = ++attemptRef.current;
    activeOrderIdRef.current = null;
    updatePhase('loading');
    setCharge(null);
    setQrDataUrl('');
    setErrorMessage('');
    setCopiedUrl(false);
    setSecondsLeft(timeoutSec);

    try {
      if (useDashApi) {
        const pendingVoucherCode = !isReprint
          ? useKioskStore.getState().pendingVoucherCode
          : null;
        const res = await createKioskQris({
          deviceId,
          transactionType,
          ...(isReprint ? { amountIdr: Math.max(1000, Math.round(payableAmount)) } : {}),
          ...(pendingVoucherCode ? { voucherCode: pendingVoucherCode } : {}),
        });
        if (attemptRef.current !== attemptId) return;

        const mapped = {
          transactionId: res.transactionId,
          orderId: res.orderId,
          amountIdr: res.amountIdr,
          merchantName: res.merchantName,
          qrString: res.qrString,
          qrUrl: res.qrImageUrl,
          isSandbox: Boolean(res.qrImageUrl && res.qrImageUrl.includes('sandbox.midtrans.com')),
          expiresAt: res.expiresAt,
        };
        activeOrderIdRef.current = mapped.orderId;
        setCharge(mapped);
        if (mapped.expiresAt) {
          const expSec = Math.max(1, Math.ceil((new Date(mapped.expiresAt).getTime() - Date.now()) / 1000));
          setSecondsLeft(expSec);
        }
        updatePhase('pending');
        await renderQrFromPayload(mapped.qrString, mapped.qrUrl, attemptId);
        return;
      }

      const result = await createQrisCharge({
        amount: amount != null
          ? Math.max(1000, Math.round(payableAmount))
          : Math.max(1000, Math.round(Number(cfg.paymentAmountIdr) || 25000)),
        merchantName: cfg.paymentMerchantName || 'iBooth Studio',
        acquirer: cfg.paymentAcquirer || 'gopay',
        itemName: isReprint ? 'iBooth Cetak Ulang' : 'iBooth Photo Session',
      });

      if (attemptRef.current !== attemptId) {
        if (result?.orderId) {
          cancelQrisTransaction(result.orderId).catch(() => {});
        }
        return;
      }

      activeOrderIdRef.current = result.orderId;
      setCharge(result);
      updatePhase('pending');
      if (result.qrUrlV2) {
        setQrDataUrl(result.qrUrlV2);
      } else {
        await renderQrFromPayload(result.qrString, result.qrUrl, attemptId);
      }
    } catch (err) {
      if (attemptRef.current !== attemptId) return;
      setErrorMessage(err?.message || 'Failed to create QRIS transaction');
      updatePhase('error');
    }
  }, [
    useDashApi,
    deviceId,
    amount,
    transactionType,
    isReprint,
    payableAmount,
    cfg.paymentAmountIdr,
    cfg.paymentMerchantName,
    cfg.paymentAcquirer,
    timeoutSec,
    renderQrFromPayload,
    updatePhase,
  ]);

  // Redeem operator-granted free session immediately if open (even while waiting on QRIS)
  useEffect(() => {
    if (!isOpen || isPreview || isReprint || freeSessionCredits <= 0 || phaseRef.current === 'paid') {
      return;
    }
    const consumed = consumeFreeSessionForTemplate(null);
    if (!consumed) return;

    const attemptId = ++attemptRef.current;
    const pendingOrderId = activeOrderIdRef.current;
    activeOrderIdRef.current = null;
    if (!useDashApi && pendingOrderId) {
      cancelQrisTransaction(pendingOrderId).catch(() => {});
    }
    showPaidThenContinue(attemptId);
  }, [isOpen, isPreview, isReprint, freeSessionCredits, consumeFreeSessionForTemplate, useDashApi, showPaidThenContinue]);

  // Initialize on open; cancel pending Midtrans transaction on close
  useEffect(() => {
    if (!isOpen) {
      attemptRef.current += 1;
      const pendingOrderId = activeOrderIdRef.current;
      activeOrderIdRef.current = null;
      setAppliedVoucher(null);
      if (!isPreview && !useDashApi && pendingOrderId && phaseRef.current === 'pending') {
        cancelQrisTransaction(pendingOrderId).catch(() => {});
      }
      return undefined;
    }

    setIsConfirming(false);
    const currentVoucher = !isReprint ? useKioskStore.getState().pendingVoucher : null;
    setAppliedVoucher(currentVoucher);

    if (isPreview) {
      const attemptId = ++attemptRef.current;
      activeOrderIdRef.current = null;
      setCharge(null);
      setErrorMessage('');
      setSecondsLeft(timeoutSec);
      updatePhase('pending');
      const mockPayload = `QRIS-MOCK|MERCHANT:${cfg.paymentMerchantName || 'iBooth Studio'}|AMOUNT:${payableAmount}|TS:${Date.now()}`;
      renderQrFromPayload(mockPayload, '', attemptId);
      return undefined;
    }

    if (currentVoucher?.isFree) {
      const attemptId = ++attemptRef.current;
      activeOrderIdRef.current = null;
      setCharge({
        amountIdr: 0,
        merchantName: dashMerchantName || cfg.paymentMerchantName || 'iBooth Studio',
      });
      setErrorMessage('');
      setQrDataUrl('');
      useKioskStore.getState().clearPendingVoucher();
      updatePhase('paid');
      const timer = setTimeout(() => {
        if (attemptRef.current === attemptId) {
          onPaid?.();
        }
      }, 2100);
      return () => clearTimeout(timer);
    }

    startLiveCharge();
    return undefined;
  }, [
    isOpen,
    isPreview,
    isReprint,
    useDashApi,
    dashMerchantName,
    cfg.paymentMerchantName,
    payableAmount,
    timeoutSec,
    renderQrFromPayload,
    startLiveCharge,
    updatePhase,
    onPaid,
  ]);

  // Live mode: 1-second UI countdown & timeout cancellation
  useEffect(() => {
    if (!isOpen || isPreview || phase !== 'pending') return undefined;

    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          const attemptId = attemptRef.current;
          const orderId = activeOrderIdRef.current;
          const txId = charge?.transactionId;
          if (useDashApi && txId) {
            fetchKioskQrisStatus({ transactionId: txId })
              .then((res) => {
                if (attemptRef.current !== attemptId || phaseRef.current !== 'pending') return;
                if (res?.status === 'paid') {
                  activeOrderIdRef.current = null;
                  if (!isReprint) {
                    grantBoothPass({ id: txId, templateId: null, type: 'paid' });
                  }
                  showPaidThenContinue(attemptId);
                } else {
                  activeOrderIdRef.current = null;
                  updatePhase('expired');
                }
              })
              .catch(() => {
                if (attemptRef.current !== attemptId || phaseRef.current !== 'pending') return;
                activeOrderIdRef.current = null;
                updatePhase('expired');
              });
          } else if (orderId) {
            getQrisStatus(orderId)
              .then((res) => {
                if (attemptRef.current !== attemptId || phaseRef.current !== 'pending') return;
                if (res?.paid) {
                  activeOrderIdRef.current = null;
                  updatePhase('confirming');
                  setTimeout(() => showPaidThenContinue(attemptId), 3000);
                } else {
                  activeOrderIdRef.current = null;
                  cancelQrisTransaction(orderId).catch(() => {});
                  updatePhase('expired');
                }
              })
              .catch(() => {
                if (attemptRef.current !== attemptId || phaseRef.current !== 'pending') return;
                activeOrderIdRef.current = null;
                cancelQrisTransaction(orderId).catch(() => {});
                updatePhase('expired');
              });
          } else {
            updatePhase('expired');
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [isOpen, isPreview, isReprint, phase, useDashApi, charge?.transactionId, grantBoothPass, showPaidThenContinue, updatePhase]);

  // Live mode: Realtime + 3-second polling while pending
  useEffect(() => {
    if (!isOpen || isPreview || phase !== 'pending' || !charge?.orderId) return undefined;

    const attemptId = attemptRef.current;

    if (useDashApi && charge?.transactionId) {
      const txId = charge.transactionId;
      let inFlight = false;

      const handleDashPaid = () => {
        if (attemptRef.current !== attemptId || phaseRef.current !== 'pending') return;
        activeOrderIdRef.current = null;
        if (!isReprint) {
          grantBoothPass({ id: txId, templateId: null, type: 'paid' });
        }
        showPaidThenContinue(attemptId);
      };

      const channel = supabase
        .channel(`kiosk-overlay-tx:${txId}`)
        .on(
          'postgres_changes',
          {
            event: 'UPDATE',
            schema: 'public',
            table: 'transactions',
            filter: `id=eq.${txId}`,
          },
          (payload) => {
            const st = payload.new?.status;
            if (st === 'paid') {
              handleDashPaid();
            } else if (st === 'expired' || st === 'failed' || st === 'cancelled') {
              activeOrderIdRef.current = null;
              updatePhase('expired');
            }
          }
        )
        .subscribe();

      const pollDash = async () => {
        if (inFlight || attemptRef.current !== attemptId || phaseRef.current !== 'pending') return;
        inFlight = true;
        try {
          const res = await fetchKioskQrisStatus({ transactionId: txId });
          if (attemptRef.current !== attemptId || phaseRef.current !== 'pending') return;
          if (res?.status === 'paid') {
            handleDashPaid();
          } else if (['expired', 'failed', 'cancelled'].includes(res?.status)) {
            activeOrderIdRef.current = null;
            updatePhase('expired');
          }
        } catch {
          // Ignore transient polling errors
        } finally {
          inFlight = false;
        }
      };

      const interval = setInterval(pollDash, 3000);
      return () => {
        clearInterval(interval);
        supabase.removeChannel(channel);
      };
    }

    const orderId = charge.orderId;
    let inFlight = false;

    const poll = async () => {
      if (inFlight || attemptRef.current !== attemptId || phaseRef.current !== 'pending') return;
      inFlight = true;
      try {
        const res = await getQrisStatus(orderId);
        if (attemptRef.current !== attemptId || phaseRef.current !== 'pending') return;

        if (res?.paid) {
          activeOrderIdRef.current = null;
          updatePhase('confirming');
          setTimeout(() => showPaidThenContinue(attemptId), 3000);
        } else if (['expire', 'cancel', 'deny'].includes(res?.status)) {
          activeOrderIdRef.current = null;
          updatePhase('expired');
        }
      } catch {
        // Ignore transient polling errors and try again on next tick
      } finally {
        inFlight = false;
      }
    };

    const interval = setInterval(poll, 3000);
    return () => clearInterval(interval);
  }, [isOpen, isPreview, isReprint, phase, useDashApi, charge?.orderId, charge?.transactionId, grantBoothPass, showPaidThenContinue, updatePhase]);

  const handleSimulatePaid = () => {
    if (isConfirming) return;
    setIsConfirming(true);
    const attemptId = attemptRef.current;
    updatePhase('confirming');
    setTimeout(() => {
      setIsConfirming(false);
      showPaidThenContinue(attemptId);
    }, 3000);
  };

  const handleCancelClick = () => {
    attemptRef.current += 1;
    const pendingOrderId = activeOrderIdRef.current;
    activeOrderIdRef.current = null;
    if (!isPreview && pendingOrderId && phaseRef.current === 'pending') {
      cancelQrisTransaction(pendingOrderId).catch(() => {});
    }
    onCancel?.();
  };

  const handleCopyQrUrl = async () => {
    const urlToCopy = charge?.qrUrl || charge?.qrUrlV2;
    if (!urlToCopy) return;
    try {
      await navigator.clipboard.writeText(urlToCopy);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      // Clipboard may be blocked in some contexts
    }
  };

  const handleOpenSimulator = () => {
    const url = charge?.simulatorUrl || 'https://simulator.sandbox.midtrans.com/v2/qris/index';
    if (window.electronAPI?.auth?.openExternal) {
      window.electronAPI.auth.openExternal(url);
    } else {
      window.open(url, '_blank', 'noopener,noreferrer');
    }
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
            WebkitAppRegion: 'no-drag',
            display: 'flex',
            flexDirection: 'column',
            backgroundColor: '#ffffff',
            color: '#0f172a',
            overflow: 'hidden',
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
              flexShrink: 0,
            }}
          >
            <div style={{ textAlign: 'left' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <h1 style={{ margin: 0, fontSize: 28, fontWeight: 800, color: '#0f172a' }}>
                  {t('kiosk.payment.title')}
                </h1>
              </div>
              <p style={{ margin: '2px 0 0', fontSize: 16, color: '#64748b' }}>
                {isPreview ? t('kiosk.payment.preview') : t('kiosk.payment.subtitle')}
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
                  cursor: 'pointer',
                }}
              >
                <Languages size={22} />
                <span>{i18n.language === 'id' ? 'ID' : 'EN'}</span>
              </button>
              {onCancel && (
                <button
                  type="button"
                  onClick={handleCancelClick}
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
                    cursor: 'pointer',
                  }}
                >
                  <ArrowLeft size={20} /> {t('kiosk.payment.cancelAndBack')}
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
              overflowY: 'auto',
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
                gap: '56px 72px',
              }}
            >
              {/* Left: Merchant, Price & Status details */}
              <div
                style={{
                  flex: '1 1 360px',
                  maxWidth: 520,
                  textAlign: 'left',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 20,
                }}
              >
                <div
                  style={{
                    fontSize: 18,
                    fontWeight: 700,
                    color: '#64748b',
                    textTransform: 'uppercase',
                    letterSpacing: '0.06em',
                  }}
                >
                  {charge?.merchantName || (useDashApi ? dashMerchantName : cfg.paymentMerchantName) || 'iBooth Studio'}
                </div>

                {(() => {
                  const defaultAmount = useDashApi && !isReprint ? dashPriceIdr : payableAmount;
                  const finalAmount = appliedVoucher?.isFree
                    ? 0
                    : (charge?.amountIdr ?? appliedVoucher?.finalAmountIdr ?? defaultAmount);
                  const hasVoucherAnimation = Boolean(
                    appliedVoucher && !isReprint && (appliedVoucher.isFree || Number(appliedVoucher.discountIdr) > 0)
                  );
                  const baseAmount = appliedVoucher?.baseAmountIdr ?? defaultAmount;

                  if (!hasVoucherAnimation) {
                    return (
                      <div
                        style={{
                          fontSize: 'clamp(52px, 6vw, 72px)',
                          fontWeight: 800,
                          lineHeight: 1.05,
                          color: '#0f172a',
                        }}
                      >
                        {formatIdr(finalAmount)}
                      </div>
                    );
                  }

                  return (
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 6 }}>
                      {/* Original price with animated strikethrough */}
                      <motion.div
                        initial={{ opacity: 1, scale: 1 }}
                        animate={{ opacity: 0.5, scale: 0.92 }}
                        transition={{ delay: 0.35, duration: 0.32, ease: 'easeOut' }}
                        style={{
                          position: 'relative',
                          display: 'inline-block',
                          transformOrigin: 'left center',
                          fontSize: 'clamp(28px, 3.2vw, 38px)',
                          fontWeight: 700,
                          lineHeight: 1.15,
                          color: '#64748b',
                        }}
                      >
                        {formatIdr(baseAmount)}
                        <motion.span
                          aria-hidden="true"
                          initial={{ scaleX: 0 }}
                          animate={{ scaleX: 1 }}
                          transition={{ delay: 0.15, duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
                          style={{
                            position: 'absolute',
                            left: -4,
                            right: -4,
                            top: '52%',
                            height: 4,
                            borderRadius: 999,
                            background: '#ef4444',
                            transformOrigin: 'left center',
                          }}
                        />
                      </motion.div>

                      {/* New discounted / free price */}
                      <motion.div
                        initial={{ opacity: 0, y: 18, scale: 0.9 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        transition={{ delay: 0.5, type: 'spring', stiffness: 320, damping: 22 }}
                        style={{
                          fontSize: 'clamp(52px, 6vw, 72px)',
                          fontWeight: 800,
                          lineHeight: 1.05,
                          color: appliedVoucher.isFree ? '#15803d' : '#0f172a',
                        }}
                      >
                        {formatIdr(finalAmount)}
                      </motion.div>

                      {/* Voucher pill */}
                      {appliedVoucher.code && (
                        <motion.div
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: 0.68, duration: 0.25 }}
                          style={{
                            marginTop: 4,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 8,
                            padding: '5px 12px',
                            borderRadius: 999,
                            background: appliedVoucher.isFree ? '#dcfce7' : '#f1f5f9',
                            color: appliedVoucher.isFree ? '#15803d' : '#334155',
                            fontSize: 14,
                            fontWeight: 700,
                            letterSpacing: '0.04em',
                          }}
                        >
                          <span>{appliedVoucher.code}</span>
                          {Number(appliedVoucher.discountIdr) > 0 && (
                            <span style={{ opacity: 0.8 }}>
                              −{formatIdr(appliedVoucher.discountIdr)}
                            </span>
                          )}
                        </motion.div>
                      )}
                    </div>
                  );
                })()}

                {displayInstructions && (
                  <p style={{ margin: 0, fontSize: 22, color: '#475569', lineHeight: 1.55 }}>
                    {displayInstructions}
                  </p>
                )}

                {isPreview && (
                  <div style={{ fontSize: 16, color: '#64748b', marginTop: 4 }}>
                    {t('kiosk.payment.mockupNote')}
                  </div>
                )}

                {!isPreview && charge?.orderId && (
                  <div style={{ fontSize: 16, color: '#64748b', fontFamily: 'monospace' }}>
                    {t('kiosk.payment.orderId')}: {charge.orderId}
                  </div>
                )}

                {!isPreview && charge?.isSandbox && phase === 'pending' && (
                  <div
                    style={{
                      marginTop: 4,
                      padding: '14px 16px',
                      borderRadius: 12,
                      border: '1px solid #fde68a',
                      backgroundColor: '#fffbeb',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 12,
                    }}
                  >
                    <div style={{ fontSize: 15, color: '#92400e', lineHeight: 1.45 }}>
                      {t('kiosk.payment.sandboxHint')}
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                      {(charge.qrUrl || charge.qrUrlV2) && (
                        <button
                          type="button"
                          onClick={handleCopyQrUrl}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 8,
                            padding: '10px 16px',
                            borderRadius: 10,
                            border: '1px solid #f59e0b',
                            background: '#ffffff',
                            color: '#92400e',
                            fontSize: 15,
                            fontWeight: 600,
                            cursor: 'pointer',
                          }}
                        >
                          {copiedUrl ? <Check size={18} /> : <Copy size={18} />}
                          {copiedUrl ? t('kiosk.payment.copiedQrUrl') : t('kiosk.payment.copyQrUrl')}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={handleOpenSimulator}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 8,
                          padding: '10px 16px',
                          borderRadius: 10,
                          border: 'none',
                          background: '#d97706',
                          color: '#ffffff',
                          fontSize: 15,
                          fontWeight: 600,
                          cursor: 'pointer',
                        }}
                      >
                        <ExternalLink size={18} />
                        {t('kiosk.payment.openSimulator')}
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Right: QR Code / State Card — fixed square slot matching QR size so left column never jumps */}
              <div
                style={{
                  flex: '0 0 auto',
                  width: 'min(640px, 60vw, 74vh)',
                  height: 'min(640px, 60vw, 74vh)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {phase === 'confirming' ? (
                  <div
                    style={{
                      width: 300,
                      height: 300,
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 16,
                      textAlign: 'center',
                      color: '#334155',
                    }}
                  >
                    <motion.div
                      animate={{ rotate: 360 }}
                      transition={{ repeat: Infinity, duration: 1, ease: 'linear' }}
                      style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                    >
                      <Loader2 size={64} color={accent} />
                    </motion.div>
                    <div style={{ fontSize: 20, fontWeight: 800 }}>
                      {t('kiosk.payment.confirming')}
                    </div>
                  </div>
                ) : phase === 'paid' ? (
                  <div
                    style={{
                      width: 300,
                      height: 300,
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 14,
                      textAlign: 'center',
                      color: '#15803d',
                    }}
                  >
                    <CheckCircle2 size={64} />
                    <div style={{ fontSize: 20, fontWeight: 800 }}>
                      {t('kiosk.payment.paidSuccess')}
                    </div>
                  </div>
                ) : phase === 'expired' ? (
                  <div
                    style={{
                      width: 300,
                      height: 300,
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 12,
                      textAlign: 'center',
                      padding: 16,
                    }}
                  >
                    <Clock size={44} color="#dc2626" />
                    <div style={{ fontSize: 18, fontWeight: 700, color: '#0f172a' }}>
                      {t('kiosk.payment.expiredTitle')}
                    </div>
                    <div style={{ fontSize: 13, color: '#64748b', lineHeight: 1.45 }}>
                      {t('kiosk.payment.expiredDesc')}
                    </div>
                    <button
                      type="button"
                      onClick={startLiveCharge}
                      style={{
                        marginTop: 6,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 8,
                        padding: '10px 18px',
                        borderRadius: 999,
                        border: 'none',
                        backgroundColor: accent,
                        color: buttonTextColor,
                        fontSize: 14,
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      <RefreshCw size={15} /> {t('kiosk.payment.retryQr')}
                    </button>
                  </div>
                ) : phase === 'error' ? (
                  <div
                    style={{
                      width: 300,
                      height: 300,
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 12,
                      textAlign: 'center',
                      padding: 16,
                    }}
                  >
                    <AlertCircle size={44} color="#dc2626" />
                    <div style={{ fontSize: 17, fontWeight: 700, color: '#0f172a' }}>
                      {t('kiosk.payment.errorTitle')}
                    </div>
                    <div style={{ fontSize: 12, color: '#dc2626', lineHeight: 1.45, wordBreak: 'break-word' }}>
                      {errorMessage}
                    </div>
                    <button
                      type="button"
                      onClick={startLiveCharge}
                      style={{
                        marginTop: 6,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 8,
                        padding: '10px 18px',
                        borderRadius: 999,
                        border: 'none',
                        backgroundColor: accent,
                        color: buttonTextColor,
                        fontSize: 14,
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      <RefreshCw size={15} /> {t('kiosk.payment.retryQr')}
                    </button>
                  </div>
                ) : qrDataUrl ? (
                  <motion.div
                    key="qr-ready"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.25 }}
                    style={{
                      width: '100%',
                      height: '100%',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 18,
                    }}
                  >
                    <img
                      src={qrDataUrl}
                      alt="QRIS Payment Code"
                      onError={() => {
                        if (!isPreview && charge?.qrUrlV2 && qrDataUrl === charge.qrUrlV2) {
                          renderQrFromPayload(charge.qrString, charge.qrUrl, attemptRef.current);
                        }
                      }}
                      style={{
                        flex: '1 1 0',
                        minHeight: 0,
                        width: '100%',
                        objectFit: 'contain',
                        display: 'block',
                      }}
                    />
                    <img
                      src="/Logo_QRIS.svg"
                      alt="QRIS"
                      style={{
                        height: 40,
                        width: 'auto',
                        display: 'block',
                        flexShrink: 0,
                      }}
                    />
                  </motion.div>
                ) : (
                  <div
                    role="status"
                    aria-label={t('kiosk.payment.generatingQr')}
                    style={{
                      position: 'relative',
                      width: '100%',
                      height: '100%',
                      borderRadius: 24,
                      background: '#f1f5f9',
                      overflow: 'hidden',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <motion.div
                      aria-hidden="true"
                      initial={{ x: '-100%' }}
                      animate={{ x: '100%' }}
                      transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut' }}
                      style={{
                        position: 'absolute',
                        inset: 0,
                        background: 'linear-gradient(90deg, transparent 0%, rgba(255, 255, 255, 0.75) 50%, transparent 100%)',
                      }}
                    />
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
              height: 96,
              boxSizing: 'border-box',
              padding: '0 32px',
              borderTop: '1px solid #e2e8f0',
              backgroundColor: '#f8fafc',
              flexShrink: 0,
            }}
          >
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 10,
                fontSize: 18,
                fontWeight: 600,
                color: phase === 'paid' ? '#15803d' : phase === 'expired' || phase === 'error' ? '#dc2626' : '#475569',
              }}
            >
              {phase === 'confirming' && (
                <motion.span
                  animate={{ rotate: 360 }}
                  transition={{ repeat: Infinity, duration: 1, ease: 'linear' }}
                  style={{ display: 'inline-flex' }}
                >
                  <Loader2 size={20} />
                </motion.span>
              )}
              {phase !== 'confirming' && <Clock size={20} />}
              {phase === 'paid'
                ? t('kiosk.payment.paidSuccess')
                : phase === 'confirming'
                  ? t('kiosk.payment.confirming')
                  : phase === 'expired'
                  ? t('kiosk.payment.expiredTitle')
                  : phase === 'error'
                    ? t('kiosk.payment.errorTitle')
                    : isPreview
                      ? t('kiosk.payment.waiting')
                      : `${t('kiosk.payment.waiting')} (${t('kiosk.payment.timeRemaining')}: ${formatCountdown(secondsLeft)})`}
            </span>

            {isPreview ? (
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
                  cursor: isConfirming ? 'wait' : 'pointer',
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
