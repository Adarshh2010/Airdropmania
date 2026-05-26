create extension if not exists "pgcrypto";

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'admin'
  );
$$;

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  full_name text,
  phone text,
  role text not null default 'user',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles
  add column if not exists email text,
  add column if not exists full_name text,
  add column if not exists phone text,
  add column if not exists role text not null default 'user',
  add column if not exists created_at timestamptz not null default now(),
  add column if not exists updated_at timestamptz not null default now(),
  add column if not exists kyc_status text not null default 'none',
  add column if not exists kyc_document_url text,
  add column if not exists kyc_submitted_at timestamptz,
  add column if not exists kyc_reviewed_at timestamptz,
  add column if not exists kyc_rejection_reason text;

alter table public.profiles
  drop constraint if exists profiles_role_check,
  add constraint profiles_role_check check (role in ('user', 'admin'));

alter table public.profiles
  drop constraint if exists profiles_kyc_status_check,
  add constraint profiles_kyc_status_check check (kyc_status in ('none', 'pending', 'approved', 'rejected'));

create table if not exists public.platform_settings (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.payment_methods (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  type text,
  bank_name text,
  account_number text,
  ifsc text,
  ifsc_code text,
  upi_id text,
  account_holder text,
  is_primary boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.payment_methods
  add column if not exists user_id uuid references public.profiles (id) on delete cascade,
  add column if not exists type text,
  add column if not exists bank_name text,
  add column if not exists account_number text,
  add column if not exists ifsc text,
  add column if not exists ifsc_code text,
  add column if not exists upi_id text,
  add column if not exists account_holder text,
  add column if not exists is_primary boolean not null default false,
  add column if not exists created_at timestamptz not null default now(),
  add column if not exists updated_at timestamptz not null default now();

update public.payment_methods
set type = case when upi_id is not null and btrim(upi_id) <> '' then 'upi' else 'bank' end
where type is null;

update public.payment_methods
set ifsc = coalesce(ifsc, ifsc_code)
where ifsc is null and ifsc_code is not null;

alter table public.payment_methods
  drop constraint if exists payment_methods_type_check,
  add constraint payment_methods_type_check check (type is null or type in ('bank', 'upi'));

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  network text,
  wallet_network text,
  usdt_amount numeric(18, 4) not null,
  inr_amount numeric(18, 2) not null,
  rate numeric(18, 4) not null,
  payment_mode text not null,
  transaction_hash text,
  screenshot_url text,
  notes text,
  status text not null default 'awaiting_verification',
  admin_notes text,
  processed_by text,
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.orders
  add column if not exists user_id uuid references public.profiles (id) on delete cascade,
  add column if not exists network text,
  add column if not exists wallet_network text,
  add column if not exists usdt_amount numeric(18, 4),
  add column if not exists inr_amount numeric(18, 2),
  add column if not exists rate numeric(18, 4),
  add column if not exists payment_mode text,
  add column if not exists transaction_hash text,
  add column if not exists screenshot_url text,
  add column if not exists notes text,
  add column if not exists status text not null default 'awaiting_verification',
  add column if not exists admin_notes text,
  add column if not exists processed_by text,
  add column if not exists expires_at timestamptz,
  add column if not exists created_at timestamptz not null default now(),
  add column if not exists updated_at timestamptz not null default now();

update public.orders
set network = coalesce(network, wallet_network)
where network is null and wallet_network is not null;

alter table public.orders
  drop constraint if exists orders_status_check,
  add constraint orders_status_check check (
    status in (
      'draft',
      'awaiting_verification',
      'usdt_received',
      'inr_sent',
      'completed',
      'refund_support',
      'rejected',
      'expired'
    )
  );

create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  order_id uuid unique references public.orders (id) on delete cascade,
  user_id uuid references public.profiles (id) on delete cascade,
  amount numeric(18, 2),
  usdt_amount numeric(18, 4),
  inr_amount numeric(18, 2),
  rate numeric(18, 4),
  payment_mode text,
  wallet_network text,
  transaction_hash text,
  notes text,
  status text not null default 'awaiting_verification',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.transactions
  add column if not exists order_id uuid references public.orders (id) on delete cascade,
  add column if not exists user_id uuid references public.profiles (id) on delete cascade,
  add column if not exists amount numeric(18, 2),
  add column if not exists usdt_amount numeric(18, 4),
  add column if not exists inr_amount numeric(18, 2),
  add column if not exists rate numeric(18, 4),
  add column if not exists payment_mode text,
  add column if not exists wallet_network text,
  add column if not exists transaction_hash text,
  add column if not exists notes text,
  add column if not exists status text not null default 'awaiting_verification',
  add column if not exists created_at timestamptz not null default now(),
  add column if not exists updated_at timestamptz not null default now();

alter table public.transactions
  drop constraint if exists transactions_status_check,
  add constraint transactions_status_check check (
    status in (
      'draft',
      'awaiting_verification',
      'usdt_received',
      'inr_sent',
      'completed',
      'refund_support',
      'rejected',
      'expired'
    )
  );

create index if not exists profiles_email_idx on public.profiles (email);
create index if not exists profiles_role_idx on public.profiles (role);
create index if not exists payment_methods_user_id_idx on public.payment_methods (user_id);
create index if not exists orders_user_id_idx on public.orders (user_id);
create index if not exists orders_status_idx on public.orders (status);
create index if not exists orders_created_at_idx on public.orders (created_at desc);
create index if not exists transactions_user_id_idx on public.transactions (user_id);
create index if not exists transactions_order_id_idx on public.transactions (order_id);
create index if not exists transactions_status_idx on public.transactions (status);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, phone)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    coalesce(new.raw_user_meta_data->>'phone', '')
  )
  on conflict (id) do update set
    email = excluded.email,
    full_name = coalesce(nullif(excluded.full_name, ''), public.profiles.full_name),
    phone = coalesce(nullif(excluded.phone, ''), public.profiles.phone),
    updated_at = now();

  return new;
end;
$$;

create or replace function public.sync_transaction_from_order()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.transactions (
    order_id,
    user_id,
    amount,
    usdt_amount,
    inr_amount,
    rate,
    payment_mode,
    wallet_network,
    transaction_hash,
    notes,
    status,
    created_at,
    updated_at
  )
  values (
    new.id,
    new.user_id,
    new.inr_amount,
    new.usdt_amount,
    new.inr_amount,
    new.rate,
    new.payment_mode,
    coalesce(new.network, new.wallet_network),
    new.transaction_hash,
    new.notes,
    new.status,
    new.created_at,
    new.updated_at
  )
  on conflict (order_id) do update set
    user_id = excluded.user_id,
    amount = excluded.amount,
    usdt_amount = excluded.usdt_amount,
    inr_amount = excluded.inr_amount,
    rate = excluded.rate,
    payment_mode = excluded.payment_mode,
    wallet_network = excluded.wallet_network,
    transaction_hash = excluded.transaction_hash,
    notes = excluded.notes,
    status = excluded.status,
    updated_at = excluded.updated_at;

  return new;
end;
$$;

create or replace function public.expire_stale_orders()
returns void
language sql
security definer
set search_path = public
as $$
  update public.orders
  set status = 'expired', updated_at = now()
  where status in ('draft', 'awaiting_verification')
    and expires_at is not null
    and expires_at < now();
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

drop trigger if exists profiles_updated_at on public.profiles;
create trigger profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists payment_methods_updated_at on public.payment_methods;
create trigger payment_methods_updated_at
  before update on public.payment_methods
  for each row execute function public.set_updated_at();

drop trigger if exists orders_updated_at on public.orders;
create trigger orders_updated_at
  before update on public.orders
  for each row execute function public.set_updated_at();

drop trigger if exists orders_sync_transaction on public.orders;
create trigger orders_sync_transaction
  after insert or update on public.orders
  for each row execute function public.sync_transaction_from_order();

drop trigger if exists transactions_updated_at on public.transactions;
create trigger transactions_updated_at
  before update on public.transactions
  for each row execute function public.set_updated_at();

insert into public.platform_settings (key, value)
values (
  'exchange_rate',
  '{"mode":"default","custom_rate":84.25,"base_usd_inr":83.25,"spread":1,"usdt_inr":84.25}'::jsonb
)
on conflict (key) do update set
  value = public.platform_settings.value || excluded.value,
  updated_at = now();

insert into public.platform_settings (key, value)
values (
  'wallets',
  '{"trc20":"TNh3BcwDfRPSvR9QSrApXqkVHWcEgqimCF","bep20":"0xb02d8dab9a25e116a87b0b3c579d30be93c61d42","erc20":"0xb02d8dab9a25e116a87b0b3c579d30be93c61d42"}'::jsonb
)
on conflict (key) do update set
  value = public.platform_settings.value || excluded.value,
  updated_at = now();

alter table public.profiles enable row level security;
alter table public.platform_settings enable row level security;
alter table public.payment_methods enable row level security;
alter table public.orders enable row level security;
alter table public.transactions enable row level security;

drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
  on public.profiles for select
  to authenticated
  using (auth.uid() = id);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
  on public.profiles for insert
  to authenticated
  with check (auth.uid() = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

drop policy if exists "profiles_select_admin" on public.profiles;
create policy "profiles_select_admin"
  on public.profiles for select
  to authenticated
  using (public.is_admin());

drop policy if exists "profiles_update_admin" on public.profiles;
create policy "profiles_update_admin"
  on public.profiles for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "platform_settings_select_authenticated" on public.platform_settings;
create policy "platform_settings_select_authenticated"
  on public.platform_settings for select
  to authenticated
  using (true);

drop policy if exists "platform_settings_update_admin" on public.platform_settings;
create policy "platform_settings_update_admin"
  on public.platform_settings for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "platform_settings_insert_admin" on public.platform_settings;
create policy "platform_settings_insert_admin"
  on public.platform_settings for insert
  to authenticated
  with check (public.is_admin());

drop policy if exists "payment_methods_select_own" on public.payment_methods;
create policy "payment_methods_select_own"
  on public.payment_methods for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "payment_methods_insert_own" on public.payment_methods;
create policy "payment_methods_insert_own"
  on public.payment_methods for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "payment_methods_update_own" on public.payment_methods;
create policy "payment_methods_update_own"
  on public.payment_methods for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "payment_methods_delete_own" on public.payment_methods;
create policy "payment_methods_delete_own"
  on public.payment_methods for delete
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "payment_methods_select_admin" on public.payment_methods;
create policy "payment_methods_select_admin"
  on public.payment_methods for select
  to authenticated
  using (public.is_admin());

drop policy if exists "orders_select_own" on public.orders;
create policy "orders_select_own"
  on public.orders for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "orders_insert_own" on public.orders;
create policy "orders_insert_own"
  on public.orders for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "orders_select_admin" on public.orders;
create policy "orders_select_admin"
  on public.orders for select
  to authenticated
  using (public.is_admin());

drop policy if exists "orders_update_admin" on public.orders;
create policy "orders_update_admin"
  on public.orders for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "transactions_select_own" on public.transactions;
create policy "transactions_select_own"
  on public.transactions for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "transactions_select_admin" on public.transactions;
create policy "transactions_select_admin"
  on public.transactions for select
  to authenticated
  using (public.is_admin());

drop policy if exists "transactions_update_admin" on public.transactions;
create policy "transactions_update_admin"
  on public.transactions for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'order-proofs',
  'order-proofs',
  true,
  10485760,
  array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
on conflict (id) do update set
  public = true,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'kyc-documents',
  'kyc-documents',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
on conflict (id) do update set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "order_proofs_upload_own" on storage.objects;
create policy "order_proofs_upload_own"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'order-proofs'
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists "order_proofs_read_public" on storage.objects;
create policy "order_proofs_read_public"
on storage.objects for select
to public
using (bucket_id = 'order-proofs');

drop policy if exists "kyc_upload_own" on storage.objects;
create policy "kyc_upload_own"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'kyc-documents'
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists "kyc_read_own" on storage.objects;
create policy "kyc_read_own"
on storage.objects for select
to authenticated
using (
  bucket_id = 'kyc-documents'
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists "kyc_admin_read" on storage.objects;
create policy "kyc_admin_read"
on storage.objects for select
to authenticated
using (
  bucket_id = 'kyc-documents'
  and public.is_admin()
);
