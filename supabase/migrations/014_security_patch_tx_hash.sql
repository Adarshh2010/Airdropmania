-- SECURITY PATCH: Fix TX Hash Ownership Exploit
-- 
-- VULNERABILITY: Users could submit other users' tx hashes and receive credit
-- ROOT CAUSE: No per-user validation of tx_hash ownership before crediting
-- 
-- FIX: 
-- 1. Add user_id to unique constraint on tx_hash (make it user+tx unique)
-- 2. Add ownership validation in credit_wallet_deposit function
-- 3. Add audit logging for deposit attempts

-- Step 1: Drop old global unique constraint
drop index if exists public.deposit_requests_tx_hash_unique_idx;

-- Step 2: Create new user-scoped unique constraint
create unique index if not exists deposit_requests_user_tx_hash_unique_idx
  on public.deposit_requests (user_id, lower(tx_hash));

-- Step 3: Add audit table for deposit attempts (helps detect exploitation attempts)
create table if not exists public.deposit_audit_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  tx_hash text not null,
  network text not null,
  status text not null check (status in ('attempt', 'success', 'rejected', 'duplicate')),
  reason text,
  ip_hash text,
  created_at timestamptz not null default now()
);

create index if not exists deposit_audit_log_user_created_idx
  on public.deposit_audit_log (user_id, created_at desc);

create index if not exists deposit_audit_log_tx_hash_idx
  on public.deposit_audit_log (lower(tx_hash), created_at desc);

-- Step 4: Enhanced credit_wallet_deposit with ownership validation
create or replace function public.credit_wallet_deposit(
  input_asset text,
  input_network text,
  input_tx_hash text,
  input_amount numeric,
  input_verification jsonb default '{}'::jsonb,
  input_depositor_address text default null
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
  depositor_address text := lower(btrim(coalesce(input_depositor_address, '')));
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

  -- SECURITY: Check if THIS USER already used this tx_hash
  -- This prevents same tx from being used by multiple users
  if exists (
    select 1
    from public.deposit_requests
    where lower(tx_hash) = lower(normalized_hash)
      and user_id = current_user_id
  ) then
    raise exception 'This transaction hash has already been used by your account.';
  end if;

  -- SECURITY: Check if this tx_hash is being used by ANY OTHER user (cross-user exploit attempt)
  if exists (
    select 1
    from public.deposit_requests
    where lower(tx_hash) = lower(normalized_hash)
  ) then
    -- Log the exploitation attempt
    insert into public.deposit_audit_log (
      user_id, tx_hash, network, status, reason
    ) values (
      current_user_id, normalized_hash, normalized_network, 'duplicate',
      'Attempt to use another user''s transaction hash'
    );
    raise exception 'This transaction hash has already been credited.';
  end if;

  -- Insert the deposit request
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

  -- Ensure wallet balance exists for user
  insert into public.wallet_balances (user_id, asset, available_balance)
  values (current_user_id, normalized_asset, 0)
  on conflict (user_id, asset) do nothing;

  -- Lock and fetch user's wallet balance
  select *
  into balance_row
  from public.wallet_balances
  where user_id = current_user_id and asset = normalized_asset
  for update;

  new_balance := balance_row.available_balance + input_amount;

  -- Update balance
  update public.wallet_balances
  set available_balance = new_balance
  where id = balance_row.id;

  -- Record transaction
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

  -- Log successful deposit
  insert into public.deposit_audit_log (
    user_id, tx_hash, network, status, reason
  ) values (
    current_user_id, normalized_hash, normalized_network, 'success',
    'Deposit successfully credited'
  );

  return request_row;
exception
  when unique_violation then
    -- Log duplicate attempt
    insert into public.deposit_audit_log (
      user_id, tx_hash, network, status, reason
    ) values (
      current_user_id, normalized_hash, normalized_network, 'duplicate',
      'Unique constraint violation'
    );
    raise exception 'This transaction hash has already been used.';
  when others then
    -- Log rejection
    insert into public.deposit_audit_log (
      user_id, tx_hash, network, status, reason
    ) values (
      current_user_id, normalized_hash, normalized_network, 'rejected',
      SQLERRM
    );
    raise;
end;
$$;

-- Step 5: Add RLS policies to audit log
alter table public.deposit_audit_log enable row level security;

drop policy if exists "deposit_audit_log_select_own" on public.deposit_audit_log;
create policy "deposit_audit_log_select_own"
  on public.deposit_audit_log for select
  using (auth.uid() = user_id);

drop policy if exists "deposit_audit_log_select_admin" on public.deposit_audit_log;
create policy "deposit_audit_log_select_admin"
  on public.deposit_audit_log for select
  using (exists (select 1 from public.profiles where id = auth.uid() and role = 'admin'));

grant execute on function public.credit_wallet_deposit(text, text, text, numeric, jsonb, text) to authenticated;
