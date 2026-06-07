-- Add Base USDC as a supported wallet deposit route while keeping the
-- AMOTCX wallet balance on the existing unified wallet asset.

insert into public.platform_settings (key, value)
values (
  'wallets',
  '{
    "trc20": {
      "address": "TMYXpsUBWPZEYQprQeRUbzp3oDdLS1HHqd",
      "qr": "/wallet/qr-trc20.png"
    },
    "bep20": {
      "address": "0xeC73fe6d33a2646C668ff68AACA3754b89b8f5d0",
      "qr": "/wallet/qr-bep20.png"
    },
    "erc20": {
      "address": "0xeC73fe6d33a2646C668ff68AACA3754b89b8f5d0",
      "qr": "/wallet/qr-erc20.png"
    },
    "sol": {
      "address": "6YxFD7tErBi8Feqw9JJ2sLLu1AYxBAb4nna5U1LyY8iZ",
      "qr": "/wallet/qr-sol.png"
    },
    "base": {
      "address": "0xeC73fe6d33a2646C668ff68AACA3754b89b8f5d0",
      "qr": "/wallet/qr-base.png"
    }
  }'::jsonb
)
on conflict (key) do update
set
  value = case
    when jsonb_typeof(platform_settings.value) = 'object'
      then jsonb_set(
        platform_settings.value,
        '{base}',
        coalesce(platform_settings.value->'base', '{"address":"0xeC73fe6d33a2646C668ff68AACA3754b89b8f5d0","qr":"/wallet/qr-base.png"}'::jsonb),
        true
      )
    else excluded.value
  end,
  updated_at = now();

alter table public.deposit_requests
  drop constraint if exists deposit_requests_network_check;

alter table public.deposit_requests
  add constraint deposit_requests_network_check
  check (network in ('trc20', 'bep20', 'erc20', 'sol', 'base'));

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

  if normalized_network not in ('trc20', 'bep20', 'erc20', 'sol', 'base') then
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

grant execute on function public.credit_wallet_deposit(text, text, text, numeric, jsonb) to authenticated;
