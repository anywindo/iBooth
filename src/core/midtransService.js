import { supabase } from '../utils/supabase.js';

async function invokeMidtrans(payload) {
  const { data, error } = await supabase.functions.invoke('midtrans-qris', {
    body: payload,
  });

  if (error) {
    let message = error.message || 'Midtrans request failed';
    try {
      if (error.context && typeof error.context.json === 'function') {
        const ctxBody = await error.context.json();
        if (ctxBody?.error) message = ctxBody.error;
      }
    } catch {
      // Ignore context parse failure and keep default message
    }
    throw new Error(message);
  }

  if (data?.error) {
    throw new Error(data.error);
  }

  return data;
}

export async function createQrisCharge({
  amount,
  merchantName = 'iBooth Studio',
  acquirer = 'gopay',
  itemName = 'iBooth Photo Session',
}) {
  return invokeMidtrans({
    action: 'charge',
    amount: Math.round(Number(amount) || 0),
    merchantName,
    acquirer,
    itemName,
  });
}

export async function getQrisStatus(orderId) {
  return invokeMidtrans({
    action: 'status',
    orderId,
  });
}

export async function cancelQrisTransaction(orderId) {
  return invokeMidtrans({
    action: 'cancel',
    orderId,
  });
}
