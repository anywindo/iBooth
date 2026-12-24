import "@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "@supabase/supabase-js";

const encoder = new TextEncoder();

function toHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function sha512Hex(input: string): Promise<string> {
  const hash = await crypto.subtle.digest("SHA-512", encoder.encode(input));
  return toHex(hash);
}

function timingSafeEqualHex(a: string, b: string): boolean {
  const normA = a.toLowerCase();
  const normB = b.toLowerCase();
  if (normA.length !== normB.length) return false;
  let diff = 0;
  for (let i = 0; i < normA.length; i++) {
    diff |= normA.charCodeAt(i) ^ normB.charCodeAt(i);
  }
  return diff === 0;
}

function parseMidtransTime(value: unknown): string | null {
  if (typeof value !== "string" || !value.trim()) return null;
  const trimmed = value.trim();
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(trimmed)) {
    return `${trimmed.replace(" ", "T")}+07:00`;
  }
  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

function jsonResponse(payload: unknown, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

async function fetchMidtransStatus(orderId: string, serverKey: string) {
  const baseUrl = Deno.env.get("MIDTRANS_IS_PRODUCTION") === "true"
    ? "https://api.midtrans.com"
    : "https://api.sandbox.midtrans.com";
  try {
    const res = await fetch(
      `${baseUrl}/v2/${encodeURIComponent(orderId)}/status`,
      {
        method: "GET",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
          Authorization: `Basic ${btoa(`${serverKey}:`)}`,
        },
      }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as Record<string, unknown>;
    if (!data || String(data.order_id || orderId) !== orderId) return null;
    return data;
  } catch {
    return null;
  }
}

Deno.serve(async (req) => {
  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  const serverKey = (Deno.env.get("MIDTRANS_SERVER_KEY") || "").trim();
  if (!serverKey) {
    return jsonResponse({ error: "MIDTRANS_SERVER_KEY is not configured" }, 500);
  }

  try {
    // Non-strict JSON parsing so new Midtrans fields never break compatibility
    const notification = (await req.json()) as Record<string, unknown>;
    const orderId = String(notification?.order_id || "");
    const statusCode = String(notification?.status_code || "");
    const grossAmount = String(notification?.gross_amount || "");
    const signatureKey = String(notification?.signature_key || "").trim();

    if (!orderId || !statusCode || !grossAmount || !signatureKey) {
      return jsonResponse({ error: "Missing required notification fields" }, 400);
    }

    const expectedSignature = await sha512Hex(
      `${orderId}${statusCode}${grossAmount}${serverKey}`
    );
    let payload: Record<string, unknown> = notification;
    if (!timingSafeEqualHex(signatureKey, expectedSignature)) {
      // Fallback: verify directly with Midtrans so the notification is not lost
      // when the signature does not match (e.g. key mismatch or whitespace).
      const verified = await fetchMidtransStatus(orderId, serverKey);
      if (!verified || !verified.transaction_status) {
        return jsonResponse({ error: "Invalid signature_key" }, 403);
      }
      const notifiedAmount = Math.round(Number(grossAmount)) || 0;
      const verifiedAmount = Math.round(Number(verified.gross_amount)) || 0;
      if (verifiedAmount && notifiedAmount && verifiedAmount !== notifiedAmount) {
        return jsonResponse({ error: "Amount mismatch" }, 403);
      }
      // Use the trusted status from Midtrans as the source of truth
      payload = {
        ...notification,
        transaction_status: verified.transaction_status,
        fraud_status: verified.fraud_status ?? notification.fraud_status,
        transaction_id: verified.transaction_id ?? notification.transaction_id,
        gross_amount: verified.gross_amount ?? notification.gross_amount,
        currency: verified.currency ?? notification.currency,
        issuer: verified.issuer ?? notification.issuer,
        settlement_time: verified.settlement_time ?? notification.settlement_time,
      };
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!supabaseUrl || !serviceKey) {
      return jsonResponse({ ok: true });
    }

    const supabase = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const incomingStatus = String(payload?.transaction_status || "pending");

    try {
      const { data: existing } = await supabase
        .from("kiosk_payments")
        .select("status")
        .eq("order_id", orderId)
        .maybeSingle();

      // Protect against out-of-order notifications (e.g. pending arriving after settlement)
      if (existing?.status === "settlement" && incomingStatus === "pending") {
        return jsonResponse({ ok: true, ignored: "already_settled" });
      }

      const parsedAmount = Math.round(Number(grossAmount)) || 0;
      const settlementTime = parseMidtransTime(payload?.settlement_time);

      await supabase.from("kiosk_payments").upsert(
        {
          order_id: orderId,
          transaction_id: payload?.transaction_id ? String(payload.transaction_id) : null,
          gross_amount: parsedAmount,
          currency: payload?.currency ? String(payload.currency) : "IDR",
          acquirer: payload?.acquirer ? String(payload.acquirer) : "gopay",
          status: incomingStatus,
          fraud_status: payload?.fraud_status ? String(payload.fraud_status) : null,
          issuer: payload?.issuer ? String(payload.issuer) : null,
          settlement_time: settlementTime,
          raw_last_notification: payload,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "order_id" }
      );
    } catch {
      // Return 200 if signature was valid so Midtrans does not retry endlessly on missing table
    }

    return jsonResponse({ ok: true });
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : "Webhook processing failed" },
      400
    );
  }
});
