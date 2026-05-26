-- Profiles (extends auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  full_name text,
  phone text,
  role text not null default 'user' check (role in ('user', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Platform settings (admin-managed rates, wallets, limits)
create table if not exists public.platform_settings (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

insert into public.platform_settings (key, value)
values
  ('exchange_rate', '{"usdt_inr": 83.25}'::jsonb),
  ('wallets', '{"trc20": "TNh3BcwDfRPSvR9QSrApXqkVHWcEgqimCF", "bep20": "0xb02d8dab9a25e116a87b0b3c579d30be93c61d42", "erc20": "0xb02d8dab9a25e116a87b0b3c579d30be93c61d42"}'::jsonb)
on conflict (key) do nothing;

-- Payment methods (per user)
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

create index if not exists payment_methods_user_id_idx on public.payment_methods (user_id);

-- Orders / transactions (per user)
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

create index if not exists orders_user_id_idx on public.orders (user_id);
create index if not exists orders_created_at_idx on public.orders (created_at desc);
create index if not exists orders_status_idx on public.orders (status);

-- Auto-create profile on signup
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

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- updated_at helper
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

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

-- RLS
alter table public.profiles enable row level security;
alter table public.payment_methods enable row level security;
alter table public.orders enable row level security;
alter table public.platform_settings enable row level security;

-- Profiles: users read/update own; admins read all
create policy "profiles_select_own"
  on public.profiles for select
  using (auth.uid() = id);

create policy "profiles_insert_own"
  on public.profiles for insert
  with check (auth.uid() = id);

create policy "profiles_update_own"
  on public.profiles for update
  using (auth.uid() = id);

create policy "profiles_select_admin"
  on public.profiles for select
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'admin'
    )
  );

-- Payment methods: users manage own
create policy "payment_methods_select_own"
  on public.payment_methods for select
  using (auth.uid() = user_id);

create policy "payment_methods_insert_own"
  on public.payment_methods for insert
  with check (auth.uid() = user_id);

create policy "payment_methods_update_own"
  on public.payment_methods for update
  using (auth.uid() = user_id);

create policy "payment_methods_delete_own"
  on public.payment_methods for delete
  using (auth.uid() = user_id);

-- Orders: users read/insert own; admins can read/update all (for future admin panel)
create policy "orders_select_own"
  on public.orders for select
  using (auth.uid() = user_id);

create policy "orders_insert_own"
  on public.orders for insert
  with check (auth.uid() = user_id);

create policy "orders_select_admin"
  on public.orders for select
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'admin'
    )
  );

create policy "orders_update_admin"
  on public.orders for update
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'admin'
    )
  );

-- Platform settings: authenticated read; admin write
create policy "platform_settings_select_authenticated"
  on public.platform_settings for select
  to authenticated
  using (true);

create policy "platform_settings_update_admin"
  on public.platform_settings for update
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'admin'
    )
  );

create policy "platform_settings_insert_admin"
  on public.platform_settings for insert
  with check (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'admin'
    )
  );
