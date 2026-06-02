create extension if not exists "pgcrypto";

alter table public.profiles
  add column if not exists email text,
  add column if not exists full_name text,
  add column if not exists phone text,
  add column if not exists role text not null default 'user',
  add column if not exists created_at timestamptz not null default now(),
  add column if not exists updated_at timestamptz not null default now(),
  add column if not exists referral_code text,
  add column if not exists referred_by uuid references public.profiles (id) on delete set null,
  add column if not exists referral_earnings numeric(18, 2) not null default 0,
  add column if not exists referral_claimed numeric(18, 2) not null default 0,
  add column if not exists total_referrals integer not null default 0;

create unique index if not exists profiles_referral_code_key
  on public.profiles (referral_code)
  where referral_code is not null;

create index if not exists profiles_referred_by_idx
  on public.profiles (referred_by);

create or replace function public.generate_referral_code()
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  candidate text;
  attempts integer := 0;
begin
  loop
    candidate := 'AMX' || upper(substr(encode(gen_random_bytes(4), 'hex'), 1, 6));
    attempts := attempts + 1;

    exit when not exists (
      select 1
      from public.profiles
      where referral_code = candidate
    );

    if attempts >= 25 then
      candidate := 'AMX' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10));
      exit;
    end if;
  end loop;

  return candidate;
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
    new.referral_code := upper(regexp_replace(btrim(new.referral_code), '[^A-Z0-9]', '', 'g'));
  end if;

  return new;
end;
$$;

drop trigger if exists profiles_referral_code_before_insert on public.profiles;
create trigger profiles_referral_code_before_insert
  before insert on public.profiles
  for each row execute function public.ensure_profile_referral_code();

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
  ref_code := nullif(
    upper(regexp_replace(btrim(coalesce(new.raw_user_meta_data->>'referral_code', '')), '[^A-Z0-9]', '', 'g')),
    ''
  );

  if ref_code is not null then
    select id into referrer
    from public.profiles
    where referral_code = ref_code
    limit 1;
  end if;

  begin
    perform set_config('amotcx.referral_internal_update', 'on', true);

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
  exception
    when others then
      raise warning 'Profile creation failed for auth user %, continuing signup: %', new.id, sqlerrm;
  end;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
