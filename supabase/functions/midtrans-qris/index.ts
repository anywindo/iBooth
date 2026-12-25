import "@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "@supabase/supabase-js";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const ORDER_ID_REGEX = /^[a-zA-Z0-9._~-]{4,64}$/;
const TERMINAL_STATUSES = new Set(["settlement", "expire", "cancel", "deny"]);

function jsonResponse(payload: unknown, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function getServiceSupabase() {
  const url = Deno.env.get("SUPABASE_URL");
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) return null;
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function generateOrderId(): string {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  const suffix = Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  return `IB-${Date.now()}-${suffix}`;
}

function parseMidtransTime(value: unknown): string | null {
  if (typeof value !== "string" || !value.trim()) return null;
  const trimmed = value.trim();
  // Midtrans timestamps are GMT+7 in "YYYY-MM-DD HH:MM:SS" format
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(trimmed)) {
    return `${trimmed.replace(" ", "T")}+07:00`;
  }
  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

function isPaidStatus(status: unknown, fraudStatus: unknown): boolean {
  return status === "settlement" && (!fraudStatus || fraudStatus === "accept");
}

function extractActionUrl(actions: unknown, name: string): string {
  if (!Array.isArray(actions)) return "";
  const match = actions.find(
    (item) => item && typeof item === "object" && (item as Record<string, unknown>).name === name
  ) as Record<string, unknown> | undefined;
  return typeof match?.url === "string" ? match.url : "";
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  const serverKey = (Deno.env.get("MIDTRANS_SERVER_KEY") || "").trim();
  if (!serverKey) {
    return jsonResponse(
      { error: "MIDTRANS_SERVER_KEY is not configured on Edge Function" },
      500
    );
  }

  const isProduction = Deno.env.get("MIDTRANS_IS_PRODUCTION") === "true";
  const baseUrl = isProduction
    ? "https://api.midtrans.com"
    : "https://api.sandbox.midtrans.com";
  const authHeader = `Basic ${btoa(`${serverKey}:`)}`;
  const supabase = getServiceSupabase();

  if (!supabase) {
    return jsonResponse({ error: "Supabase service client not configured" }, 500);
  }

  const reqAuth = req.headers.get("authorization") || "";
  const bearerMatch = reqAuth.match(/^Bearer\s+(.+)$/i);
  const jwt = bearerMatch ? bearerMatch[1].trim() : "";
  if (!jwt) {
    return jsonResponse({ error: "Unauthorized: missing Bearer token" }, 401);
  }

  const { data: userData, error: userErr } = await supabase.auth.getUser(jwt);
  if (userErr || !userData?.user) {
    return jsonResponse({ error: "Unauthorized: invalid token" }, 401);
  }

  const { data: membership, error: memberErr } = await supabase
    .from("tenant_members")
    .select("tenant_id")
    .eq("user_id", userData.user.id)
    .limit(1)
    .maybeSingle();

  if (memberErr || !membership) {
    return jsonResponse({ error: "Forbidden: tenant membership required" }, 403);
  }

  try {
    const body = await req.json();
    const action = String(body?.action || "");

    if (action === "charge") {
      const rawAmount = Number(body?.amount);
      if (!Number.isInteger(rawAmount) || rawAmount < 1000 || rawAmount > 10000000) {
        return jsonResponse(
          { error: "Amount must be an integer between 1,000 and 10,000,000 IDR" },
          400
        );
      }

      const merchantName = String(body?.merchantName || "iBooth Studio").trim().slice(0, 64) || "iBooth Studio";
      const rawAcquirer = String(body?.acquirer || "gopay").trim().toLowerCase();
      const acquirer = rawAcquirer === "airpay shopee" ? "airpay shopee" : "gopay";
      const itemName = String(body?.itemName || "iBooth Photo Session").trim().slice(0, 50) || "iBooth Photo Session";

      const orderId = generateOrderId();
      const idempotencyKey = crypto.randomUUID();
      const supabaseUrl = (Deno.env.get("SUPABASE_URL") || "").replace(/\/+$/, "");

      const headers: Record<string, string> = {
        Accept: "application/json",
        "Content-Type": "application/json",
        Authorization: authHeader,
        "Idempotency-Key": idempotencyKey,
      };
      if (supabaseUrl) {
        headers["X-Override-Notification"] = `${supabaseUrl}/functions/v1/midtrans-webhook`;
      }

      const midtransRes = await fetch(`${baseUrl}/v2/charge`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          payment_type: "qris",
          transaction_details: {
            order_id: orderId,
            gross_amount: rawAmount,
          },
          qris: {
            acquirer,
          },
          item_details: [
            {
              id: "ibooth-session",
              price: rawAmount,
              quantity: 1,
              name: itemName,
            },
          ],
        }),
      });

      const data = await midtransRes.json();
      if (!midtransRes.ok || (data?.status_code && !["200", "201"].includes(String(data.status_code)))) {
        return jsonResponse(
          {
            error: data?.status_message || data?.error_messages?.[0] || "Midtrans QRIS charge failed",
            statusCode: data?.status_code,
          },
          midtransRes.ok ? 400 : midtransRes.status
        );
      }

      const qrString = typeof data?.qr_string === "string" ? data.qr_string : "";
      const qrUrl = extractActionUrl(data?.actions, "generate-qr-code");
      const qrUrlV2 = extractActionUrl(data?.actions, "generate-qr-code-v2");
      const status = String(data?.transaction_status || "pending");
      const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();

      if (supabase) {
        try {
          await supabase.from("kiosk_payments").upsert(
            {
              order_id: orderId,
              transaction_id: data?.transaction_id || null,
              merchant_name: merchantName,
              gross_amount: rawAmount,
              currency: data?.currency || "IDR",
              acquirer: data?.acquirer || acquirer,
              status,
              fraud_status: data?.fraud_status || null,
              qr_string: qrString || null,
              qr_url: qrUrl || null,
              qr_url_v2: qrUrlV2 || null,
              is_sandbox: !isProduction,
              raw_charge_response: data,
              expires_at: expiresAt,
              updated_at: new Date().toISOString(),
            },
            { onConflict: "order_id" }
          );
        } catch {
          // Best-effort persistence: do not block Sandbox testing if DB table is not pushed yet
        }
      }

      return jsonResponse({
        orderId,
        transactionId: data?.transaction_id || null,
        status,
        grossAmount: rawAmount,
        qrString,
        qrUrl,
        qrUrlV2,
        isSandbox: !isProduction,
        simulatorUrl: !isProduction
          ? "https://simulator.sandbox.midtrans.com/v2/qris/index"
          : null,
        expiresAt,
      });
    }

    if (action === "status") {
      const orderId = String(body?.orderId || "").trim();
      if (!ORDER_ID_REGEX.test(orderId)) {
        return jsonResponse({ error: "Invalid orderId format" }, 400);
      }

      if (supabase) {
        try {
          const { data: existing } = await supabase
            .from("kiosk_payments")
            .select("order_id, transaction_id, status, fraud_status, issuer, settlement_time")
            .eq("order_id", orderId)
            .maybeSingle();

          if (existing && TERMINAL_STATUSES.has(existing.status)) {
            return jsonResponse({
              orderId: existing.order_id,
              transactionId: existing.transaction_id,
              status: existing.status,
              fraudStatus: existing.fraud_status,
              statusCode: existing.status === "settlement" ? "200" : "202",
              paid: isPaidStatus(existing.status, existing.fraud_status),
              issuer: existing.issuer || null,
              settlementTime: existing.settlement_time || null,
            });
          }
        } catch {
          // Fall through to Midtrans GET status
        }
      }

      const midtransRes = await fetch(
        `${baseUrl}/v2/${encodeURIComponent(orderId)}/status`,
        {
          method: "GET",
          headers: {
            Accept: "application/json",
            "Content-Type": "application/json",
            Authorization: authHeader,
          },
        }
      );

      const data = await midtransRes.json();
      if (!midtransRes.ok && midtransRes.status !== 404) {
        return jsonResponse(
          { error: data?.status_message || "Failed to fetch Midtrans status" },
          midtransRes.status
        );
      }

      const status = String(data?.transaction_status || "pending");
      const fraudStatus = data?.fraud_status ? String(data.fraud_status) : null;
      const settlementTime = parseMidtransTime(data?.settlement_time);
      const paid = isPaidStatus(status, fraudStatus);

      if (supabase && data?.transaction_status) {
        try {
          await supabase
            .from("kiosk_payments")
            .update({
              transaction_id: data?.transaction_id || undefined,
              status,
              fraud_status: fraudStatus,
              issuer: data?.issuer || undefined,
              settlement_time: settlementTime || undefined,
              updated_at: new Date().toISOString(),
            })
            .eq("order_id", orderId);
        } catch {
          // Best-effort persistence
        }
      }

      return jsonResponse({
        orderId,
        transactionId: data?.transaction_id || null,
        status,
        fraudStatus,
        statusCode: String(data?.status_code || ""),
        paid,
        issuer: data?.issuer || null,
        settlementTime,
      });
    }

    if (action === "cancel") {
      const orderId = String(body?.orderId || "").trim();
      if (!ORDER_ID_REGEX.test(orderId)) {
        return jsonResponse({ error: "Invalid orderId format" }, 400);
      }

      const midtransRes = await fetch(
        `${baseUrl}/v2/${encodeURIComponent(orderId)}/cancel`,
        {
          method: "POST",
          headers: {
            Accept: "application/json",
            "Content-Type": "application/json",
            Authorization: authHeader,
          },
        }
      );

      const data = await midtransRes.json();
      const statusCode = String(data?.status_code || "");

      if (statusCode === "412") {
        return jsonResponse({
          orderId,
          canceled: false,
          statusCode,
          statusMessage: data?.status_message || "Merchant cannot modify the status of the transaction",
        });
      }

      if (!midtransRes.ok && statusCode !== "200") {
        return jsonResponse(
          { error: data?.status_message || "Failed to cancel Midtrans transaction" },
          midtransRes.status
        );
      }

      if (supabase) {
        try {
          await supabase
            .from("kiosk_payments")
            .update({
              status: "cancel",
              updated_at: new Date().toISOString(),
            })
            .eq("order_id", orderId);
        } catch {
          // Best-effort persistence
        }
      }

      return jsonResponse({
        orderId,
        canceled: true,
        status: "cancel",
      });
    }

    return jsonResponse({ error: `Unsupported action: ${action}` }, 400);
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : "Midtrans request failed" },
      500
    );
  }
});
