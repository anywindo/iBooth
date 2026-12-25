-- Harga cetak ulang terpusat per tenant (NULL = ikut nominal dari kiosk)
ALTER TABLE public.tenants
  ADD COLUMN IF NOT EXISTS reprint_price_idr integer
  CHECK (reprint_price_idr IS NULL OR reprint_price_idr >= 1000);
