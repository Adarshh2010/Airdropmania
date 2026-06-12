-- AMOTCX financial integrity hardening.
-- Protect order economics at the database boundary so modified clients cannot
-- spoof rates, INR amounts, wallet debits, payout destinations, or status moves.

create table if not exists public.admin_action_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles (id) on delete set null,
  action text not null,
  target_table text not null,
  target_id uuid,
  old_values jsonb not null default '{}'::jsonb,
  new_values jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists admin_action_logs_actor_created_idx
  on public.admin_action_logs (actor_id, created_at desc);

create index if not exists admin_action_logs_target_created_idx
  on public.admin_action_logs (target_table, target_id, created_at desc);

alter table public.admin_action_logs enable row level security;

drop policy if exists "admin_action_logs_select_admin" on public.admin_action_logs;
create policy "admin_action_logs_select_admin"
  on public.admin_action_logs for select
  to authenticated
  using (public.is_admin());

revoke insert, update, delete on public.admin_action_logs from authenticated;

create or replace function public.order_payment_snapshot_matches_method(
  input_user_id uuid,
  input_payment_mode text,
  input_payment_snapshot jsonb
)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  normalized_mode text := lower(btrim(coalesce(input_payment_mode, input_payment_snapshot->>'method', '')));
begin
  if input_user_id is null or input_payment_snapshot is null then
    return false;
  end if;

  if normalized_mode not in ('upi', 'bank', 'cdm') then
    return false;
  end if;

  if lower(btrim(coalesce(input_payment_snapshot->>'method', ''))) <> normalized_mode then
    return false;
  end if;

  if normalized_mode = 'upi' then
    return exists (
      select 1
      from public.payment_methods pm
      where pm.user_id = input_user_id
        and coalesce(pm.type, 'upi') = 'upi'
        and lower(btrim(coalesce(pm.upi_id, ''))) =
            lower(btrim(coalesce(input_payment_snapshot->>'upi', '')))
        and btrim(coalesce(input_payment_snapshot->>'upi', '')) <> ''
    );
  end if;

  return exists (
    select 1
    from public.payment_methods pm
    where pm.user_id = input_user_id
      and coalesce(pm.type, normalized_mode) = normalized_mode
      and lower(btrim(coalesce(pm.bank_name, ''))) =
          lower(btrim(coalesce(input_payment_snapshot->>'bank_name', '')))
      and btrim(coalesce(pm.account_number, '')) =
          btrim(coalesce(input_payment_snapshot->>'account_number', ''))
      and lower(btrim(coalesce(pm.account_holder, ''))) =
          lower(btrim(coalesce(input_payment_snapshot->>'account_holder', '')))
      and (
        normalized_mode = 'cdm'
        or lower(btrim(coalesce(pm.ifsc, pm.ifsc_code, ''))) =
           lower(btrim(coalesce(input_payment_snapshot->>'ifsc', '')))
      )
      and btrim(coalesce(input_payment_snapshot->>'account_number', '')) <> ''
  );
end;
$$;

create or replace function public.protect_order_insert_integrity()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  current_user_id uuid := auth.uid();
  jwt_role text := coalesce(auth.role(), current_setting('request.jwt.claim.role', true), '');
  normalized_network text := lower(btrim(coalesce(new.network, new.wallet_network, '')));
  normalized_payment_mode text := lower(btrim(coalesce(new.payment_mode, new.payment_snapshot->>'method', '')));
  trusted_rate numeric(18, 6);
  trusted_inr numeric(18, 2);
  min_inr numeric(18, 2);
  used_today numeric(18, 2);
  daily_limit numeric(18, 2);
  user_kyc_status text;
begin
  if new.user_id is null then
    raise exception 'Order user is required.';
  end if;

  if normalized_network not in ('trc20', 'bep20', 'erc20', 'sol', 'base', 'wallet') then
    raise exception 'Unsupported order network.';
  end if;

  if normalized_payment_mode not in ('upi', 'bank', 'cdm') then
    raise exception 'Select a valid payment method before submitting.';
  end if;

  if normalized_network = 'wallet'
    and coalesce(current_setting('amotcx.wallet_order_internal', true), '') <> 'on'
    and jwt_role <> 'service_role'
  then
    raise exception 'Wallet orders must be created through the wallet order service.';
  end if;

  if current_user_id is not null and jwt_role <> 'service_role' and new.user_id <> current_user_id then
    raise exception 'You can create orders only for your own account.';
  end if;

  if new.usdt_amount is null or new.usdt_amount <= 0 then
    raise exception 'Invalid USDT amount.';
  end if;

  if normalized_network <> 'wallet' then
    new.transaction_hash := btrim(coalesce(new.transaction_hash, ''));
    if length(new.transaction_hash) < 64 or length(new.transaction_hash) > 128 then
      raise exception 'Enter correct tx. hash';
    end if;
    if new.transaction_hash !~ '^[A-Za-z0-9]+$' then
      raise exception 'Transaction hash can contain letters and numbers only.';
    end if;
    new.status := coalesce(nullif(new.status, ''), 'awaiting_verification');
    if new.status not in ('awaiting_verification', 'draft') then
      raise exception 'New blockchain orders must start in review.';
    end if;
  else
    new.transaction_hash := null;
    new.wallet_network := 'wallet';
    new.status := coalesce(nullif(new.status, ''), 'usdt_received');
    if new.status not in ('usdt_received', 'awaiting_verification') then
      raise exception 'New wallet orders must start in review.';
    end if;
  end if;

  if not public.order_payment_snapshot_matches_method(new.user_id, normalized_payment_mode, new.payment_snapshot) then
    raise exception 'Select a saved payout destination before submitting.';
  end if;

  trusted_rate := public.resolve_platform_usdt_inr_rate();
  trusted_inr := round(new.usdt_amount * trusted_rate, 2);
  min_inr := case when normalized_payment_mode = 'upi' then 3000 else 10000 end;

  if trusted_inr < min_inr then
    raise exception 'Minimum payout amount not met.';
  end if;

  select coalesce(kyc_status, 'none')
  into user_kyc_status
  from public.profiles
  where id = new.user_id;

  daily_limit := case when user_kyc_status = 'approved' then 10000000 else 100000 end;

  select coalesce(sum(inr_amount), 0)
  into used_today
  from public.orders
  where user_id = new.user_id
    and created_at >= date_trunc('day', now())
    and status <> 'rejected';

  if used_today + trusted_inr > daily_limit then
    raise exception 'Daily limit exceeded.';
  end if;

  new.network := normalized_network;
  new.payment_mode := normalized_payment_mode;
  new.rate := trusted_rate;
  new.inr_amount := trusted_inr;
  new.expires_at := case
    when normalized_network = 'wallet' then null
    else coalesce(new.expires_at, now() + interval '15 minutes')
  end;

  return new;
end;
$$;

drop trigger if exists orders_protect_insert_integrity on public.orders;
create trigger orders_protect_insert_integrity
  before insert on public.orders
  for each row execute function public.protect_order_insert_integrity();

create or replace function public.audit_order_status_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if old.status is distinct from new.status then
    insert into public.admin_action_logs (
      actor_id,
      action,
      target_table,
      target_id,
      old_values,
      new_values
    )
    values (
      auth.uid(),
      'order_status_change',
      'orders',
      new.id,
      jsonb_build_object('status', old.status),
      jsonb_build_object('status', new.status)
    );
  end if;

  return new;
end;
$$;

drop trigger if exists orders_audit_status_change on public.orders;
create trigger orders_audit_status_change
  after update of status on public.orders
  for each row execute function public.audit_order_status_change();

create or replace function public.admin_update_order_status(
  input_order_id uuid,
  input_status text
)
returns public.orders
language plpgsql
security definer
set search_path = public
as $$
declare
  normalized_status text := lower(btrim(coalesce(input_status, '')));
  order_row public.orders%rowtype;
begin
  if not public.is_admin() then
    raise exception 'Admin access required.';
  end if;

  if normalized_status not in (
    'draft',
    'awaiting_verification',
    'usdt_received',
    'inr_sent',
    'completed',
    'refund_support',
    'rejected',
    'expired'
  ) then
    raise exception 'Invalid order status.';
  end if;

  select *
  into order_row
  from public.orders
  where id = input_order_id
  for update;

  if not found then
    raise exception 'Order not found.';
  end if;

  update public.orders
  set status = normalized_status
  where id = input_order_id
  returning * into order_row;

  return order_row;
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
  normalized_payment_mode text := lower(btrim(coalesce(input_payment_mode, input_payment_snapshot->>'method', '')));
  trusted_rate numeric(18, 6);
  trusted_inr numeric(18, 2);
begin
  if current_user_id is null then
    raise exception 'Not authenticated';
  end if;

  if input_usdt_amount is null or input_usdt_amount <= 0 then
    raise exception 'Invalid USDT amount';
  end if;

  if normalized_payment_mode not in ('upi', 'bank', 'cdm') then
    raise exception 'Select a valid payment method before submitting.';
  end if;

  if not public.order_payment_snapshot_matches_method(current_user_id, normalized_payment_mode, input_payment_snapshot) then
    raise exception 'Select a saved payout destination before submitting.';
  end if;

  trusted_rate := public.resolve_platform_usdt_inr_rate();
  trusted_inr := round(input_usdt_amount * trusted_rate, 2);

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

  perform set_config('amotcx.wallet_order_internal', 'on', true);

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
    trusted_inr,
    trusted_rate,
    normalized_payment_mode,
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
      'inr_amount', trusted_inr,
      'rate', trusted_rate,
      'payment_mode', normalized_payment_mode
    )
  );

  return order_row;
end;
$$;

grant execute on function public.order_payment_snapshot_matches_method(uuid, text, jsonb) to authenticated;
grant execute on function public.admin_update_order_status(uuid, text) to authenticated;
grant execute on function public.create_wallet_order(numeric, numeric, numeric, text, jsonb) to authenticated;
