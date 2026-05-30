create extension if not exists "pgcrypto";

alter table public.profiles
  add column if not exists referral_code text,
  add column if not exists referred_by uuid references public.profiles (id) on delete set null,
  add column if not exists referral_earnings numeric(18, 2) not null default 0,
  add column if not exists referral_claimed numeric(18, 2) not null default 0,
  add column if not exists total_referrals integer not null default 0;

create table if not exists public.referral_rewards (
  id uuid primary key default gen_random_uuid(),
  referrer_id uuid not null references public.profiles (id) on delete cascade,
  referred_user_id uuid not null references public.profiles (id) on delete cascade,
  transaction_id uuid not null references public.orders (id) on delete cascade,
  reward_amount numeric(18, 2) not null check (reward_amount > 0),
  status text not null default 'pending' check (status in ('pending', 'approved', 'claimed')),
  payout_request_id uuid,
  created_at timestamptz not null default now()
);

create table if not exists public.referral_payout_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  amount numeric(18, 2) not null check (amount >= 2000),
  upi_id text not null,
  account_holder_name text not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'paid')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'referral_rewards_payout_request_id_fkey'
  ) then
    alter table public.referral_rewards
      add constraint referral_rewards_payout_request_id_fkey
      foreign key (payout_request_id)
      references public.referral_payout_requests (id)
      on delete set null;
  end if;
end;
$$;

create unique index if not exists profiles_referral_code_key
  on public.profiles (referral_code)
  where referral_code is not null;

create index if not exists profiles_referred_by_idx on public.profiles (referred_by);
create index if not exists referral_rewards_referrer_status_idx on public.referral_rewards (referrer_id, status);
create index if not exists referral_rewards_referred_user_idx on public.referral_rewards (referred_user_id);
create unique index if not exists referral_rewards_transaction_unique_idx on public.referral_rewards (transaction_id);
create index if not exists referral_rewards_payout_request_idx on public.referral_rewards (payout_request_id);
create index if not exists referral_payout_requests_user_status_idx on public.referral_payout_requests (user_id, status);
create index if not exists referral_payout_requests_status_created_idx on public.referral_payout_requests (status, created_at desc);

insert into public.platform_settings (key, value)
values (
  'referrals',
  '{"REFERRAL_RATE_PER_TRANSACTION":0.003,"MINIMUM_CLAIM_INR":2000}'::jsonb
)
on conflict (key) do update set
  value = public.platform_settings.value || excluded.value,
  updated_at = now();

create or replace function public.generate_referral_code()
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  candidate text;
begin
  loop
    candidate := 'AMX' || upper(substr(encode(gen_random_bytes(8), 'hex'), 1, 4));
    exit when not exists (
      select 1 from public.profiles where referral_code = candidate
    );
  end loop;

  return candidate;
end;
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  ref_code text;
  referrer uuid;
begin
  ref_code := nullif(upper(btrim(coalesce(new.raw_user_meta_data->>'referral_code', ''))), '');

  if ref_code is not null then
    select id into referrer
    from public.profiles
    where referral_code = ref_code
    limit 1;
  end if;

  insert into public.profiles (
    id,
    email,
    full_name,
    phone,
    referral_code,
    referred_by
  )
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    coalesce(new.raw_user_meta_data->>'phone', ''),
    public.generate_referral_code(),
    case when referrer is not null and referrer <> new.id then referrer else null end
  )
  on conflict (id) do update set
    email = excluded.email,
    full_name = coalesce(nullif(excluded.full_name, ''), public.profiles.full_name),
    phone = coalesce(nullif(excluded.phone, ''), public.profiles.phone),
    referral_code = coalesce(public.profiles.referral_code, excluded.referral_code),
    referred_by = coalesce(public.profiles.referred_by, excluded.referred_by),
    updated_at = now();

  if referrer is not null and referrer <> new.id then
    update public.profiles
    set total_referrals = (
      select count(*)::integer
      from public.profiles
      where referred_by = referrer
    )
    where id = referrer;
  end if;

  return new;
end;
$$;

create or replace function public.ensure_profile_referral_code()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.referral_code is null or btrim(new.referral_code) = '' then
    new.referral_code := public.generate_referral_code();
  else
    new.referral_code := upper(btrim(new.referral_code));
  end if;

  return new;
end;
$$;

create or replace function public.protect_profile_referral_fields()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() and auth.uid() = old.id then
    if new.referral_code is distinct from old.referral_code
      or new.referred_by is distinct from old.referred_by
      or new.referral_earnings is distinct from old.referral_earnings
      or new.referral_claimed is distinct from old.referral_claimed
      or new.total_referrals is distinct from old.total_referrals then
      raise exception 'Referral fields cannot be edited directly.';
    end if;
  end if;

  return new;
end;
$$;

create or replace function public.credit_referral_reward()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  referrer uuid;
  reward_rate numeric := 0.003;
  reward numeric(18, 2);
begin
  if new.status <> 'completed' or coalesce(old.status, '') = 'completed' then
    return new;
  end if;

  select referred_by into referrer
  from public.profiles
  where id = new.user_id;

  if referrer is null or referrer = new.user_id then
    return new;
  end if;

  select coalesce((value->>'REFERRAL_RATE_PER_TRANSACTION')::numeric, 0.003)
  into reward_rate
  from public.platform_settings
  where key = 'referrals';

  reward := round((new.inr_amount * reward_rate)::numeric, 2);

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

  select coalesce(sum(reward_amount), 0)
  into available
  from public.referral_rewards
  where referrer_id = auth.uid()
    and status = 'pending'
    and payout_request_id is null;

  if available < 2000 then
    raise exception 'Minimum claim threshold is ₹2,000.';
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

create or replace function public.admin_update_referral_payout(
  request_id uuid,
  next_status text
)
returns public.referral_payout_requests
language plpgsql
security definer
set search_path = public
as $$
declare
  request_row public.referral_payout_requests;
begin
  if not public.is_admin() then
    raise exception 'Admin access required.';
  end if;

  if next_status not in ('approved', 'rejected', 'paid') then
    raise exception 'Invalid payout status.';
  end if;

  select * into request_row
  from public.referral_payout_requests
  where id = request_id
  for update;

  if request_row.id is null then
    raise exception 'Payout request not found.';
  end if;

  if next_status = request_row.status then
    return request_row;
  end if;

  if next_status = 'approved' and request_row.status <> 'pending' then
    raise exception 'Only pending payout requests can be approved.';
  end if;

  if next_status = 'rejected' and request_row.status not in ('pending', 'approved') then
    raise exception 'Only pending or approved payout requests can be rejected.';
  end if;

  if next_status = 'paid' and request_row.status <> 'approved' then
    raise exception 'Only approved payout requests can be marked paid.';
  end if;

  update public.referral_payout_requests
  set status = next_status,
      updated_at = now()
  where id = request_id
  returning * into request_row;

  if next_status = 'rejected' then
    update public.referral_rewards
    set status = 'pending',
        payout_request_id = null
    where payout_request_id = request_id
      and status in ('pending', 'approved');
  elsif next_status = 'approved' then
    update public.referral_rewards
    set status = 'approved'
    where payout_request_id = request_id
      and status = 'pending';
  elsif next_status = 'paid' then
    update public.referral_rewards
    set status = 'claimed'
    where payout_request_id = request_id
      and status in ('approved', 'pending');

    update public.profiles
    set referral_claimed = referral_claimed + request_row.amount
    where id = request_row.user_id;
  end if;

  return request_row;
end;
$$;

drop trigger if exists profiles_referral_code_before_insert on public.profiles;
create trigger profiles_referral_code_before_insert
  before insert on public.profiles
  for each row execute function public.ensure_profile_referral_code();

drop trigger if exists profiles_protect_referral_fields on public.profiles;
create trigger profiles_protect_referral_fields
  before update on public.profiles
  for each row execute function public.protect_profile_referral_fields();

drop trigger if exists orders_credit_referral_reward on public.orders;
create trigger orders_credit_referral_reward
  after update on public.orders
  for each row execute function public.credit_referral_reward();

update public.profiles
set referral_code = public.generate_referral_code()
where referral_code is null or btrim(referral_code) = '';

update public.profiles referrer
set total_referrals = counts.total_count
from (
  select referred_by, count(*)::integer as total_count
  from public.profiles
  where referred_by is not null
  group by referred_by
) counts
where referrer.id = counts.referred_by;

alter table public.referral_rewards enable row level security;
alter table public.referral_payout_requests enable row level security;

drop policy if exists "referral_rewards_select_own" on public.referral_rewards;
create policy "referral_rewards_select_own"
  on public.referral_rewards for select
  to authenticated
  using (auth.uid() = referrer_id);

drop policy if exists "referral_rewards_select_admin" on public.referral_rewards;
create policy "referral_rewards_select_admin"
  on public.referral_rewards for select
  to authenticated
  using (public.is_admin());

drop policy if exists "referral_payout_requests_select_own" on public.referral_payout_requests;
create policy "referral_payout_requests_select_own"
  on public.referral_payout_requests for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "referral_payout_requests_select_admin" on public.referral_payout_requests;
create policy "referral_payout_requests_select_admin"
  on public.referral_payout_requests for select
  to authenticated
  using (public.is_admin());

grant execute on function public.request_referral_payout(text, text) to authenticated;
grant execute on function public.admin_update_referral_payout(uuid, text) to authenticated;
