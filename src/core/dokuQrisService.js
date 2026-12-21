import { supabase } from '../utils/supabase.js';

/**
 * Generate a dynamic QRIS (BI-SNAP) payment via the `doku-qris` Supabase Edge Function.
 */
export async function generateDokuQris({
  amountIdr,
  partnerReferenceNo,
  terminalId,
  postalCode,
  feeType,
  validityMinutes = 15,
  itemName = 'iBooth Session',
  merchantName,
}) {
  if (!supabase) {
    throw new Error('Supabase client is not configured');
  }

  const { data, error } = await supabase.functions.invoke('doku-qris', {
    body: {
      action: 'generate',
      amountIdr,
      partnerReferenceNo,
      terminalId,
      postalCode,
      feeType,
      validityMinutes,
      itemName,
      merchantName,
    },
  });

  if (error) {
    throw new Error(error.message || 'Failed to invoke doku-qris function');
  }
  if (!data?.ok || !data?.qrContent) {
    throw new Error(data?.error || 'DOKU QRIS generation failed');
  }

  return data;
}

/**
 * Poll the payment status of a previously generated DOKU SNAP QRIS transaction.
 */
export async function checkDokuQrisStatus({
  originalPartnerReferenceNo,
  originalReferenceNo,
}) {
  if (!supabase) {
    throw new Error('Supabase client is not configured');
  }

  const { data, error } = await supabase.functions.invoke('doku-qris', {
    body: {
      action: 'status',
      originalPartnerReferenceNo,
      originalReferenceNo,
    },
  });

  if (error) {
    throw new Error(error.message || 'Failed to check DOKU QRIS status');
  }

  return data;
}

/**
 * Refund a previously paid DOKU SNAP QRIS transaction.
 */
export async function refundDokuQris({
  originalPartnerReferenceNo,
  originalReferenceNo,
  partnerRefundNo,
  refundAmountIdr,
  reason = 'Customer refund',
  approvalCode,
}) {
  if (!supabase) {
    throw new Error('Supabase client is not configured');
  }

  const { data, error } = await supabase.functions.invoke('doku-qris', {
    body: {
      action: 'refund',
      originalPartnerReferenceNo,
      originalReferenceNo,
      partnerRefundNo,
      refundAmountIdr,
      reason,
      approvalCode,
    },
  });

  if (error) {
    throw new Error(error.message || 'Failed to refund DOKU QRIS payment');
  }
  if (!data?.ok) {
    throw new Error(data?.error || data?.responseMessage || 'DOKU QRIS refund failed');
  }

  return data;
}

/**
 * Decode a static or dynamic QRIS string via DOKU SNAP.
 */
export async function decodeDokuQris({
  qrContent,
  partnerReferenceNo,
  scanTime,
}) {
  if (!supabase) {
    throw new Error('Supabase client is not configured');
  }

  const { data, error } = await supabase.functions.invoke('doku-qris', {
    body: {
      action: 'decode',
      qrContent,
      partnerReferenceNo,
      scanTime,
    },
  });

  if (error) {
    throw new Error(error.message || 'Failed to decode QRIS');
  }
  if (!data?.ok) {
    throw new Error(data?.error || data?.responseMessage || 'DOKU QRIS decode failed');
  }

  return data;
}

/**
 * Execute a QRIS MPM payment (B2B2C) via DOKU SNAP.
 */
export async function payDokuQris({
  qrContent,
  amountIdr,
  feeAmountIdr,
  partnerReferenceNo,
  authorizationCustomer,
}) {
  if (!supabase) {
    throw new Error('Supabase client is not configured');
  }

  const { data, error } = await supabase.functions.invoke('doku-qris', {
    body: {
      action: 'payment',
      qrContent,
      amountIdr,
      feeAmountIdr,
      partnerReferenceNo,
      authorizationCustomer,
    },
  });

  if (error) {
    throw new Error(error.message || 'Failed to pay DOKU QRIS');
  }
  if (!data?.ok) {
    throw new Error(data?.error || data?.responseMessage || 'DOKU QRIS payment failed');
  }

  return data;
}

/**
 * Cancel / expire a previously generated DOKU SNAP QRIS code so it can no longer be paid.
 */
export async function cancelDokuQris({
  partnerReferenceNo,
  referenceNo,
  reason = 'Canceled by user',
}) {
  if (!supabase) {
    throw new Error('Supabase client is not configured');
  }

  const { data, error } = await supabase.functions.invoke('doku-qris', {
    body: {
      action: 'cancel',
      partnerReferenceNo,
      referenceNo,
      reason,
    },
  });

  if (error) {
    throw new Error(error.message || 'Failed to cancel DOKU QRIS');
  }

  return data;
}

/**
 * Create a kiosk QRIS payment via DOKU SNAP (`doku-qris`).
 */
export async function createKioskPayment({
  amountIdr,
  itemName = 'iBooth Session',
  merchantName,
  validityMinutes = 15,
}) {
  const snap = await generateDokuQris({
    amountIdr,
    itemName,
    merchantName,
    validityMinutes,
  });
  return {
    provider: 'doku_qris',
    env: snap.env || 'sandbox',
    referenceNo: snap.partnerReferenceNo,
    providerReferenceNo: snap.referenceNo,
    qrPayload: snap.qrContent,
    amountIdr: snap.amountIdr,
    expiresAt: snap.expiresAt,
  };
}

/**
 * Poll status for a QRIS payment returned by `createKioskPayment`.
 */
export async function checkKioskPaymentStatus(payment) {
  if (!payment?.referenceNo) {
    return { ok: false, status: 'PENDING' };
  }

  return checkDokuQrisStatus({
    originalPartnerReferenceNo: payment.referenceNo,
    originalReferenceNo: payment.providerReferenceNo,
  });
}
