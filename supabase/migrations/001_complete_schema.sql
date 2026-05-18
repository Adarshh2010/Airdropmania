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

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  full_name text,
  phone text,
  role text not null default 'user' check (role in ('user', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.payment_methods (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  type text not null check (type in ('bank', 'upi')),
  bank_name text,
  account_number text,
  ifsc_code text,
  upi_id text,
  account_holder text not null,
  is_primary boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  usdt_amount numeric(18, 4) not null,
  inr_amount numeric(18, 2) not null,
  rate numeric(18, 4) not null,
  payment_mode text not null,
  wallet_network text not null,
  transaction_hash text,
  notes text,
  status text not null default 'awaiting_verification' check (
    status in (
      'draft',
      'awaiting_verification',
      'usdt_received',
      'inr_sent',
      'completed',
      'refund_support',
      'rejected'
    )
  ),
  admin_notes text,
  processed_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references public.orders (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  usdt_amount numeric(18, 4) not null,
  inr_amount numeric(18, 2) not null,
  rate numeric(18, 4) not null,
  payment_mode text not null,
  wallet_network text not null,
  transaction_hash text,
  notes text,
  status text not null check (
    status in (
      'draft',
      'awaiting_verification',
      'usdt_received',
      'inr_sent',
      'completed',
      'refund_support',
      'rejected'
    )
  ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists payment_methods_user_id_idx on public.payment_methods (user_id);
create index if not exists payment_methods_user_primary_idx on public.payment_methods (user_id, is_primary);
create index if not exists orders_user_id_idx on public.orders (user_id);
create index if not exists orders_created_at_idx on public.orders (created_at desc);
create index if not exists orders_status_idx on public.orders (status);
create index if not exists transactions_user_id_idx on public.transactions (user_id);
create index if not exists transactions_order_id_idx on public.transactions (order_id);
create index if not exists transactions_created_at_idx on public.transactions (created_at desc);
create index if not exists transactions_status_idx on public.transactions (status);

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
    new.usdt_amount,
    new.inr_amount,
    new.rate,
    new.payment_mode,
    new.wallet_network,
    new.transaction_hash,
    new.notes,
    new.status,
    new.created_at,
    new.updated_at
  )
  on conflict (order_id) do update set
    user_id = excluded.user_id,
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
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    coalesce(new.raw_user_meta_data->>'phone', '')
  )
  on conflict (id) do update set
    email = excluded.email,
    full_name = coalesce(nullif(excluded.full_name, ''), profiles.full_name),
    phone = coalesce(nullif(excluded.phone, ''), profiles.phone),
    updated_at = now();

  return new;
end;
$$;

drop trigger if exists orders_sync_transaction on public.orders;
create trigger orders_sync_transaction
  after insert or update on public.orders
  for each row execute function public.sync_transaction_from_order();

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

drop trigger if exists transactions_updated_at on public.transactions;
create trigger transactions_updated_at
  before update on public.transactions
  for each row execute function public.set_updated_at();

alter table public.profiles enable row level security;
alter table public.payment_methods enable row level security;
alter table public.orders enable row level security;
alter table public.transactions enable row level security;

drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
  on public.profiles for select
  using (auth.uid() = id);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
  on public.profiles for insert
  with check (auth.uid() = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles for update
  using (auth.uid() = id);

drop policy if exists "profiles_select_admin" on public.profiles;
create policy "profiles_select_admin"
  on public.profiles for select
  using (public.is_admin());

drop policy if exists "profiles_update_admin" on public.profiles;
create policy "profiles_update_admin"
  on public.profiles for update
  using (public.is_admin());

drop policy if exists "payment_methods_select_own" on public.payment_methods;
create policy "payment_methods_select_own"
  on public.payment_methods for select
  using (auth.uid() = user_id);

drop policy if exists "payment_methods_insert_own" on public.payment_methods;
create policy "payment_methods_insert_own"
  on public.payment_methods for insert
  with check (auth.uid() = user_id);

drop policy if exists "payment_methods_update_own" on public.payment_methods;
create policy "payment_methods_update_own"
  on public.payment_methods for update
  using (auth.uid() = user_id);

drop policy if exists "payment_methods_delete_own" on public.payment_methods;
create policy "payment_methods_delete_own"
  on public.payment_methods for delete
  using (auth.uid() = user_id);

drop policy if exists "payment_methods_select_admin" on public.payment_methods;
create policy "payment_methods_select_admin"
  on public.payment_methods for select
  using (public.is_admin());

drop policy if exists "payment_methods_update_admin" on public.payment_methods;
create policy "payment_methods_update_admin"
  on public.payment_methods for update
  using (public.is_admin());

drop policy if exists "payment_methods_delete_admin" on public.payment_methods;
create policy "payment_methods_delete_admin"
  on public.payment_methods for delete
  using (public.is_admin());

drop policy if exists "orders_select_own" on public.orders;
create policy "orders_select_own"
  on public.orders for select
  using (auth.uid() = user_id);

drop policy if exists "orders_insert_own" on public.orders;
create policy "orders_insert_own"
  on public.orders for insert
  with check (auth.uid() = user_id);

drop policy if exists "orders_select_admin" on public.orders;
create policy "orders_select_admin"
  on public.orders for select
  using (public.is_admin());

drop policy if exists "orders_update_admin" on public.orders;
create policy "orders_update_admin"
  on public.orders for update
  using (public.is_admin());

drop policy if exists "orders_delete_admin" on public.orders;
create policy "orders_delete_admin"
  on public.orders for delete
  using (public.is_admin());

drop policy if exists "transactions_select_own" on public.transactions;
create policy "transactions_select_own"
  on public.transactions for select
  using (auth.uid() = user_id);

drop policy if exists "transactions_select_admin" on public.transactions;
create policy "transactions_select_admin"
  on public.transactions for select
  using (public.is_admin());

drop policy if exists "transactions_update_admin" on public.transactions;
create policy "transactions_update_admin"
  on public.transactions for update
  using (public.is_admin());

drop policy if exists "transactions_delete_admin" on public.transactions;
create policy "transactions_delete_admin"
  on public.transactions for delete
  using (public.is_admin());
