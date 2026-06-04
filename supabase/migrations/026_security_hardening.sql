-- AMOTCX security hardening.
-- Keep user SWP management intact while preventing client-side audit deletion
-- and system-only status forgery.

drop policy if exists "swp_plans_insert_own" on public.swp_plans;
create policy "swp_plans_insert_own"
  on public.swp_plans for insert
  with check (
    auth.uid() = user_id
    and frequency = 'monthly'
    and status = 'active'
    and amount > 0
    and execution_day between 1 and 28
    and payment_method_id is not null
    and exists (
      select 1
      from public.payment_methods
      where id = payment_method_id
        and user_id = auth.uid()
    )
  );

drop policy if exists "swp_plans_update_own" on public.swp_plans;
create policy "swp_plans_update_own"
  on public.swp_plans for update
  using (
    auth.uid() = user_id
    and status in ('active', 'paused', 'cancelled')
  )
  with check (
    auth.uid() = user_id
    and frequency = 'monthly'
    and status in ('active', 'paused', 'cancelled')
    and amount > 0
    and execution_day between 1 and 28
    and (
      payment_method_id is null
      or exists (
        select 1
        from public.payment_methods
        where id = payment_method_id
          and user_id = auth.uid()
      )
    )
  );

drop policy if exists "swp_plans_delete_own" on public.swp_plans;

revoke delete on public.swp_plans from authenticated;
revoke insert, update, delete on public.swp_execution_logs from authenticated;
