-- Referral rewards now settle instantly into the user's AMOTCX wallet.
-- This preserves existing referral reward rows and payout history while
-- removing manual UPI payout collection from the user claim flow.

create or replace function public.claim_referral_rewards_to_wallet()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  current_user_id uuid := auth.uid();
  minimum_claim numeric(18, 2) := 22;
  claim_amount numeric(18, 2) := 0;
  reward_ids uuid[] := array[]::uuid[];
  payout_row public.referral_payout_requests;
  balance_row public.wallet_balances;
  new_balance numeric(24, 8);
  remaining_available numeric(18, 2);
begin
  if current_user_id is null then
    raise exception 'Authentication required.';
  end if;

  select coalesce(
    (
      select (value->>'MINIMUM_CLAIM_USD')::numeric
      from public.platform_settings
      where key = 'referrals'
    ),
    22
  )
  into minimum_claim
  ;

  select
    coalesce(sum(eligible.reward_amount), 0),
    coalesce(array_agg(eligible.id), array[]::uuid[])
  into claim_amount, reward_ids
  from (
    select id, reward_amount
    from public.referral_rewards
    where referrer_id = current_user_id
      and status in ('pending', 'approved')
      and payout_request_id is null
    order by created_at asc
    for update
  ) eligible;

  if claim_amount < minimum_claim then
    raise exception 'Minimum reward threshold is $22 equivalent.';
  end if;

  insert into public.wallet_balances (user_id, asset, available_balance)
  values (current_user_id, 'USDT', 0)
  on conflict (user_id, asset) do nothing;

  select *
  into balance_row
  from public.wallet_balances
  where user_id = current_user_id and asset = 'USDT'
  for update;

  if balance_row.id is null then
    raise exception 'Wallet balance could not be loaded.';
  end if;

  insert into public.referral_payout_requests (
    user_id,
    amount,
    upi_id,
    account_holder_name,
    status
  )
  values (
    current_user_id,
    claim_amount,
    'AMOTCX Wallet',
    'Wallet credit',
    'paid'
  )
  returning * into payout_row;

  update public.referral_rewards
  set status = 'claimed',
      payout_request_id = payout_row.id
  where id = any(reward_ids);

  new_balance := balance_row.available_balance + claim_amount;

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
    metadata
  )
  values (
    current_user_id,
    'USDT',
    'referral',
    'admin_adjustment',
    claim_amount,
    new_balance,
    jsonb_build_object(
      'source', 'referral_claim',
      'payout_request_id', payout_row.id,
      'reward_ids', reward_ids,
      'credited_as', 'USDT',
      'claim_amount_usd', claim_amount
    )
  );

  select coalesce(sum(reward_amount), 0)
  into remaining_available
  from public.referral_rewards
  where referrer_id = current_user_id
    and status in ('pending', 'approved')
    and payout_request_id is null;

  perform set_config('amotcx.referral_internal_update', 'on', true);

  update public.profiles
  set referral_claimed = coalesce(referral_claimed, 0) + claim_amount,
      referral_earnings = remaining_available,
      updated_at = now()
  where id = current_user_id;

  return jsonb_build_object(
    'amount', claim_amount,
    'balance_after', new_balance,
    'payout_request_id', payout_row.id
  );
end;
$$;

grant execute on function public.claim_referral_rewards_to_wallet() to authenticated;
