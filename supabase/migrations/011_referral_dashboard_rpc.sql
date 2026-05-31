create or replace function public.get_referral_dashboard()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  current_user_id uuid := auth.uid();
  profile_payload jsonb;
  rewards_payload jsonb;
  payouts_payload jsonb;
  referred_payload jsonb;
  available_balance numeric(18, 2);
  reserved_balance numeric(18, 2);
  claimed_balance numeric(18, 2);
  lifetime_earnings numeric(18, 2);
  referral_count integer;
begin
  if current_user_id is null then
    raise exception 'Authentication required.';
  end if;

  select jsonb_build_object(
    'id', id,
    'email', email,
    'full_name', full_name,
    'referral_code', referral_code,
    'referral_earnings', referral_earnings,
    'referral_claimed', referral_claimed,
    'total_referrals', total_referrals
  )
  into profile_payload
  from public.profiles
  where id = current_user_id;

  if profile_payload is null then
    raise exception 'Profile not found.';
  end if;

  select coalesce(jsonb_agg(to_jsonb(reward) order by reward.created_at desc), '[]'::jsonb)
  into rewards_payload
  from public.referral_rewards reward
  where reward.referrer_id = current_user_id;

  select coalesce(jsonb_agg(to_jsonb(request) order by request.created_at desc), '[]'::jsonb)
  into payouts_payload
  from public.referral_payout_requests request
  where request.user_id = current_user_id;

  with referred as (
    select
      profile.id,
      case
        when nullif(btrim(coalesce(profile.full_name, '')), '') is not null then profile.full_name
        when position('@' in profile.email) > 0 then left(split_part(profile.email, '@', 1), 2) || '•••@' || split_part(profile.email, '@', 2)
        else coalesce(profile.email, 'Referral')
      end as display_name
    from public.profiles profile
    where profile.referred_by = current_user_id
  ),
  completed_orders as (
    select
      orders.user_id,
      coalesce(sum(orders.usdt_amount), 0) as referred_volume,
      max(orders.created_at) as last_activity
    from public.orders orders
    where orders.status in ('inr_sent', 'completed')
      and orders.user_id in (select id from referred)
    group by orders.user_id
  ),
  reward_totals as (
    select
      reward.referred_user_id,
      coalesce(sum(reward.reward_amount), 0) as generated_rewards
    from public.referral_rewards reward
    where reward.referrer_id = current_user_id
    group by reward.referred_user_id
  )
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', referred.id,
        'displayName', referred.display_name,
        'referredVolume', coalesce(completed_orders.referred_volume, 0),
        'rewardStatus', case when completed_orders.last_activity is null then 'Signup tracked' else 'Active' end,
        'lastActivity', completed_orders.last_activity,
        'generatedRewards', coalesce(reward_totals.generated_rewards, 0)
      )
      order by coalesce(completed_orders.last_activity, now()) desc
    ),
    '[]'::jsonb
  )
  into referred_payload
  from referred
  left join completed_orders on completed_orders.user_id = referred.id
  left join reward_totals on reward_totals.referred_user_id = referred.id;

  select coalesce(sum(reward_amount), 0)
  into available_balance
  from public.referral_rewards
  where referrer_id = current_user_id
    and status = 'pending'
    and payout_request_id is null;

  select coalesce(sum(reward_amount), 0)
  into reserved_balance
  from public.referral_rewards
  where referrer_id = current_user_id
    and payout_request_id is not null
    and status <> 'claimed';

  select coalesce(referral_claimed, 0), coalesce(referral_earnings, 0), coalesce(total_referrals, 0)
  into claimed_balance, lifetime_earnings, referral_count
  from public.profiles
  where id = current_user_id;

  referral_count := greatest(referral_count, jsonb_array_length(referred_payload));

  return jsonb_build_object(
    'profile', profile_payload,
    'totalReferrals', referral_count,
    'activeReferrals', referral_count,
    'availableBalance', available_balance,
    'claimedBalance', claimed_balance,
    'lifetimeEarnings', lifetime_earnings,
    'reservedBalance', reserved_balance,
    'rewards', rewards_payload,
    'payoutRequests', payouts_payload,
    'referredUsers', referred_payload
  );
end;
$$;

grant execute on function public.get_referral_dashboard() to authenticated;
