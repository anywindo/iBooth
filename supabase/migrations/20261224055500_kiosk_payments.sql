-- Kiosk QRIS payments table for Midtrans Core API transactions
CREATE TABLE IF NOT EXISTS public.kiosk_payments (
  order_id TEXT PRIMARY KEY,
  transaction_id TEXT,
  merchant_name TEXT,
  gross_amount INTEGER NOT NULL,
  currency TEXT NOT NULL DEFAULT 'IDR',
  acquirer TEXT NOT NULL DEFAULT 'gopay',
  status TEXT NOT NULL DEFAULT 'pending',
  fraud_status TEXT,
  issuer TEXT,
  qr_string TEXT,
  qr_url TEXT,
  qr_url_v2 TEXT,
  is_sandbox BOOLEAN NOT NULL DEFAULT true,
  raw_charge_response JSONB,
  raw_last_notification JSONB,
  settlement_time TIMESTAMPTZ,
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS kiosk_payments_created_at_idx
  ON public.kiosk_payments (created_at DESC);

CREATE INDEX IF NOT EXISTS kiosk_payments_status_idx
  ON public.kiosk_payments (status);

ALTER TABLE public.kiosk_payments ENABLE ROW LEVEL SECURITY;
-- No anon/authenticated RLS policies: only service_role (Edge Functions) can read/write.
