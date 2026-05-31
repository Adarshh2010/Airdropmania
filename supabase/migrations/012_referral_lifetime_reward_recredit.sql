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

  select coalesce(
    (
      value->>case
        when active_referral_count >= 6 then 'TIER_2_RATE'
        else 'TIER_1_RATE'
      end
    )::numeric,
    case when active_referral_count >= 6 then 0.005 else 0.003 end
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
  on conflict (transaction_id) do update
    set
      referrer_id = excluded.referrer_id,
      referred_user_id = excluded.referred_user_id,
      reward_amount = excluded.reward_amount
    where public.referral_rewards.status <> 'claimed'
      and public.referral_rewards.payout_request_id is null;

  update public.profiles
  set referral_earnings = coalesce((
    select sum(reward_amount)
    from public.referral_rewards
    where referrer_id = referrer
  ), 0)
  where id = referrer;

  return new;
end;
$$;

drop trigger if exists orders_credit_referral_reward on public.orders;
create trigger orders_credit_referral_reward
  after insert or update of status, usdt_amount, user_id on public.orders
  for each row execute function public.credit_referral_reward();

with eligible_orders as (
  select
    orders.id as transaction_id,
    orders.user_id as referred_user_id,
    orders.usdt_amount,
    referred_profile.referred_by as referrer_id,
    count(referred_profiles.id) as referral_count
  from public.orders orders
  join public.profiles referred_profile on referred_profile.id = orders.user_id
  left join public.profiles referred_profiles
    on referred_profiles.referred_by = referred_profile.referred_by
  where orders.status in ('inr_sent', 'completed')
    and referred_profile.referred_by is not null
    and referred_profile.referred_by <> orders.user_id
  group by
    orders.id,
    orders.user_id,
    orders.usdt_amount,
    referred_profile.referred_by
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
on conflict (transaction_id) do update
  set
    referrer_id = excluded.referrer_id,
    referred_user_id = excluded.referred_user_id,
    reward_amount = excluded.reward_amount
  where public.referral_rewards.status <> 'claimed'
    and public.referral_rewards.payout_request_id is null;

update public.profiles profile
set referral_earnings = coalesce(reward_totals.total_rewards, 0)
from (
  select referrer_id, coalesce(sum(reward_amount), 0) as total_rewards
  from public.referral_rewards
  group by referrer_id
) reward_totals
where profile.id = reward_totals.referrer_id;
