create table if not exists public.recurring_withdrawals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  amount numeric(18, 6) not null check (amount > 0),
  frequency text not null check (frequency in ('weekly', 'monthly')),
  execution_day integer not null check (execution_day between 1 and 31),
  payout_method uuid references public.payment_methods (id) on delete set null,
  status text not null default 'inactive' check (status in ('inactive', 'active', 'paused', 'cancelled')),
  next_execution timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists recurring_withdrawals_user_status_idx
  on public.recurring_withdrawals (user_id, status);

create index if not exists recurring_withdrawals_next_execution_idx
  on public.recurring_withdrawals (next_execution)
  where status = 'active' and next_execution is not null;

drop trigger if exists recurring_withdrawals_updated_at on public.recurring_withdrawals;
create trigger recurring_withdrawals_updated_at
  before update on public.recurring_withdrawals
  for each row execute function public.set_updated_at();

alter table public.recurring_withdrawals enable row level security;

drop policy if exists "recurring_withdrawals_select_own" on public.recurring_withdrawals;
create policy "recurring_withdrawals_select_own"
  on public.recurring_withdrawals for select
  using (auth.uid() = user_id);

drop policy if exists "recurring_withdrawals_insert_own" on public.recurring_withdrawals;
create policy "recurring_withdrawals_insert_own"
  on public.recurring_withdrawals for insert
  with check (auth.uid() = user_id);

drop policy if exists "recurring_withdrawals_update_own" on public.recurring_withdrawals;
create policy "recurring_withdrawals_update_own"
  on public.recurring_withdrawals for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "recurring_withdrawals_delete_own" on public.recurring_withdrawals;
create policy "recurring_withdrawals_delete_own"
  on public.recurring_withdrawals for delete
  using (auth.uid() = user_id);

drop policy if exists "recurring_withdrawals_select_admin" on public.recurring_withdrawals;
create policy "recurring_withdrawals_select_admin"
  on public.recurring_withdrawals for select
  using (public.is_admin());
