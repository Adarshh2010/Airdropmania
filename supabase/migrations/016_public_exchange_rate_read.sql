drop policy if exists "platform_settings_select_exchange_rate_public" on public.platform_settings;

create policy "platform_settings_select_exchange_rate_public"
  on public.platform_settings
  for select
  to anon, authenticated
  using (key = 'exchange_rate');
