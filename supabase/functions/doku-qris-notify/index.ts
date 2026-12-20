import "@supabase/functions-js/edge-runtime.d.ts";
import {
  mapSnapTransactionStatus,
  signSymmetricHmacSha512,
  timingSafeEqual,
} from "../_shared/dokuSnap.ts";
import { updatePaymentTransaction } from "../_shared/paymentDb.ts";

// Webhook receiver for DOKU SNAP QRIS HTTP Notifications.
// Configure this URL in DOKU Sandbox Back Office:
// https://<project-ref>.supabase.co/functions/v1/doku-qris-notify
//
// Set verify_jwt = false in supabase/config.toml so DOKU can call it directly.

const NOTIFY_PATH = "/functions/v1/doku-qris-notify";

function snapJsonResponse(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

Deno.serve(async (req) => {
  if (req.method === "GET" || req.method === "HEAD") {
    return snapJsonResponse({ responseCode: "2005200", responseMessage: "OK" }, 200);
  }
  if (req.method !== "POST") {
    return snapJsonResponse({ responseCode: "4055200", responseMessage: "Method Not Allowed" }, 405);
  }

  const rawBody = await req.text();
  let payload: Record<string, unknown>;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return snapJsonResponse({ responseCode: "4005200", responseMessage: "Invalid JSON" }, 400);
  }

  const clientSecret = Deno.env.get("DOKU_CLIENT_SECRET") || "";
  const timestamp = req.headers.get("X-TIMESTAMP") || "";
  const incomingSignature = req.headers.get("X-SIGNATURE") || "";
  const authHeader = req.headers.get("Authorization") || "";
  const accessToken = authHeader.replace(/^Bearer\s+/i, "").trim();

  // Optional strict signature check when client secret & signature header are present.
  // For initial sandbox debugging, you can set DOKU_SKIP_NOTIFY_SIGNATURE=true.
  const skipVerify = (Deno.env.get("DOKU_SKIP_NOTIFY_SIGNATURE") || "").toLowerCase() === "true";

  if (!skipVerify && clientSecret && incomingSignature) {
    try {
      const minifiedBody = JSON.stringify(payload);
      const notifyPath = Deno.env.get("DOKU_NOTIFY_PATH") || NOTIFY_PATH;
      const expected = await signSymmetricHmacSha512(
        "POST",
        notifyPath,
        accessToken,
        minifiedBody,
        timestamp,
        clientSecret
      );
      if (!timingSafeEqual(expected, incomingSignature)) {
        console.warn("[doku-qris-notify] Signature mismatch", {
          timestamp,
          notifyPath,
          partnerReferenceNo: payload.originalPartnerReferenceNo,
        });
        return snapJsonResponse(
          { responseCode: "4015200", responseMessage: "Unauthorized. Invalid Signature" },
          401
        );
      }
    } catch (err) {
      console.error("[doku-qris-notify] Signature verification error:", err);
      return snapJsonResponse(
        { responseCode: "4015200", responseMessage: "Unauthorized. Signature Error" },
        401
      );
    }
  }

  const statusCode = String(payload.latestTransactionStatus || "");
  const mappedStatus = mapSnapTransactionStatus(statusCode);
  const partnerReferenceNo = String(payload.originalPartnerReferenceNo || "");
  const referenceNo = String(payload.originalReferenceNo || "");

  console.log("[doku-qris-notify] received", {
    partnerReferenceNo,
    referenceNo,
    latestTransactionStatus: statusCode,
    mappedStatus,
    amount: payload.amount,
    transactionStatusDesc: payload.transactionStatusDesc,
  });

  if (partnerReferenceNo && mappedStatus !== "UNKNOWN") {
    await updatePaymentTransaction(partnerReferenceNo, {
      status: mappedStatus,
      channel: "QRIS",
      provider_reference_no: referenceNo || undefined,
      paid_at: mappedStatus === "PAID" ? new Date().toISOString() : undefined,
      raw_status: payload,
    });
  }

  return snapJsonResponse({
    responseCode: "2005200",
    responseMessage: "Successful",
  });
});
