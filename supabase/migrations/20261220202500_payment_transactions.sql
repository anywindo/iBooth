-- Track kiosk payment transactions across DOKU SNAP QRIS and DOKU Checkout.
-- Edge Functions write/update using the service role key; authenticated users
-- can read transactions (e.g. for booth/admin reporting).

create table if not exists public.payment_transactions (
  id uuid primary key default gen_random_uuid(),
  reference_no text unique not null,          -- partnerReferenceNo (SNAP) or invoice_number (Checkout)
  provider_reference_no text,                 -- DOKU referenceNo / token_id
  provider text not null default 'doku_qris', -- 'doku_qris' | 'doku_checkout'
  env text not null default 'sandbox',        -- 'sandbox' | 'production'
  amount_idr integer not null check (amount_idr > 0),
  currency text not null default 'IDR',
  status text not null default 'PENDING',     -- 'PENDING' | 'PAID' | 'FAILED' | 'CANCELED' | 'EXPIRED' | 'REFUNDED'
  channel text,                               -- e.g. 'QRIS', 'VIRTUAL_ACCOUNT_BCA'
  qr_content text,
  payment_url text,
  item_name text,
  merchant_name text,
  expires_at timestamptz,
  paid_at timestamptz,
  raw_create jsonb,
  raw_status jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_payment_transactions_status
  on public.payment_transactions (status, created_at desc);

create index if not exists idx_payment_transactions_provider_ref
  on public.payment_transactions (provider_reference_no)
  where provider_reference_no is not null;

-- Auto-update updated_at
create or replace function public.set_payment_transactions_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_payment_transactions_updated_at on public.payment_transactions;
create trigger trg_payment_transactions_updated_at
  before update on public.payment_transactions
  for each row execute function public.set_payment_transactions_updated_at();

-- Enable RLS
alter table public.payment_transactions enable row level security;

-- Authenticated booth/dashboard users can read transactions.
-- Inserts/updates are performed by Edge Functions via service_role (bypasses RLS).
drop policy if exists "Authenticated users can read payment transactions" on public.payment_transactions;
create policy "Authenticated users can read payment transactions"
  on public.payment_transactions
  for select
  to authenticated
  using (true);

grant select on public.payment_transactions to authenticated;
grant all on public.payment_transactions to service_role;
