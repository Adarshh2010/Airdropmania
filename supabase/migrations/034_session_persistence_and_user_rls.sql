-- Keep user data isolated while referral summaries continue through the
-- authenticated security-definer RPC rather than cross-profile SELECT access.

alter table public.profiles enable row level security;
alter table public.payment_methods enable row level security;
alter table public.orders enable row level security;
alter table public.transactions enable row level security;
alter table public.wallet_balances enable row level security;
alter table public.wallet_transactions enable row level security;
alter table public.deposit_requests enable row level security;
alter table public.referral_rewards enable row level security;
alter table public.referral_payout_requests enable row level security;
alter table public.swp_plans enable row level security;
alter table public.swp_execution_logs enable row level security;
alter table public.user_active_sessions enable row level security;
alter table public.auth_session_audit_logs enable row level security;

drop policy if exists "profiles_select_referred_users" on public.profiles;

drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
  on public.profiles for select
  to authenticated
  using (auth.uid() = id);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
  on public.profiles for insert
  to authenticated
  with check (auth.uid() = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

drop policy if exists "payment_methods_select_own" on public.payment_methods;
create policy "payment_methods_select_own"
  on public.payment_methods for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "payment_methods_insert_own" on public.payment_methods;
create policy "payment_methods_insert_own"
  on public.payment_methods for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "payment_methods_update_own" on public.payment_methods;
create policy "payment_methods_update_own"
  on public.payment_methods for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "payment_methods_delete_own" on public.payment_methods;
create policy "payment_methods_delete_own"
  on public.payment_methods for delete
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "orders_select_own" on public.orders;
create policy "orders_select_own"
  on public.orders for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "orders_insert_own" on public.orders;
create policy "orders_insert_own"
  on public.orders for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "transactions_select_own" on public.transactions;
create policy "transactions_select_own"
  on public.transactions for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "wallet_balances_select_own" on public.wallet_balances;
create policy "wallet_balances_select_own"
  on public.wallet_balances for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "wallet_transactions_select_own" on public.wallet_transactions;
create policy "wallet_transactions_select_own"
  on public.wallet_transactions for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "deposit_requests_select_own" on public.deposit_requests;
create policy "deposit_requests_select_own"
  on public.deposit_requests for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "referral_rewards_select_own" on public.referral_rewards;
create policy "referral_rewards_select_own"
  on public.referral_rewards for select
  to authenticated
  using (auth.uid() = referrer_id);

drop policy if exists "referral_payout_requests_select_own" on public.referral_payout_requests;
create policy "referral_payout_requests_select_own"
  on public.referral_payout_requests for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "swp_plans_select_own" on public.swp_plans;
create policy "swp_plans_select_own"
  on public.swp_plans for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "swp_execution_logs_select_own" on public.swp_execution_logs;
create policy "swp_execution_logs_select_own"
  on public.swp_execution_logs for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "user_active_sessions_select_own" on public.user_active_sessions;
create policy "user_active_sessions_select_own"
  on public.user_active_sessions for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "auth_session_audit_logs_select_own" on public.auth_session_audit_logs;
create policy "auth_session_audit_logs_select_own"
  on public.auth_session_audit_logs for select
  to authenticated
  using (auth.uid() = user_id);

revoke all on function public.get_referral_dashboard() from public, anon;
grant execute on function public.get_referral_dashboard() to authenticated;
