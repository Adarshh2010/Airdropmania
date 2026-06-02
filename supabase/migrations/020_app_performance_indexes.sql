create index if not exists orders_user_created_desc_idx
  on public.orders (user_id, created_at desc);

create index if not exists orders_user_status_created_desc_idx
  on public.orders (user_id, status, created_at desc);

create index if not exists orders_user_daily_volume_idx
  on public.orders (user_id, created_at, status)
  where status <> 'rejected';

create index if not exists payment_methods_user_created_idx
  on public.payment_methods (user_id, created_at);

create index if not exists profiles_referred_by_created_desc_idx
  on public.profiles (referred_by, created_at desc)
  where referred_by is not null;

create index if not exists referral_rewards_referrer_created_desc_idx
  on public.referral_rewards (referrer_id, created_at desc);

create index if not exists referral_rewards_referrer_status_payout_idx
  on public.referral_rewards (referrer_id, status, payout_request_id);

create index if not exists referral_payout_requests_user_created_desc_idx
  on public.referral_payout_requests (user_id, created_at desc);
