import "@supabase/functions-js/edge-runtime.d.ts";
import {
  callDokuSnapPost,
  formatIdrAmountValue,
  formatSnapTimestamp,
  generatePartnerReferenceNo,
  loadDokuSnapConfig,
  mapSnapTransactionStatus,
} from "../_shared/dokuSnap.ts";
import { recordPaymentTransaction, updatePaymentTransaction } from "../_shared/paymentDb.ts";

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
    config = loadDokuSnapConfig();
  } catch (err) {
    return jsonResponse(
      {
        ok: false,
        configured: false,
        error: err instanceof Error ? err.message : "DOKU SNAP not configured",
      },
      503
    );
  }

  const action = String(body.action || "generate").toLowerCase();

  try {
    if (action === "generate") {
      const amountIdr = Math.round(Number(body.amountIdr));
      if (!Number.isFinite(amountIdr) || amountIdr < 1) {
        return jsonResponse({ ok: false, error: "Invalid amountIdr (must be >= 1)" }, 400);
      }

      const partnerReferenceNo = String(body.partnerReferenceNo || generatePartnerReferenceNo()).slice(0, 64);
      const terminalId = String(body.terminalId || config.terminalId).slice(0, 16);
      const postalCode = String(body.postalCode || config.postalCode);
      const feeType = String(body.feeType || config.feeType);
      const validityMinutes = Math.min(Math.max(Number(body.validityMinutes) || 15, 1), 1440);
      const expiresAt = formatSnapTimestamp(new Date(Date.now() + validityMinutes * 60_000));

      const payload = {
        partnerReferenceNo,
        amount: {
          value: formatIdrAmountValue(amountIdr),
          currency: "IDR",
        },
        merchantId: config.merchantId,
        terminalId,
        validityPeriod: expiresAt,
        additionalInfo: {
          postalCode,
          feeType,
        },
      };

      const result = await callDokuSnapPost<Record<string, unknown>>(
        config,
        "/snap-adapter/b2b/v1.0/qr/qr-mpm-generate",
        payload
      );

      if (!result.ok || !result.data?.qrContent) {
        return jsonResponse(
          {
            ok: false,
            env: config.env,
            error: String(result.data?.responseMessage || "Failed to generate QRIS"),
            responseCode: result.data?.responseCode,
            raw: result.data,
          },
          result.status >= 400 ? result.status : 502
        );
      }

      const finalPartnerRef = String(result.data.partnerReferenceNo || partnerReferenceNo);
      const finalRef = String(result.data.referenceNo || partnerReferenceNo);

      await recordPaymentTransaction({
        reference_no: finalPartnerRef,
        provider_reference_no: finalRef,
        provider: "doku_qris",
        env: config.env,
        amount_idr: amountIdr,
        status: "PENDING",
        channel: "QRIS",
        qr_content: String(result.data.qrContent),
        item_name: body.itemName ? String(body.itemName) : "iBooth Session",
        merchant_name: body.merchantName ? String(body.merchantName) : null,
        expires_at: expiresAt,
        raw_create: result.data,
      });

      return jsonResponse({
        ok: true,
        env: config.env,
        partnerReferenceNo: finalPartnerRef,
        referenceNo: finalRef,
        qrContent: result.data.qrContent,
        terminalId: result.data.terminalId || terminalId,
        amountIdr,
        expiresAt,
        responseCode: result.data.responseCode,
        responseMessage: result.data.responseMessage,
      });
    }

    if (action === "status") {
      const originalPartnerReferenceNo = String(body.originalPartnerReferenceNo || "").trim();
      const originalReferenceNo = String(body.originalReferenceNo || originalPartnerReferenceNo).trim();

      if (!originalPartnerReferenceNo) {
        return jsonResponse(
          { ok: false, error: "originalPartnerReferenceNo is required" },
          400
        );
      }

      const payload = {
        originalReferenceNo,
        originalPartnerReferenceNo,
        serviceCode: "47",
        merchantId: config.merchantId,
      };

      const result = await callDokuSnapPost<Record<string, unknown>>(
        config,
        "/snap-adapter/b2b/v1.0/qr/qr-mpm-query",
        payload
      );

      const latestCode = String(result.data?.latestTransactionStatus || "");
      const status = mapSnapTransactionStatus(latestCode);

      if (result.ok && status !== "UNKNOWN") {
        await updatePaymentTransaction(originalPartnerReferenceNo, {
          status,
          channel: "QRIS",
          provider_reference_no: originalReferenceNo || undefined,
          paid_at: status === "PAID" ? (String(result.data?.paidTime || "") || new Date().toISOString()) : undefined,
          raw_status: result.data,
        });
      }

      return jsonResponse({
        ok: result.ok,
        env: config.env,
        status,
        latestTransactionStatus: latestCode,
        responseCode: result.data?.responseCode,
        responseMessage: result.data?.responseMessage,
        paidTime: result.data?.paidTime || null,
        originalPartnerReferenceNo,
        originalReferenceNo,
        raw: result.data,
      }, result.ok ? 200 : (result.status >= 400 ? result.status : 502));
    }

    return jsonResponse({ ok: false, error: `Unsupported action: ${action}` }, 400);
  } catch (err) {
    console.error("[doku-qris] error:", err);
    return jsonResponse(
      {
        ok: false,
        env: config.env,
        error: err instanceof Error ? err.message : "Internal error",
      },
      500
    );
  }
});
