import "@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const MAX_FILE_SIZE_BYTES = 30 * 1024 * 1024; // 30 MB
const PRESIGN_EXPIRES_SECONDS = 600; // 10 minutes
const PRESIGN_RATE_LIMIT = 30; // requests per IP per minute (per isolate)

const CANONICAL_CONTENT_TYPES: Record<string, string> = {
  "strip.png": "image/png",
  "strip.jpg": "image/jpeg",
  "live.mp4": "video/mp4",
  "live.webm": "video/webm",
  "live-reel.mp4": "video/mp4",
  "live-reel.webm": "video/webm",
  "loop.gif": "image/gif",
  "manifest.json": "application/json",
};

function getCanonicalContentType(name: string): string | null {
  if (CANONICAL_CONTENT_TYPES[name]) return CANONICAL_CONTENT_TYPES[name];
  if (/^photo_([1-9]|1[0-6])\.jpg$/.test(name)) return "image/jpeg";
  if (/^photo_([1-9]|1[0-6])\.png$/.test(name)) return "image/png";
  return null;
}

const presignRateBuckets = new Map<string, number[]>();

function checkPresignRateLimit(req: Request): boolean {
  const ip =
    req.headers.get("cf-connecting-ip") ||
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "unknown";
  const now = Date.now();
  const cutoff = now - 60_000;
  const active = (presignRateBuckets.get(ip) ?? []).filter((ts) => ts > cutoff);
  if (active.length >= PRESIGN_RATE_LIMIT) {
    presignRateBuckets.set(ip, active);
    return false;
  }
  active.push(now);
  presignRateBuckets.set(ip, active);
  return true;
}

const encoder = new TextEncoder();

function toHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function sha256Hex(data: string): Promise<string> {
  const hash = await crypto.subtle.digest("SHA-256", encoder.encode(data));
  return toHex(hash);
}

async function hmacSha256(key: ArrayBuffer | Uint8Array, data: string): Promise<ArrayBuffer> {
  const rawKey = key instanceof Uint8Array ? key : new Uint8Array(key);
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    rawKey,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  return crypto.subtle.sign("HMAC", cryptoKey, encoder.encode(data));
}

async function getSigningKey(
  secretAccessKey: string,
  dateStamp: string,
  region: string,
  service: string
): Promise<ArrayBuffer> {
  const kDate = await hmacSha256(encoder.encode("AWS4" + secretAccessKey), dateStamp);
  const kRegion = await hmacSha256(kDate, region);
  const kService = await hmacSha256(kRegion, service);
  return hmacSha256(kService, "aws4_request");
}

function encodeRfc3986(str: string): string {
  return encodeURIComponent(str).replace(
    /[!'()*]/g,
    (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`
  );
}

async function createPresignedPutUrl({
  accountId,
  bucket,
  accessKeyId,
  secretAccessKey,
  objectKey,
  contentType,
  contentLength,
  expiresSeconds = PRESIGN_EXPIRES_SECONDS,
}: {
  accountId: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
  objectKey: string;
  contentType: string;
  contentLength?: number;
  expiresSeconds?: number;
}): Promise<string> {
  const region = "auto";
  const service = "s3";
  const host = `${accountId}.r2.cloudflarestorage.com`;

  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  const dateStamp = amzDate.slice(0, 8);
  const credentialScope = `${dateStamp}/${region}/${service}/aws4_request`;

  const encodedKey = objectKey.split("/").map(encodeRfc3986).join("/");
  const canonicalUri = `/${encodeRfc3986(bucket)}/${encodedKey}`;

  // Headers are signed in lexicographic order: content-length, content-type, host.
  // content-length is only signed for media files (exact blob size known up front);
  // manifest.json declares a placeholder size client-side, so it stays unsigned.
  const signedHeaderNames: string[] = [];
  const canonicalHeaderLines: string[] = [];
  if (typeof contentLength === "number") {
    signedHeaderNames.push("content-length");
    canonicalHeaderLines.push(`content-length:${contentLength}`);
  }
  signedHeaderNames.push("content-type");
  canonicalHeaderLines.push(`content-type:${contentType.trim().toLowerCase()}`);
  signedHeaderNames.push("host");
  canonicalHeaderLines.push(`host:${host}`);

  const signedHeadersValue = signedHeaderNames.join("%3B");

  const queryParams: [string, string][] = [
    ["X-Amz-Algorithm", "AWS4-HMAC-SHA256"],
    ["X-Amz-Credential", `${accessKeyId}/${credentialScope}`],
    ["X-Amz-Date", amzDate],
    ["X-Amz-Expires", String(expiresSeconds)],
    ["X-Amz-SignedHeaders", signedHeadersValue],
  ];

  const canonicalQueryString = queryParams
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([k, v]) => `${encodeRfc3986(k)}=${v}`)
    .join("&");

  const canonicalHeaders = `${canonicalHeaderLines.join("\n")}\n`;
  const signedHeaders = signedHeaderNames.join(";");

  const canonicalRequest = [
    "PUT",
    canonicalUri,
    canonicalQueryString,
    canonicalHeaders,
    signedHeaders,
    "UNSIGNED-PAYLOAD",
  ].join("\n");

  const canonicalRequestHash = await sha256Hex(canonicalRequest);
  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    credentialScope,
    canonicalRequestHash,
  ].join("\n");

  const signingKey = await getSigningKey(secretAccessKey, dateStamp, region, service);
  const signature = toHex(await hmacSha256(signingKey, stringToSign));

  return `https://${host}${canonicalUri}?${canonicalQueryString}&X-Amz-Signature=${signature}`;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const accountId = Deno.env.get("R2_ACCOUNT_ID");
    const bucket = Deno.env.get("R2_BUCKET_NAME") || "ibooth";
    const accessKeyId = Deno.env.get("R2_ACCESS_KEY_ID");
    const secretAccessKey = Deno.env.get("R2_SECRET_ACCESS_KEY");
    const publicBaseUrl = (Deno.env.get("R2_PUBLIC_URL") || "").replace(/\/+$/, "");

    if (!accountId || !accessKeyId || !secretAccessKey || !publicBaseUrl) {
      return new Response(
        JSON.stringify({ error: "R2 environment secrets are not configured on Edge Function" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (!checkPresignRateLimit(req)) {
      return new Response(
        JSON.stringify({ error: "Too many presign requests, slow down" }),
        { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const body = await req.json();
    const files = Array.isArray(body?.files) ? body.files : [];

    // sessionId is minted server-side and never trusted from the client, so a
    // caller who knows a victim's share link cannot obtain PUT URLs for it.
    const sessionId = crypto.randomUUID();

    if (files.length === 0 || files.length > 24) {
      return new Response(JSON.stringify({ error: "Invalid files payload" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const uploads = [];
    for (const file of files) {
      const name = String(file?.name || "");
      const size = Number(file?.size || 0);
      const canonicalContentType = getCanonicalContentType(name);
      if (!canonicalContentType) {
        return new Response(JSON.stringify({ error: `Disallowed file name: ${name}` }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const isManifest = name === "manifest.json";
      if (isManifest) {
        if (size < 0 || size > MAX_FILE_SIZE_BYTES) {
          return new Response(JSON.stringify({ error: `File too large: ${name}` }), {
            status: 400,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
        }
      } else if (!Number.isInteger(size) || size < 1 || size > MAX_FILE_SIZE_BYTES) {
        return new Response(JSON.stringify({ error: `Invalid file size: ${name}` }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const key = `sessions/${sessionId}/${name}`;
      const putUrl = await createPresignedPutUrl({
        accountId,
        bucket,
        accessKeyId,
        secretAccessKey,
        objectKey: key,
        contentType: canonicalContentType,
        contentLength: isManifest ? undefined : size,
      });

      uploads.push({
        name,
        key,
        putUrl,
        publicUrl: `${publicBaseUrl}/${key}`,
      });
    }

    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    return new Response(
      JSON.stringify({
        sessionId,
        uploads,
        expiresAt,
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : "Presign failed" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
