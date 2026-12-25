import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useParams } from 'react-router-dom';
import QRCode from 'qrcode';
import { AlertCircle, ArrowLeft, CheckCircle2, Clock, QrCode, RefreshCw } from 'lucide-react';
import { AppShell } from '../components/AppShell.jsx';
import { Button } from '../components/Button.jsx';
import { useStore } from '../core/useStore.js';
import { isElectron } from '../core/platform.js';
import { createKioskQris, fetchKioskQrisStatus, formatRupiah, redeemKioskVoucher } from '../core/kioskApi.js';
import { useKioskStore } from '../store/kioskStore.js';
import { supabase } from '../utils/supabase.js';
import notifSound from '../assets/notif.mp3';

export default function PaymentScreen({ navigate }) {
  const { templateId } = useParams();
  const location = useLocation();
  const returnTo = location.state?.returnTo || '/';

  const template = useStore((s) => s.template);
  const fetchTemplateById = useStore((s) => s.fetchTemplateById);
  const kioskSettings = useStore((s) => s.kioskSettings);
  const isKioskActive = useStore((s) => s.isKioskActive);

  const initialized = useKioskStore((s) => s.initialized);
  const kioskModeEnabled = useKioskStore((s) => s.kioskModeEnabled);
  const operationMode = useKioskStore((s) => s.operationMode);
  const deviceId = useKioskStore((s) => s.deviceId);
  const merchantName = useKioskStore((s) => s.merchantName);
  const defaultPriceIdr = useKioskStore((s) => s.defaultPriceIdr);
  const freeSessionCredits = useKioskStore((s) => s.freeSessionCredits);
  const pendingVoucherCode = useKioskStore((s) => s.pendingVoucherCode);
  const hasValidBoothPass = useKioskStore((s) => s.hasValidBoothPass);
  const clearPendingVoucher = useKioskStore((s) => s.clearPendingVoucher);
  const grantBoothPass = useKioskStore((s) => s.grantBoothPass);
  const consumeFreeSessionForTemplate = useKioskStore((s) => s.consumeFreeSessionForTemplate);

  const [status, setStatus] = useState('creating'); // creating | waiting | paid | expired | error
  const [errorMsg, setErrorMsg] = useState('');
  const [tx, setTx] = useState(null);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [voucherInput, setVoucherInput] = useState('');
  const [voucherBusy, setVoucherBusy] = useState(false);
  const [voucherError, setVoucherError] = useState('');
  const [appliedVoucherCode, setAppliedVoucherCode] = useState('');
  const handledPaidRef = useRef(false);

  useEffect(() => {
    if (templateId && template?.id !== templateId) {
      fetchTemplateById(templateId);
    }
  }, [templateId, template?.id, fetchTemplateById]);

  // If not in paid kiosk mode (or device is in free_event mode, or pass already granted), go straight to booth
  useEffect(() => {
    if (!initialized) return;
    if (
      !isElectron() ||
      !kioskModeEnabled ||
      !isKioskActive ||
      operationMode === 'free_event' ||
      hasValidBoothPass(templateId)
    ) {
      navigate(`/booth/${templateId}`, { replace: true, state: { returnTo } });
    }
  }, [initialized, kioskModeEnabled, isKioskActive, operationMode, hasValidBoothPass, navigate, templateId, returnTo]);

  // Redeem remote free session credit immediately if available
  useEffect(() => {
    if (!initialized || !kioskModeEnabled || !isKioskActive || freeSessionCredits <= 0 || handledPaidRef.current) {
      return;
    }
    const ok = consumeFreeSessionForTemplate(templateId);
    if (ok) {
      handledPaidRef.current = true;
      setStatus('paid');
      try {
        const audio = new Audio(notifSound);
        audio.volume = 0.75;
        audio.play().catch(() => {});
      } catch {
        // Ignore audio errors
      }
      setTimeout(() => {
        navigate(`/booth/${templateId}`, { replace: true, state: { returnTo } });
      }, 900);
    }
  }, [
    initialized,
    kioskModeEnabled,
    isKioskActive,
    freeSessionCredits,
    consumeFreeSessionForTemplate,
    templateId,
    navigate,
    returnTo,
  ]);

  const startQrisCharge = useCallback(async (overrideVoucherCode) => {
    if (!deviceId || handledPaidRef.current) return;
    setStatus('creating');
    setErrorMsg('');
    setTx(null);
    setQrDataUrl('');

    try {
      const created = await createKioskQris({
        deviceId,
        ...(overrideVoucherCode ? { voucherCode: overrideVoucherCode } : {}),
      });
      setTx(created);

      if (created.qrString) {
        const dataUrl = await QRCode.toDataURL(created.qrString, {
          width: 340,
          margin: 2,
          errorCorrectionLevel: 'M',
        });
        setQrDataUrl(dataUrl);
      } else if (created.qrImageUrl) {
        setQrDataUrl(created.qrImageUrl);
      }

      const expMs = new Date(created.expiresAt).getTime();
      setSecondsLeft(Math.max(1, Math.ceil((expMs - Date.now()) / 1000)));
      setStatus('waiting');
    } catch (err) {
      setStatus('error');
      setErrorMsg(err?.message || 'Gagal membuat kode QRIS.');
    }
  }, [deviceId]);

  useEffect(() => {
    if (
      !initialized ||
      !kioskModeEnabled ||
      !isKioskActive ||
      !deviceId ||
      freeSessionCredits > 0 ||
      hasValidBoothPass(templateId)
    ) {
      return;
    }
    if (pendingVoucherCode) {
      setAppliedVoucherCode(pendingVoucherCode);
      setVoucherInput(pendingVoucherCode);
    }
    startQrisCharge(pendingVoucherCode || undefined);
  }, [
    initialized,
    kioskModeEnabled,
    isKioskActive,
    deviceId,
    freeSessionCredits,
    hasValidBoothPass,
    templateId,
    pendingVoucherCode,
    startQrisCharge,
  ]);

  const handlePaidTransition = useCallback(
    (transactionId) => {
      if (handledPaidRef.current) return;
      handledPaidRef.current = true;
      setStatus('paid');
      clearPendingVoucher();
      grantBoothPass({ id: transactionId, templateId, type: 'paid' });
      try {
        const audio = new Audio(notifSound);
        audio.volume = 0.8;
        audio.play().catch(() => {});
      } catch {
        // Ignore audio errors
      }
      setTimeout(() => {
        navigate(`/booth/${templateId}`, { replace: true, state: { returnTo } });
      }, 1100);
    },
    [grantBoothPass, navigate, returnTo, templateId]
  );

  const handleApplyVoucher = async (e) => {
    e.preventDefault();
    const code = voucherInput.trim().toUpperCase();
    if (!code || !deviceId || voucherBusy || handledPaidRef.current) return;
    setVoucherBusy(true);
    setVoucherError('');
    try {
      const preview = await redeemKioskVoucher({ deviceId, code, dryRun: true });
      if (preview.isFree) {
        const redeemed = await redeemKioskVoucher({ deviceId, code, dryRun: false });
        setAppliedVoucherCode(redeemed.code);
        handlePaidTransition(`VOUCHER-${redeemed.code}`);
        return;
      }
      setAppliedVoucherCode(preview.code);
      await startQrisCharge(preview.code);
    } catch (err) {
      setVoucherError(err?.message || 'Kode voucher tidak valid.');
    } finally {
      setVoucherBusy(false);
    }
  };

  // Countdown timer
  useEffect(() => {
    if (status !== 'waiting' || !tx?.expiresAt) return;
    const timer = setInterval(() => {
      const remaining = Math.max(0, Math.ceil((new Date(tx.expiresAt).getTime() - Date.now()) / 1000));
      setSecondsLeft(remaining);
      if (remaining <= 0) {
        setStatus('expired');
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [status, tx?.expiresAt]);

  // Realtime + 4s polling fallback
  useEffect(() => {
    if (status !== 'waiting' || !tx?.transactionId) return;

    const channel = supabase
      .channel(`qris-tx:${tx.transactionId}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'transactions',
          filter: `id=eq.${tx.transactionId}`,
        },
        (payload) => {
          const nextStatus = payload.new?.status;
          if (nextStatus === 'paid') {
            handlePaidTransition(tx.transactionId);
          } else if (nextStatus === 'expired' || nextStatus === 'failed' || nextStatus === 'cancelled') {
            setStatus('expired');
          }
        }
      )
      .subscribe();

    const pollTimer = setInterval(async () => {
      try {
        const res = await fetchKioskQrisStatus({ transactionId: tx.transactionId });
        if (res.status === 'paid') {
          handlePaidTransition(tx.transactionId);
        } else if (res.status === 'expired' || res.status === 'failed' || res.status === 'cancelled') {
          setStatus('expired');
        }
      } catch {
        // Ignore transient polling errors
      }
    }, 4000);

    return () => {
      supabase.removeChannel(channel);
      clearInterval(pollTimer);
    };
  }, [status, tx?.transactionId, handlePaidTransition]);

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  return (
    <AppShell
      title="Pembayaran QRIS"
      showBackButton={true}
      onBack={() => navigate(returnTo)}
      hideAppearance={true}
      hideTutorial={true}
    >
      <main
        style={{
          minHeight: 'calc(100vh - 54px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '24px',
        }}
      >
        <div
          style={{
            width: '100%',
            maxWidth: '460px',
            background: 'var(--panel, #16161a)',
            border: '1px solid var(--line, rgba(255,255,255,0.12))',
            borderRadius: '20px',
            padding: '28px',
            textAlign: 'center',
            boxShadow: '0 20px 50px rgba(0,0,0,0.28)',
          }}
        >
          <div style={{ marginBottom: '16px' }}>
            <div style={{ fontSize: '12px', fontWeight: 700, letterSpacing: '0.06em', opacity: 0.65, textTransform: 'uppercase' }}>
              {tx?.merchantName || merchantName || 'iBooth QRIS'}
            </div>
            <h1 style={{ fontSize: '22px', fontWeight: 800, margin: '6px 0 4px' }}>
              {template?.name || 'Sesi Photobooth'}
            </h1>
            <div style={{ fontSize: '28px', fontWeight: 900, color: 'var(--accent, #3b82f6)' }}>
              {formatRupiah(tx?.amountIdr ?? defaultPriceIdr)}
            </div>
          </div>

          {status === 'creating' && (
            <div style={{ padding: '48px 0', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px' }}>
              <QrCode size={42} style={{ opacity: 0.7 }} />
              <p style={{ margin: 0, fontSize: '14px', opacity: 0.8 }}>Menyiapkan kode QRIS dinamis...</p>
            </div>
          )}

          {status === 'waiting' && (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '14px' }}>
              <div
                style={{
                  background: '#ffffff',
                  padding: '14px',
                  borderRadius: '16px',
                  display: 'inline-flex',
                  boxShadow: '0 6px 24px rgba(0,0,0,0.15)',
                }}
              >
                {qrDataUrl ? (
                  <img src={qrDataUrl} alt="QRIS Payment" style={{ width: '260px', height: '260px', display: 'block' }} />
                ) : (
                  <div style={{ width: '260px', height: '260px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#111' }}>
                    Memuat QR...
                  </div>
                )}
              </div>

              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '14px', fontWeight: 700, padding: '6px 14px', borderRadius: '999px', background: 'rgba(59, 130, 246, 0.14)' }}>
                <Clock size={15} />
                <span>Berlaku {mins}:{secs}</span>
              </div>

              <p style={{ margin: 0, fontSize: '13px', opacity: 0.75, lineHeight: 1.5 }}>
                {kioskSettings?.paymentSubtitle?.trim() ||
                  'Scan menggunakan GoPay, OVO, DANA, ShopeePay, BCA Mobile, atau aplikasi bank berlogo QRIS.'}
              </p>

              {tx?.orderId && (
                <div style={{ fontSize: '11px', fontFamily: 'monospace', opacity: 0.55 }}>
                  Order: {tx.orderId}
                </div>
              )}
            </div>
          )}

          {status === 'paid' && (
            <div style={{ padding: '44px 0', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px', color: '#22c55e' }}>
              <CheckCircle2 size={56} />
              <div style={{ fontSize: '20px', fontWeight: 800 }}>Pembayaran Diterima!</div>
              <p style={{ margin: 0, fontSize: '14px', color: 'var(--text, #fff)', opacity: 0.8 }}>
                Membuka kamera photobooth...
              </p>
            </div>
          )}

          {(status === 'expired' || status === 'error') && (
            <div style={{ padding: '28px 0 8px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px' }}>
              <AlertCircle size={44} style={{ color: '#f59e0b' }} />
              <div style={{ fontSize: '17px', fontWeight: 700 }}>
                {status === 'expired' ? 'Waktu Pembayaran Habis' : 'Gagal Membuat QRIS'}
              </div>
              {errorMsg && (
                <p style={{ margin: 0, fontSize: '13px', opacity: 0.75 }}>{errorMsg}</p>
              )}
              <Button variant="primary" onClick={startQrisCharge} style={{ width: '100%', marginTop: '6px' }}>
                <RefreshCw size={16} />
                <span>Buat QRIS Baru</span>
              </Button>
            </div>
          )}

          {status !== 'paid' && (
            <form
              onSubmit={handleApplyVoucher}
              style={{
                marginTop: '18px',
                display: 'flex',
                flexDirection: 'column',
                gap: '8px',
                textAlign: 'left',
              }}
            >
              <div style={{ display: 'flex', gap: '8px' }}>
                <input
                  type="text"
                  placeholder="Punya kode voucher?"
                  value={voucherInput}
                  onChange={(e) => setVoucherInput(e.target.value.toUpperCase())}
                  disabled={voucherBusy}
                  style={{
                    flex: 1,
                    height: '44px',
                    borderRadius: '10px',
                    border: '1px solid var(--line, rgba(255,255,255,0.16))',
                    background: 'var(--bg, rgba(0,0,0,0.2))',
                    color: 'var(--text, #fff)',
                    padding: '0 12px',
                    fontSize: '14px',
                    fontFamily: 'monospace',
                    textTransform: 'uppercase',
                  }}
                />
                <Button
                  type="submit"
                  variant="secondary"
                  disabled={voucherBusy || !voucherInput.trim()}
                  style={{ height: '44px', flexShrink: 0 }}
                >
                  {voucherBusy ? 'Cek...' : 'Pakai'}
                </Button>
              </div>
              {appliedVoucherCode && (
                <div style={{ fontSize: '12px', color: '#22c55e', fontWeight: 600 }}>
                  Voucher {appliedVoucherCode} diterapkan.
                </div>
              )}
              {voucherError && (
                <div style={{ fontSize: '12px', color: '#ef4444', fontWeight: 600 }}>
                  {voucherError}
                </div>
              )}
            </form>
          )}

          {status !== 'paid' && (
            <div style={{ marginTop: '14px' }}>
              <Button
                variant="secondary"
                onClick={() => navigate(returnTo)}
                style={{ width: '100%' }}
              >
                <ArrowLeft size={16} />
                <span>Kembali Pilih Template</span>
              </Button>
            </div>
          )}
        </div>
      </main>
    </AppShell>
  );
}
