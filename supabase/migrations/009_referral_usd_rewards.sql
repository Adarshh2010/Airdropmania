create extension if not exists "pgcrypto";

alter table public.referral_payout_requests
  drop constraint if exists referral_payout_requests_amount_check;

alter table public.referral_payout_requests
  add constraint referral_payout_requests_amount_check
  check (amount >= 22);

insert into public.platform_settings (key, value)
values (
  'referrals',
  '{
    "REFERRAL_RATE_PER_TRANSACTION": 0.003,
    "TIER_1_RATE": 0.003,
    "TIER_2_RATE": 0.005,
    "MINIMUM_CLAIM_USD": 22
  }'::jsonb
)
on conflict (key) do update set
  value = public.platform_settings.value || excluded.value,
  updated_at = now();

create or replace function public.credit_referral_reward()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  referrer uuid;
  active_referral_count integer := 0;
  reward_rate numeric := 0.003;
  reward numeric(18, 2);
begin
  if new.status not in ('inr_sent', 'completed') then
    return new;
  end if;

  if tg_op = 'UPDATE' then
    if coalesce(old.status, '') in ('inr_sent', 'completed') then
      return new;
    end if;
  end if;

  select referred_by into referrer
  from public.profiles
  where id = new.user_id;

  if referrer is null or referrer = new.user_id then
    return new;
  end if;

  select count(*)::integer
  into active_referral_count
  from public.profiles
  where referred_by = referrer;

  reward_rate := case
    when active_referral_count >= 6 then 0.005
    else 0.003
  end;

  select coalesce(
    (
      value->>case
        when active_referral_count >= 6 then 'TIER_2_RATE'
        else 'TIER_1_RATE'
      end
    )::numeric,
    reward_rate
  )
  into reward_rate
  from public.platform_settings
  where key = 'referrals';

  reward_rate := coalesce(
    reward_rate,
    case when active_referral_count >= 6 then 0.005 else 0.003 end
  );

  reward := round((new.usdt_amount * reward_rate)::numeric, 2);

  if reward <= 0 then
    return new;
  end if;

  insert into public.referral_rewards (
    referrer_id,
    referred_user_id,
    transaction_id,
    reward_amount,
    status
  )
  values (
    referrer,
    new.user_id,
    new.id,
    reward,
    'pending'
  )
  on conflict (transaction_id) do nothing;

  if found then
    update public.profiles
    set referral_earnings = referral_earnings + reward
    where id = referrer;
  end if;

  return new;
end;
$$;

drop trigger if exists orders_credit_referral_reward on public.orders;
create trigger orders_credit_referral_reward
  after insert or update on public.orders
  for each row execute function public.credit_referral_reward();

with eligible_orders as (
  select
    orders.id as transaction_id,
    orders.user_id as referred_user_id,
    orders.usdt_amount,
    referrer.id as referrer_id,
    count(referred_profiles.id) as referral_count
  from public.orders orders
  join public.profiles referred_profile on referred_profile.id = orders.user_id
  join public.profiles referrer on referrer.id = referred_profile.referred_by
  left join public.profiles referred_profiles on referred_profiles.referred_by = referrer.id
  where orders.status in ('inr_sent', 'completed')
    and referred_profile.referred_by is not null
    and referred_profile.referred_by <> orders.user_id
  group by orders.id, orders.user_id, orders.usdt_amount, referrer.id
)
insert into public.referral_rewards (
  referrer_id,
  referred_user_id,
  transaction_id,
  reward_amount,
  status
)
select
  referrer_id,
  referred_user_id,
  transaction_id,
  round((usdt_amount * case when referral_count >= 6 then 0.005 else 0.003 end)::numeric, 2),
  'pending'
from eligible_orders
where usdt_amount > 0
on conflict (transaction_id) do nothing;

with reward_values as (
  select
    orders.id as transaction_id,
    round((orders.usdt_amount * case when count(referred_profiles.id) >= 6 then 0.005 else 0.003 end)::numeric, 2) as reward_amount
  from public.orders orders
  join public.profiles referred_profile on referred_profile.id = orders.user_id
  join public.profiles referrer on referrer.id = referred_profile.referred_by
  left join public.profiles referred_profiles on referred_profiles.referred_by = referrer.id
  where orders.status in ('inr_sent', 'completed')
    and referred_profile.referred_by is not null
    and referred_profile.referred_by <> orders.user_id
  group by orders.id, orders.usdt_amount
)
update public.referral_rewards rewards
set reward_amount = reward_values.reward_amount
from reward_values
where rewards.transaction_id = reward_values.transaction_id
  and rewards.status <> 'claimed'
  and reward_values.reward_amount > 0;

update public.profiles profile
set referral_earnings = coalesce(reward_totals.total_rewards, 0)
from (
  select referrer_id, coalesce(sum(reward_amount), 0) as total_rewards
  from public.referral_rewards
  group by referrer_id
) reward_totals
where profile.id = reward_totals.referrer_id;

update public.profiles profile
set referral_claimed = coalesce(claimed_totals.total_claimed, 0)
from (
  select requests.user_id, coalesce(sum(requests.amount), 0) as total_claimed
  from public.referral_payout_requests requests
  where requests.status = 'paid'
  group by requests.user_id
) claimed_totals
where profile.id = claimed_totals.user_id;

create or replace function public.request_referral_payout(
  payout_upi_id text,
  payout_account_holder_name text
)
returns public.referral_payout_requests
language plpgsql
security definer
set search_path = public
as $$
declare
  available numeric(18, 2);
  minimum_claim numeric(18, 2) := 22;
  request_row public.referral_payout_requests;
begin
  if auth.uid() is null then
    raise exception 'Authentication required.';
  end if;

  if btrim(coalesce(payout_upi_id, '')) = '' then
    raise exception 'UPI ID is required.';
  end if;

  if btrim(coalesce(payout_account_holder_name, '')) = '' then
    raise exception 'Account holder name is required.';
  end if;

  select coalesce((value->>'MINIMUM_CLAIM_USD')::numeric, 22)
  into minimum_claim
  from public.platform_settings
  where key = 'referrals';

  select coalesce(sum(reward_amount), 0)
  into available
  from public.referral_rewards
  where referrer_id = auth.uid()
    and status = 'pending'
    and payout_request_id is null;

  if available < minimum_claim then
    raise exception 'Minimum reward threshold is $22 equivalent.';
  end if;

  insert into public.referral_payout_requests (
    user_id,
    amount,
    upi_id,
    account_holder_name,
    status
  )
  values (
    auth.uid(),
    available,
    btrim(payout_upi_id),
    btrim(payout_account_holder_name),
    'pending'
  )
  returning * into request_row;

  update public.referral_rewards
  set payout_request_id = request_row.id
  where referrer_id = auth.uid()
    and status = 'pending'
    and payout_request_id is null;

  return request_row;
end;
$$;

grant execute on function public.request_referral_payout(text, text) to authenticated;
