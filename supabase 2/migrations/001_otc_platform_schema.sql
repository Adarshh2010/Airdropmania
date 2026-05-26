-- OTC Crypto Platform — fresh schema (tables first, then functions/triggers/policies)

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- Cleanup (safe re-run — CASCADE drops policies/triggers with tables)
-- ---------------------------------------------------------------------------
drop trigger if exists on_auth_user_created on auth.users;

drop table if exists public.transactions cascade;
drop table if exists public.orders cascade;
drop table if exists public.payment_methods cascade;
drop table if exists public.profiles cascade;

drop function if exists public.sync_transaction_from_order() cascade;
drop function if exists public.handle_new_user() cascade;
drop function if exists public.is_admin() cascade;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  email text not null,
  phone text,
  role text not null default 'user' check (role in ('user', 'admin')),
  created_at timestamptz not null default now()
);

create table public.payment_methods (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  bank_name text,
  account_holder text,
  account_number text,
  ifsc text,
  upi_id text,
  created_at timestamptz not null default now()
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  network text not null,
  usdt_amount numeric(18, 4) not null check (usdt_amount > 0),
  inr_amount numeric(18, 2) not null check (inr_amount > 0),
  rate numeric(18, 4) not null check (rate > 0),
  payment_mode text not null,
  transaction_hash text,
  screenshot_url text,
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
  created_at timestamptz not null default now()
);

create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references public.orders (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  amount numeric(18, 2) not null check (amount > 0),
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
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Indexes
-- ---------------------------------------------------------------------------
create index profiles_email_idx on public.profiles (email);
create index profiles_role_idx on public.profiles (role);

create index payment_methods_user_id_idx on public.payment_methods (user_id);
create index payment_methods_created_at_idx on public.payment_methods (created_at desc);

create index orders_user_id_idx on public.orders (user_id);
create index orders_status_idx on public.orders (status);
create index orders_created_at_idx on public.orders (created_at desc);
create index orders_network_idx on public.orders (network);

create index transactions_user_id_idx on public.transactions (user_id);
create index transactions_order_id_idx on public.transactions (order_id);
create index transactions_status_idx on public.transactions (status);
create index transactions_created_at_idx on public.transactions (created_at desc);

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.payment_methods enable row level security;
alter table public.orders enable row level security;
alter table public.transactions enable row level security;

-- ---------------------------------------------------------------------------
-- Functions (after tables)
-- ---------------------------------------------------------------------------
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
    coalesce(new.raw_user_meta_data->>'full_name', null),
    coalesce(new.raw_user_meta_data->>'phone', null)
  )
  on conflict (id) do update set
    email = excluded.email,
    full_name = coalesce(excluded.full_name, public.profiles.full_name),
    phone = coalesce(excluded.phone, public.profiles.phone);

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
    status,
    created_at
  )
  values (
    new.id,
    new.user_id,
    new.inr_amount,
    new.status,
    new.created_at
  )
  on conflict (order_id) do update set
    user_id = excluded.user_id,
    amount = excluded.amount,
    status = excluded.status;

  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create trigger orders_sync_transaction
  after insert or update on public.orders
  for each row execute function public.sync_transaction_from_order();

-- ---------------------------------------------------------------------------
-- Policies — profiles
-- ---------------------------------------------------------------------------
create policy "profiles_select_own"
  on public.profiles for select
  using (auth.uid() = id);

create policy "profiles_insert_own"
  on public.profiles for insert
  with check (auth.uid() = id);

create policy "profiles_update_own"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

create policy "profiles_select_admin"
  on public.profiles for select
  using (public.is_admin());

create policy "profiles_update_admin"
  on public.profiles for update
  using (public.is_admin());

-- ---------------------------------------------------------------------------
-- Policies — payment_methods
-- ---------------------------------------------------------------------------
create policy "payment_methods_select_own"
  on public.payment_methods for select
  using (auth.uid() = user_id);

create policy "payment_methods_insert_own"
  on public.payment_methods for insert
  with check (auth.uid() = user_id);

create policy "payment_methods_update_own"
  on public.payment_methods for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "payment_methods_delete_own"
  on public.payment_methods for delete
  using (auth.uid() = user_id);

create policy "payment_methods_select_admin"
  on public.payment_methods for select
  using (public.is_admin());

create policy "payment_methods_insert_admin"
  on public.payment_methods for insert
  with check (public.is_admin());

create policy "payment_methods_update_admin"
  on public.payment_methods for update
  using (public.is_admin());

create policy "payment_methods_delete_admin"
  on public.payment_methods for delete
  using (public.is_admin());

-- ---------------------------------------------------------------------------
-- Policies — orders
-- ---------------------------------------------------------------------------
create policy "orders_select_own"
  on public.orders for select
  using (auth.uid() = user_id);

create policy "orders_insert_own"
  on public.orders for insert
  with check (auth.uid() = user_id);

create policy "orders_select_admin"
  on public.orders for select
  using (public.is_admin());

create policy "orders_update_admin"
  on public.orders for update
  using (public.is_admin());

create policy "orders_delete_admin"
  on public.orders for delete
  using (public.is_admin());

-- ---------------------------------------------------------------------------
-- Policies — transactions
-- ---------------------------------------------------------------------------
create policy "transactions_select_own"
  on public.transactions for select
  using (auth.uid() = user_id);

create policy "transactions_select_admin"
  on public.transactions for select
  using (public.is_admin());

create policy "transactions_update_admin"
  on public.transactions for update
  using (public.is_admin());

create policy "transactions_delete_admin"
  on public.transactions for delete
  using (public.is_admin());
