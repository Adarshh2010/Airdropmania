create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'admin'
  );
$$;

create table if not exists public.platform_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.platform_settings enable row level security;

insert into public.platform_settings (key, value)
values (
  'exchange_rate',
  '{"mode":"default","custom_rate":95.25,"base_usd_inr":83.25,"spread":1,"usdt_inr":96.25}'::jsonb
)
on conflict (key) do nothing;

insert into public.platform_settings (key, value)
values (
  'wallets',
  '{"trc20":"TNh3BcwDfRPSvR9QSrApXqkVHWcEgqimCF","bep20":"0xb02d8dab9a25e116a87b0b3c579d30be93c61d42","erc20":"0xb02d8dab9a25e116a87b0b3c579d30be93c61d42"}'::jsonb
)
on conflict (key) do nothing;

drop policy if exists "platform_settings_select_authenticated" on public.platform_settings;
create policy "platform_settings_select_authenticated"
  on public.platform_settings for select
  to authenticated
  using (true);

drop policy if exists "platform_settings_update_admin" on public.platform_settings;
create policy "platform_settings_update_admin"
  on public.platform_settings for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "platform_settings_insert_admin" on public.platform_settings;
create policy "platform_settings_insert_admin"
  on public.platform_settings for insert
  to authenticated
  with check (public.is_admin());

drop policy if exists "kyc_admin_read" on storage.objects;
create policy "kyc_admin_read"
on storage.objects for select
to authenticated
using (
  bucket_id = 'kyc-documents'
  and public.is_admin()
);
