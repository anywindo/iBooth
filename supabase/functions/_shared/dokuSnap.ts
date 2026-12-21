// Shared helper for DOKU SNAP (BI-SNAP) Direct API — QRIS MPM
// Uses Web Crypto API only (zero external deps, Deno/Supabase Edge compatible).

const encoder = new TextEncoder();

export interface DokuSnapConfig {
  env: "sandbox" | "production";
  baseUrl: string;
  clientId: string;
  clientSecret: string;
  privateKeyPem: string;
  merchantId: string;
  terminalId: string;
  postalCode: string;
  feeType: string;
}

export function loadDokuSnapConfig(): DokuSnapConfig {
  const envRaw = (Deno.env.get("DOKU_ENV") || "sandbox").toLowerCase();
  const env: "sandbox" | "production" = envRaw === "production" ? "production" : "sandbox";
  const baseUrl = Deno.env.get("DOKU_BASE_URL") || (
    env === "production"
      ? "https://api.doku.com"
      : "https://api-sandbox.doku.com"
  );

  const clientId = Deno.env.get("DOKU_CLIENT_ID") || "";
  const clientSecret = Deno.env.get("DOKU_CLIENT_SECRET") || "";
  const privateKeyPem = Deno.env.get("DOKU_PRIVATE_KEY") || "";
  const merchantId = Deno.env.get("DOKU_MERCHANT_ID") || "";
  const terminalId = Deno.env.get("DOKU_TERMINAL_ID") || "A01";
  const postalCode = Deno.env.get("DOKU_POSTAL_CODE") || "12190";
  const feeType = Deno.env.get("DOKU_FEE_TYPE") || "1";

  const missing: string[] = [];
  if (!clientId) missing.push("DOKU_CLIENT_ID");
  if (!clientSecret) missing.push("DOKU_CLIENT_SECRET");
  if (!privateKeyPem) missing.push("DOKU_PRIVATE_KEY");
  if (!merchantId) missing.push("DOKU_MERCHANT_ID");

  if (missing.length > 0) {
    throw new Error(`Missing required DOKU SNAP env vars: ${missing.join(", ")}`);
  }

  return {
    env,
    baseUrl: baseUrl.replace(/\/+$/, ""),
    clientId,
    clientSecret,
    privateKeyPem,
    merchantId,
    terminalId,
    postalCode,
    feeType,
  };
}

/**
 * Formats a Date into BI-SNAP ISO 8601 timestamp with WIB (+07:00) offset.
 * Example: 2026-12-20T19:35:00+07:00
 */
export function formatSnapTimestamp(date = new Date()): string {
  const wibOffsetMs = 7 * 60 * 60 * 1000;
  const wibDate = new Date(date.getTime() + wibOffsetMs);
  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    `${wibDate.getUTCFullYear()}-${pad(wibDate.getUTCMonth() + 1)}-${pad(wibDate.getUTCDate())}` +
    `T${pad(wibDate.getUTCHours())}:${pad(wibDate.getUTCMinutes())}:${pad(wibDate.getUTCSeconds())}+07:00`
  );
}

/**
 * Normalizes a PEM private key from env vars (handles literal "\\n" escapes).
 */
function pemToArrayBuffer(pem: string): ArrayBuffer {
  const normalized = pem.replace(/\\n/g, "\n").trim();
  const base64 = normalized
    .replace(/-----BEGIN [A-Z0-9 ]+-----/g, "")
    .replace(/-----END [A-Z0-9 ]+-----/g, "")
    .replace(/\s+/g, "");
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function arrayBufferToLowerHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function sha256LowerHex(input: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(input));
  return arrayBufferToLowerHex(digest);
}

/**
 * Asymmetric signature for SNAP Get Token B2B:
 * stringToSign = X-CLIENT-KEY + "|" + X-TIMESTAMP
 * Algorithm: SHA256withRSA (RSASSA-PKCS1-v1_5), Base64 encoded.
 * Note: Private key MUST be in PKCS#8 format ("-----BEGIN PRIVATE KEY-----").
 */
export async function signAsymmetricRsaSha256(
  stringToSign: string,
  privateKeyPem: string
): Promise<string> {
  const keyData = pemToArrayBuffer(privateKeyPem);
  const cryptoKey = await crypto.subtle.importKey(
    "pkcs8",
    keyData,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const signature = await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    cryptoKey,
    encoder.encode(stringToSign)
  );
  return arrayBufferToBase64(signature);
}

/**
 * Symmetric signature for SNAP transactional endpoints:
 * stringToSign = HTTPMethod + ":" + EndpointUrl + ":" + AccessToken + ":" +
 *                Lowercase(HexEncode(SHA-256(minify(RequestBody)))) + ":" + TimeStamp
 * Algorithm: HMAC-SHA512 using clientSecret, Base64 encoded.
 */
export async function signSymmetricHmacSha512(
  httpMethod: string,
  endpointPath: string,
  accessToken: string,
  minifiedBody: string,
  timestamp: string,
  clientSecret: string
): Promise<string> {
  const bodyHash = await sha256LowerHex(minifiedBody);
  const stringToSign = `${httpMethod.toUpperCase()}:${endpointPath}:${accessToken}:${bodyHash}:${timestamp}`;
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(clientSecret),
    { name: "HMAC", hash: "SHA-512" },
    false,
    ["sign"]
  );
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    encoder.encode(stringToSign)
  );
  return arrayBufferToBase64(signature);
}

export function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let mismatch = 0;
  for (let i = 0; i < a.length; i++) {
    mismatch |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return mismatch === 0;
}

export function generateExternalId(): string {
  // Numeric string unique per day (recommended for BI-SNAP X-EXTERNAL-ID)
  const rand = crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000;
  return `${Date.now()}${String(rand).padStart(6, "0")}`;
}

export function generatePartnerReferenceNo(prefix = "IBOOTH"): string {
  const stamp = Date.now().toString(36).toUpperCase();
  const rand = crypto.getRandomValues(new Uint32Array(1))[0].toString(36).toUpperCase();
  return `${prefix}-${stamp}-${rand}`.slice(0, 64);
}

export function formatIdrAmountValue(amount: number): string {
  const safe = Math.max(0, Math.round(Number(amount) || 0));
  return `${safe}.00`;
}

// Simple in-memory B2B token cache per edge worker isolate
let cachedToken: {
  key: string;
  accessToken: string;
  expiresAtMs: number;
} | null = null;

export async function getB2bAccessToken(config: DokuSnapConfig): Promise<string> {
  const cacheKey = `${config.baseUrl}|${config.clientId}`;
  const now = Date.now();
  if (cachedToken && cachedToken.key === cacheKey && cachedToken.expiresAtMs > now + 60_000) {
    return cachedToken.accessToken;
  }

  const timestamp = formatSnapTimestamp();
  const stringToSign = `${config.clientId}|${timestamp}`;
  const signature = await signAsymmetricRsaSha256(stringToSign, config.privateKeyPem);

  const path = "/authorization/v1/access-token/b2b";
  const res = await fetch(`${config.baseUrl}${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-TIMESTAMP": timestamp,
      "X-CLIENT-KEY": config.clientId,
      "X-SIGNATURE": signature,
    },
    body: JSON.stringify({ grantType: "client_credentials" }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.accessToken) {
    const msg = data?.responseMessage || `HTTP ${res.status}`;
    throw new Error(`DOKU SNAP Get Token failed: ${msg} (${data?.responseCode || "unknown"})`);
  }

  const expiresInSec = Number(data.expiresIn) || 900;
  cachedToken = {
    key: cacheKey,
    accessToken: String(data.accessToken),
    expiresAtMs: now + expiresInSec * 1000,
  };

  return cachedToken.accessToken;
}

export async function callDokuSnapPost<T = Record<string, unknown>>(
  config: DokuSnapConfig,
  endpointPath: string,
  payload: Record<string, unknown>,
  options?: { authorizationCustomer?: string }
): Promise<{ ok: boolean; status: number; data: T }> {
  const accessToken = await getB2bAccessToken(config);
  const timestamp = formatSnapTimestamp();
  const externalId = generateExternalId();
  const minifiedBody = JSON.stringify(payload);
  const signature = await signSymmetricHmacSha512(
    "POST",
    endpointPath,
    accessToken,
    minifiedBody,
    timestamp,
    config.clientSecret
  );

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "Authorization": `Bearer ${accessToken}`,
    "X-PARTNER-ID": config.clientId,
    "X-EXTERNAL-ID": externalId,
    "X-TIMESTAMP": timestamp,
    "X-SIGNATURE": signature,
    "CHANNEL-ID": "H2H",
  };

  if (options?.authorizationCustomer) {
    headers["Authorization-Customer"] = options.authorizationCustomer.startsWith("Bearer ")
      ? options.authorizationCustomer
      : `Bearer ${options.authorizationCustomer}`;
  }

  const res = await fetch(`${config.baseUrl}${endpointPath}`, {
    method: "POST",
    headers,
    body: minifiedBody,
  });

  const data = (await res.json().catch(() => ({}))) as T;
  return { ok: res.ok, status: res.status, data };
}

export type MappedQrisStatus = "PAID" | "PENDING" | "REFUNDED" | "CANCELED" | "FAILED" | "UNKNOWN";

export function mapSnapTransactionStatus(code?: string): MappedQrisStatus {
  switch (String(code || "").trim()) {
    case "00":
      return "PAID";
    case "03":
      return "PENDING";
    case "04":
      return "REFUNDED";
    case "05":
      return "CANCELED";
    case "06":
      return "FAILED";
    default:
      return "UNKNOWN";
  }
}
