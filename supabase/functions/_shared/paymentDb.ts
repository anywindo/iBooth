// Minimal PostgREST helper for persisting payment transactions from Edge Functions.
// Uses SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY (auto-injected by Supabase Edge Runtime).
// Failures are logged and swallowed so payment creation never breaks if the table isn't migrated yet.

function getRestConfig() {
  const url = (Deno.env.get("SUPABASE_URL") || "").replace(/\/+$/, "");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  if (!url || !serviceKey) return null;
  return { url, serviceKey };
}

export async function recordPaymentTransaction(row: {
  reference_no: string;
  provider_reference_no?: string | null;
  provider: "doku_qris" | "doku_checkout";
  env: "sandbox" | "production";
  amount_idr: number;
  status?: string;
  channel?: string | null;
  qr_content?: string | null;
  payment_url?: string | null;
  item_name?: string | null;
  merchant_name?: string | null;
  expires_at?: string | null;
  raw_create?: unknown;
}): Promise<void> {
  const cfg = getRestConfig();
  if (!cfg) return;

  try {
    const res = await fetch(`${cfg.url}/rest/v1/payment_transactions?on_conflict=reference_no`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "apikey": cfg.serviceKey,
        "Authorization": `Bearer ${cfg.serviceKey}`,
        "Prefer": "resolution=merge-duplicates,return=minimal",
      },
      body: JSON.stringify(row),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      console.warn("[paymentDb] insert failed:", res.status, text);
    }
  } catch (err) {
    console.warn("[paymentDb] insert error:", err);
  }
}

export async function updatePaymentTransaction(
  referenceNo: string,
  patch: {
    status?: string;
    channel?: string | null;
    provider_reference_no?: string | null;
    paid_at?: string | null;
    raw_status?: unknown;
  }
): Promise<void> {
  const cfg = getRestConfig();
  if (!cfg || !referenceNo) return;

  try {
    const cleanPatch: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(patch)) {
      if (v !== undefined) cleanPatch[k] = v;
    }
    const res = await fetch(
      `${cfg.url}/rest/v1/payment_transactions?reference_no=eq.${encodeURIComponent(referenceNo)}`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "apikey": cfg.serviceKey,
          "Authorization": `Bearer ${cfg.serviceKey}`,
          "Prefer": "return=minimal",
        },
        body: JSON.stringify(cleanPatch),
      }
    );
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      console.warn("[paymentDb] update failed:", res.status, text);
    }
  } catch (err) {
    console.warn("[paymentDb] update error:", err);
  }
}
