-- AMOTCX Phase 1 wallet ledger.
-- Adds balance-based USDT deposits and wallet-funded sell orders without
-- changing existing auth, profiles, referrals, or admin order tables.

create table if not exists public.wallet_balances (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  asset text not null default 'USDT',
  available_balance numeric(24, 8) not null default 0 check (available_balance >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, asset)
);

create table if not exists public.deposit_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  asset text not null default 'USDT',
  network text not null check (network in ('trc20', 'bep20', 'erc20')),
  tx_hash text not null,
  amount numeric(24, 8) not null check (amount > 0),
  status text not null default 'pending' check (status in ('pending', 'verified', 'rejected')),
  verification jsonb not null default '{}'::jsonb,
  rejection_reason text,
  created_at timestamptz not null default now(),
  verified_at timestamptz,
  rejected_at timestamptz
);

create table if not exists public.wallet_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  asset text not null default 'USDT',
  network text,
  transaction_type text not null check (
    transaction_type in ('deposit', 'order_debit', 'order_refund', 'admin_adjustment')
  ),
  amount numeric(24, 8) not null check (amount <> 0),
  balance_after numeric(24, 8) not null check (balance_after >= 0),
  order_id uuid references public.orders (id) on delete set null,
  deposit_request_id uuid references public.deposit_requests (id) on delete set null,
  tx_hash text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create unique index if not exists deposit_requests_tx_hash_unique_idx
  on public.deposit_requests (lower(tx_hash));

create index if not exists wallet_balances_user_asset_idx
  on public.wallet_balances (user_id, asset);

create index if not exists wallet_transactions_user_created_idx
  on public.wallet_transactions (user_id, created_at desc);

create index if not exists wallet_transactions_order_idx
  on public.wallet_transactions (order_id);

create index if not exists wallet_transactions_tx_hash_idx
  on public.wallet_transactions (lower(tx_hash))
  where tx_hash is not null;

create index if not exists deposit_requests_user_created_idx
  on public.deposit_requests (user_id, created_at desc);

create index if not exists deposit_requests_status_created_idx
  on public.deposit_requests (status, created_at desc);

alter table public.orders
  add column if not exists wallet_network text;

alter table public.orders
  alter column wallet_network drop not null;

create or replace function public.set_wallet_balance_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists wallet_balances_updated_at on public.wallet_balances;
create trigger wallet_balances_updated_at
  before update on public.wallet_balances
  for each row execute function public.set_wallet_balance_updated_at();

create or replace function public.credit_wallet_deposit(
  input_asset text,
  input_network text,
  input_tx_hash text,
  input_amount numeric,
  input_verification jsonb default '{}'::jsonb
)
returns public.deposit_requests
language plpgsql
security definer
set search_path = public
as $$
declare
  current_user_id uuid := auth.uid();
  normalized_asset text := upper(btrim(coalesce(input_asset, 'USDT')));
  normalized_network text := lower(btrim(input_network));
  normalized_hash text := btrim(input_tx_hash);
  request_row public.deposit_requests;
  balance_row public.wallet_balances;
  new_balance numeric(24, 8);
begin
  if current_user_id is null then
    raise exception 'Not authenticated';
  end if;

  if normalized_asset <> 'USDT' then
    raise exception 'Unsupported asset';
  end if;

  if normalized_network not in ('trc20', 'bep20', 'erc20') then
    raise exception 'Unsupported network';
  end if;

  if normalized_hash = '' then
    raise exception 'Transaction hash is required';
  end if;

  if input_amount is null or input_amount <= 0 then
    raise exception 'Invalid deposit amount';
  end if;

  insert into public.deposit_requests (
    user_id,
    asset,
    network,
    tx_hash,
    amount,
    status,
    verification,
    verified_at
  )
  values (
    current_user_id,
    normalized_asset,
    normalized_network,
    normalized_hash,
    input_amount,
    'verified',
    coalesce(input_verification, '{}'::jsonb),
    now()
  )
  returning * into request_row;

  insert into public.wallet_balances (user_id, asset, available_balance)
  values (current_user_id, normalized_asset, 0)
  on conflict (user_id, asset) do nothing;

  select *
  into balance_row
  from public.wallet_balances
  where user_id = current_user_id and asset = normalized_asset
  for update;

  new_balance := balance_row.available_balance + input_amount;

  update public.wallet_balances
  set available_balance = new_balance
  where id = balance_row.id;

  insert into public.wallet_transactions (
    user_id,
    asset,
    network,
    transaction_type,
    amount,
    balance_after,
    deposit_request_id,
    tx_hash,
    metadata
  )
  values (
    current_user_id,
    normalized_asset,
    normalized_network,
    'deposit',
    input_amount,
    new_balance,
    request_row.id,
    normalized_hash,
    coalesce(input_verification, '{}'::jsonb)
  );

  return request_row;
exception
  when unique_violation then
    raise exception 'This transaction hash has already been used.';
end;
$$;

create or replace function public.create_wallet_order(
  input_usdt_amount numeric,
  input_inr_amount numeric,
  input_rate numeric,
  input_payment_mode text,
  input_payment_snapshot jsonb default null
)
returns public.orders
language plpgsql
security definer
set search_path = public
as $$
declare
  current_user_id uuid := auth.uid();
  balance_row public.wallet_balances;
  order_row public.orders;
  new_balance numeric(24, 8);
begin
  if current_user_id is null then
    raise exception 'Not authenticated';
  end if;

  if input_usdt_amount is null or input_usdt_amount <= 0 then
    raise exception 'Invalid USDT amount';
  end if;

  if input_inr_amount is null or input_inr_amount <= 0 or input_rate is null or input_rate <= 0 then
    raise exception 'Invalid order amount';
  end if;

  insert into public.wallet_balances (user_id, asset, available_balance)
  values (current_user_id, 'USDT', 0)
  on conflict (user_id, asset) do nothing;

  select *
  into balance_row
  from public.wallet_balances
  where user_id = current_user_id and asset = 'USDT'
  for update;

  if balance_row.available_balance < input_usdt_amount then
    raise exception 'Insufficient Balance';
  end if;

  insert into public.orders (
    user_id,
    usdt_amount,
    inr_amount,
    rate,
    payment_mode,
    network,
    wallet_network,
    transaction_hash,
    screenshot_url,
    payment_snapshot,
    status,
    expires_at
  )
  values (
    current_user_id,
    input_usdt_amount,
    input_inr_amount,
    input_rate,
    input_payment_mode,
    'wallet',
    'wallet',
    null,
    null,
    input_payment_snapshot,
    'usdt_received',
    null
  )
  returning * into order_row;

  new_balance := balance_row.available_balance - input_usdt_amount;

  update public.wallet_balances
  set available_balance = new_balance
  where id = balance_row.id;

  insert into public.wallet_transactions (
    user_id,
    asset,
    network,
    transaction_type,
    amount,
    balance_after,
    order_id,
    metadata
  )
  values (
    current_user_id,
    'USDT',
    'wallet',
    'order_debit',
    -input_usdt_amount,
    new_balance,
    order_row.id,
    jsonb_build_object(
      'inr_amount', input_inr_amount,
      'rate', input_rate,
      'payment_mode', input_payment_mode
    )
  );

  return order_row;
end;
$$;

create or replace function public.refund_wallet_order_on_reject()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  balance_row public.wallet_balances;
  new_balance numeric(24, 8);
begin
  if new.network <> 'wallet' then
    return new;
  end if;

  if old.status = new.status then
    return new;
  end if;

  if old.status in ('inr_sent', 'completed') then
    return new;
  end if;

  if new.status not in ('rejected', 'refund_support', 'expired') then
    return new;
  end if;

  if exists (
    select 1
    from public.wallet_transactions
    where order_id = new.id and transaction_type = 'order_refund'
  ) then
    return new;
  end if;

  insert into public.wallet_balances (user_id, asset, available_balance)
  values (new.user_id, 'USDT', 0)
  on conflict (user_id, asset) do nothing;

  select *
  into balance_row
  from public.wallet_balances
  where user_id = new.user_id and asset = 'USDT'
  for update;

  new_balance := balance_row.available_balance + new.usdt_amount;

  update public.wallet_balances
  set available_balance = new_balance
  where id = balance_row.id;

  insert into public.wallet_transactions (
    user_id,
    asset,
    network,
    transaction_type,
    amount,
    balance_after,
    order_id,
    metadata
  )
  values (
    new.user_id,
    'USDT',
    'wallet',
    'order_refund',
    new.usdt_amount,
    new_balance,
    new.id,
    jsonb_build_object('status', new.status)
  );

  return new;
end;
$$;

drop trigger if exists orders_wallet_refund_on_reject on public.orders;
create trigger orders_wallet_refund_on_reject
  after update of status on public.orders
  for each row execute function public.refund_wallet_order_on_reject();

alter table public.wallet_balances enable row level security;
alter table public.wallet_transactions enable row level security;
alter table public.deposit_requests enable row level security;

drop policy if exists "wallet_balances_select_own" on public.wallet_balances;
create policy "wallet_balances_select_own"
  on public.wallet_balances for select
  using (auth.uid() = user_id);

drop policy if exists "wallet_balances_select_admin" on public.wallet_balances;
create policy "wallet_balances_select_admin"
  on public.wallet_balances for select
  using (exists (select 1 from public.profiles where id = auth.uid() and role = 'admin'));

drop policy if exists "wallet_transactions_select_own" on public.wallet_transactions;
create policy "wallet_transactions_select_own"
  on public.wallet_transactions for select
  using (auth.uid() = user_id);

drop policy if exists "wallet_transactions_select_admin" on public.wallet_transactions;
create policy "wallet_transactions_select_admin"
  on public.wallet_transactions for select
  using (exists (select 1 from public.profiles where id = auth.uid() and role = 'admin'));

drop policy if exists "deposit_requests_select_own" on public.deposit_requests;
create policy "deposit_requests_select_own"
  on public.deposit_requests for select
  using (auth.uid() = user_id);

drop policy if exists "deposit_requests_select_admin" on public.deposit_requests;
create policy "deposit_requests_select_admin"
  on public.deposit_requests for select
  using (exists (select 1 from public.profiles where id = auth.uid() and role = 'admin'));

grant execute on function public.credit_wallet_deposit(text, text, text, numeric, jsonb) to authenticated;
grant execute on function public.create_wallet_order(numeric, numeric, numeric, text, jsonb) to authenticated;
