drop policy if exists "profiles_select_referred_users" on public.profiles;

create policy "profiles_select_referred_users"
  on public.profiles for select
  to authenticated
  using (referred_by = auth.uid());
