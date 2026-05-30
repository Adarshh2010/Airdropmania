create extension if not exists "pgcrypto";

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

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.protect_profile_referral_fields()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if current_setting('amotcx.referral_internal_update', true) = 'on' then
    return new;
  end if;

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

create or replace function public.attach_referral_code_for_current_user(
  input_referral_code text
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  normalized_code text;
  current_profile public.profiles;
  referrer_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentication required.';
  end if;

  normalized_code := nullif(upper(regexp_replace(btrim(coalesce(input_referral_code, '')), '[^A-Z0-9]', '', 'g')), '');
  if normalized_code is null then
    return false;
  end if;

  select * into current_profile
  from public.profiles
  where id = auth.uid()
  for update;

  if current_profile.id is null or current_profile.referred_by is not null then
    return false;
  end if;

  select id into referrer_id
  from public.profiles
  where referral_code = normalized_code
  limit 1;

  if referrer_id is null or referrer_id = auth.uid() then
    return false;
  end if;

  perform set_config('amotcx.referral_internal_update', 'on', true);

  update public.profiles
  set referred_by = referrer_id,
      updated_at = now()
  where id = auth.uid()
    and referred_by is null;

  update public.profiles
  set total_referrals = (
    select count(*)::integer
    from public.profiles
    where referred_by = referrer_id
  )
  where id = referrer_id;

  return true;
end;
$$;

with referral_metadata as (
  select
    u.id as user_id,
    upper(regexp_replace(btrim(coalesce(u.raw_user_meta_data->>'referral_code', '')), '[^A-Z0-9]', '', 'g')) as referral_code
  from auth.users u
),
matched_referrals as (
  select
    p.id as user_id,
    referrer.id as referrer_id
  from public.profiles p
  join referral_metadata metadata on metadata.user_id = p.id
  join public.profiles referrer on referrer.referral_code = metadata.referral_code
  where metadata.referral_code <> ''
    and p.referred_by is null
    and referrer.id <> p.id
)
update public.profiles profile
set referred_by = matched_referrals.referrer_id,
    updated_at = now()
from matched_referrals
where profile.id = matched_referrals.user_id;

update public.profiles referrer
set total_referrals = counts.total_count
from (
  select referred_by, count(*)::integer as total_count
  from public.profiles
  where referred_by is not null
  group by referred_by
) counts
where referrer.id = counts.referred_by;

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

grant execute on function public.attach_referral_code_for_current_user(text) to authenticated;
grant execute on function public.request_referral_payout(text, text) to authenticated;
