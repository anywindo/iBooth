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
 * Create a DOKU Checkout payment link via the `doku-checkout` Supabase Edge Function.
 * Pass `paymentMethodTypes: []` to let DOKU show all active channels (useful in Sandbox
 * while QRIS Mall ID is still pending).
 */
export async function createDokuCheckout({
  amountIdr,
  invoiceNumber,
  itemName = 'iBooth Session',
  merchantName,
  dueMinutes = 15,
  paymentMethodTypes = [],
  callbackUrl,
}) {
  if (!supabase) {
    throw new Error('Supabase client is not configured');
  }

  const { data, error } = await supabase.functions.invoke('doku-checkout', {
    body: {
      action: 'create',
      amountIdr,
      invoiceNumber,
      itemName,
      merchantName,
      dueMinutes,
      paymentMethodTypes,
      callbackUrl,
    },
  });

  if (error) {
    throw new Error(error.message || 'Failed to invoke doku-checkout function');
  }
  if (!data?.ok || !data?.paymentUrl) {
    throw new Error(data?.error || 'DOKU Checkout creation failed');
  }

  return data;
}

/**
 * Poll the payment status of a DOKU Checkout invoice.
 */
export async function checkDokuCheckoutStatus({ invoiceNumber }) {
  if (!supabase) {
    throw new Error('Supabase client is not configured');
  }

  const { data, error } = await supabase.functions.invoke('doku-checkout', {
    body: {
      action: 'status',
      invoiceNumber,
    },
  });

  if (error) {
    throw new Error(error.message || 'Failed to check DOKU Checkout status');
  }

  return data;
}

/**
 * Unified kiosk payment creator:
 * 1. Tries native DOKU SNAP QRIS (`doku-qris`) first.
 * 2. Automatically falls back to DOKU Checkout (`doku-checkout`) if SNAP QRIS
 *    is not yet provisioned (e.g. pending Mall ID in Sandbox/Production).
 */
export async function createKioskPayment({
  amountIdr,
  itemName = 'iBooth Session',
  merchantName,
  validityMinutes = 15,
}) {
  try {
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
      paymentUrl: null,
      amountIdr: snap.amountIdr,
      expiresAt: snap.expiresAt,
    };
  } catch (snapErr) {
    console.info('[kioskPayment] SNAP QRIS unavailable, falling back to DOKU Checkout:', snapErr?.message);
    const checkout = await createDokuCheckout({
      amountIdr,
      itemName,
      merchantName,
      dueMinutes: validityMinutes,
      paymentMethodTypes: [],
    });
    return {
      provider: 'doku_checkout',
      env: checkout.env || 'sandbox',
      referenceNo: checkout.invoiceNumber,
      providerReferenceNo: checkout.tokenId,
      qrPayload: checkout.paymentUrl,
      paymentUrl: checkout.paymentUrl,
      amountIdr: checkout.amountIdr,
      expiresAt: checkout.expiredDate,
    };
  }
}

/**
 * Unified status poller for a payment returned by `createKioskPayment`.
 */
export async function checkKioskPaymentStatus(payment) {
  if (!payment?.referenceNo) {
    return { ok: false, status: 'PENDING' };
  }

  if (payment.provider === 'doku_qris') {
    return checkDokuQrisStatus({
      originalPartnerReferenceNo: payment.referenceNo,
      originalReferenceNo: payment.providerReferenceNo,
    });
  }

  if (payment.provider === 'doku_checkout') {
    return checkDokuCheckoutStatus({
      invoiceNumber: payment.referenceNo,
    });
  }

  return { ok: false, status: 'PENDING' };
}
