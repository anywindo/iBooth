import "@supabase/functions-js/edge-runtime.d.ts";
import { recordPaymentTransaction, updatePaymentTransaction } from "../_shared/paymentDb.ts";

// DOKU Checkout (QRIS) — works in Sandbox immediately with only Client-Id + Secret Key.
// No QRIS merchantId (Mall ID) or RSA private key required.

const encoder = new TextEncoder();

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function jsonResponse(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

async function sha256Base64(input: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(input));
  return arrayBufferToBase64(digest);
}

async function hmacSha256Base64(secret: string, stringToSign: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, encoder.encode(stringToSign));
  return arrayBufferToBase64(sig);
}

function formatUtcTimestamp(date = new Date()): string {
  return date.toISOString().replace(/\.\d{3}Z$/, "Z");
}

function generateInvoiceNumber(prefix = "IBOOTH"): string {
  const stamp = Date.now().toString(36).toUpperCase();
  const rand = crypto.getRandomValues(new Uint32Array(1))[0].toString(36).toUpperCase();
  return `${prefix}-${stamp}-${rand}`.slice(0, 64);
}

function loadConfig() {
  const envRaw = (Deno.env.get("DOKU_ENV") || "sandbox").toLowerCase();
  const env = envRaw === "production" ? "production" : "sandbox";
  const baseUrl = (
    Deno.env.get("DOKU_BASE_URL") ||
    (env === "production" ? "https://api.doku.com" : "https://api-sandbox.doku.com")
  ).replace(/\/+$/, "");

  const clientId = Deno.env.get("DOKU_CLIENT_ID") || "";
  const clientSecret = Deno.env.get("DOKU_CLIENT_SECRET") || "";

  if (!clientId || !clientSecret) {
    throw new Error("Missing DOKU_CLIENT_ID or DOKU_CLIENT_SECRET");
  }

  return { env, baseUrl, clientId, clientSecret };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return jsonResponse({ ok: false, error: "Method not allowed" }, 405);
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return jsonResponse({ ok: false, error: "Invalid JSON body" }, 400);
  }

  let config;
  try {
    config = loadConfig();
  } catch (err) {
    return jsonResponse(
      { ok: false, error: err instanceof Error ? err.message : "DOKU not configured" },
      503
    );
  }

  const action = String(body.action || "create").toLowerCase();

  try {
    if (action === "create") {
      const amountIdr = Math.round(Number(body.amountIdr));
      if (!Number.isFinite(amountIdr) || amountIdr < 1) {
        return jsonResponse({ ok: false, error: "Invalid amountIdr (must be >= 1)" }, 400);
      }

      const invoiceNumber = String(body.invoiceNumber || generateInvoiceNumber()).slice(0, 64);
      const dueMinutes = Math.min(Math.max(Number(body.dueMinutes) || 15, 1), 1440);
      const callbackUrl = body.callbackUrl ? String(body.callbackUrl) : undefined;
      const lineItemName = String(body.itemName || "iBooth Session");

      const paymentMethodTypes = Array.isArray(body.paymentMethodTypes)
        ? body.paymentMethodTypes.map((m) => String(m)).filter(Boolean)
        : ["QRIS"];

      const payload: Record<string, unknown> = {
        order: {
          amount: amountIdr,
          invoice_number: invoiceNumber,
          currency: "IDR",
          ...(callbackUrl ? { callback_url: callbackUrl } : {}),
          line_items: [
            {
              name: lineItemName,
              price: amountIdr,
              quantity: 1,
            },
          ],
        },
        payment: {
          payment_due_date: dueMinutes,
          ...(paymentMethodTypes.length > 0 ? { payment_method_types: paymentMethodTypes } : {}),
        },
      };

      const requestTarget = "/checkout/v1/payment";
      const requestId = crypto.randomUUID();
      const requestTimestamp = formatUtcTimestamp();
      const rawBody = JSON.stringify(payload);
      const digest = await sha256Base64(rawBody);
      const stringToSign =
        `Client-Id:${config.clientId}\n` +
        `Request-Id:${requestId}\n` +
        `Request-Timestamp:${requestTimestamp}\n` +
        `Request-Target:${requestTarget}\n` +
        `Digest:${digest}`;
      const signature = await hmacSha256Base64(config.clientSecret, stringToSign);

      const res = await fetch(`${config.baseUrl}${requestTarget}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Client-Id": config.clientId,
          "Request-Id": requestId,
          "Request-Timestamp": requestTimestamp,
          "Signature": `HMACSHA256=${signature}`,
        },
        body: rawBody,
      });

      const data = await res.json().catch(() => ({}));
      const paymentUrl = data?.response?.payment?.url;
      if (!res.ok || !paymentUrl) {
        return jsonResponse(
          {
            ok: false,
            env: config.env,
            error: data?.error?.message || data?.message || `HTTP ${res.status}`,
            raw: data,
          },
          res.status >= 400 ? res.status : 502
        );
      }

      const finalInvoiceNumber = String(data?.response?.order?.invoice_number || invoiceNumber);
      const tokenId = data?.response?.payment?.token_id ? String(data.response.payment.token_id) : null;
      const expiredDate = data?.response?.payment?.expired_date ? String(data.response.payment.expired_date) : null;

      await recordPaymentTransaction({
        reference_no: finalInvoiceNumber,
        provider_reference_no: tokenId,
        provider: "doku_checkout",
        env: config.env,
        amount_idr: amountIdr,
        status: "PENDING",
        channel: paymentMethodTypes.length === 1 ? paymentMethodTypes[0] : null,
        payment_url: String(paymentUrl),
        item_name: lineItemName,
        merchant_name: body.merchantName ? String(body.merchantName) : null,
        raw_create: data,
      });

      return jsonResponse({
        ok: true,
        env: config.env,
        invoiceNumber: finalInvoiceNumber,
        amountIdr,
        paymentUrl,
        tokenId,
        expiredDate,
      });
    }

    if (action === "status") {
      const invoiceNumber = String(body.invoiceNumber || "").trim();
      if (!invoiceNumber) {
        return jsonResponse({ ok: false, error: "invoiceNumber is required" }, 400);
      }

      const requestTarget = `/orders/v1/status/${encodeURIComponent(invoiceNumber)}`;
      const requestId = crypto.randomUUID();
      const requestTimestamp = formatUtcTimestamp();
      const stringToSign =
        `Client-Id:${config.clientId}\n` +
        `Request-Id:${requestId}\n` +
        `Request-Timestamp:${requestTimestamp}\n` +
        `Request-Target:${requestTarget}`;
      const signature = await hmacSha256Base64(config.clientSecret, stringToSign);

      const res = await fetch(`${config.baseUrl}${requestTarget}`, {
        method: "GET",
        headers: {
          "Client-Id": config.clientId,
          "Request-Id": requestId,
          "Request-Timestamp": requestTimestamp,
          "Signature": `HMACSHA256=${signature}`,
        },
      });

      const data = await res.json().catch(() => ({}));
      const txStatus = String(data?.transaction?.status || "").toUpperCase();
      const orderStatus = String(data?.order?.status || "").toUpperCase();
      const channelId = data?.channel?.id ? String(data.channel.id) : null;
      const status = txStatus === "SUCCESS"
        ? "PAID"
        : txStatus === "FAILED"
          ? "FAILED"
          : orderStatus === "ORDER_EXPIRED"
            ? "EXPIRED"
            : "PENDING";

      if (res.ok && status !== "UNKNOWN") {
        await updatePaymentTransaction(invoiceNumber, {
          status,
          channel: channelId,
          paid_at: status === "PAID" ? (data?.transaction?.date || new Date().toISOString()) : undefined,
          raw_status: data,
        });
      }

      return jsonResponse(
        {
          ok: res.ok,
          env: config.env,
          invoiceNumber,
          status,
          transactionStatus: txStatus || null,
          orderStatus: orderStatus || null,
          raw: data,
        },
        res.ok ? 200 : (res.status >= 400 ? res.status : 502)
      );
    }

    return jsonResponse({ ok: false, error: `Unsupported action: ${action}` }, 400);
  } catch (err) {
    console.error("[doku-checkout] error:", err);
    return jsonResponse(
      { ok: false, env: config.env, error: err instanceof Error ? err.message : "Internal error" },
      500
    );
  }
});
