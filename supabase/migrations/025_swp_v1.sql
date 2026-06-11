-- AMOTCX Smart Withdrawal Plan V1.
-- Monthly recurring wallet withdrawals that reuse the existing wallet-funded
-- order architecture.

create table if not exists public.swp_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  amount numeric(18, 2) not null check (amount > 0),
  frequency text not null default 'monthly' check (frequency in ('monthly')),
  execution_day integer not null check (execution_day between 1 and 28),
  payment_method_id uuid references public.payment_methods (id) on delete set null,
  status text not null default 'active' check (status in ('active', 'paused', 'completed', 'cancelled')),
  next_execution_date date not null,
  last_execution_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.swp_execution_logs (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.swp_plans (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  scheduled_for date not null,
  amount numeric(18, 2) not null check (amount > 0),
  usdt_amount numeric(24, 8),
  rate numeric(18, 6),
  payment_method_id uuid references public.payment_methods (id) on delete set null,
  status text not null default 'processing' check (status in ('scheduled', 'processing', 'completed', 'failed', 'skipped')),
  failure_reason text,
  order_id uuid references public.orders (id) on delete set null,
  notification_status jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (plan_id, scheduled_for)
);

create index if not exists swp_plans_user_status_idx
  on public.swp_plans (user_id, status, next_execution_date);

create index if not exists swp_plans_due_idx
  on public.swp_plans (next_execution_date, id)
  where status = 'active';

create index if not exists swp_execution_logs_user_created_idx
  on public.swp_execution_logs (user_id, created_at desc);

create index if not exists swp_execution_logs_plan_created_idx
  on public.swp_execution_logs (plan_id, created_at desc);

create index if not exists swp_execution_logs_status_created_idx
  on public.swp_execution_logs (status, created_at desc);

drop trigger if exists swp_plans_updated_at on public.swp_plans;
create trigger swp_plans_updated_at
  before update on public.swp_plans
  for each row execute function public.set_updated_at();

drop trigger if exists swp_execution_logs_updated_at on public.swp_execution_logs;
create trigger swp_execution_logs_updated_at
  before update on public.swp_execution_logs
  for each row execute function public.set_updated_at();

alter table public.swp_plans enable row level security;
alter table public.swp_execution_logs enable row level security;

drop policy if exists "swp_plans_select_own" on public.swp_plans;
create policy "swp_plans_select_own"
  on public.swp_plans for select
  using (auth.uid() = user_id);

drop policy if exists "swp_plans_insert_own" on public.swp_plans;
create policy "swp_plans_insert_own"
  on public.swp_plans for insert
  with check (
    auth.uid() = user_id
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
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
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
create policy "swp_plans_delete_own"
  on public.swp_plans for delete
  using (auth.uid() = user_id);

drop policy if exists "swp_plans_select_admin" on public.swp_plans;
create policy "swp_plans_select_admin"
  on public.swp_plans for select
  using (exists (select 1 from public.profiles where id = auth.uid() and role = 'admin'));

drop policy if exists "swp_execution_logs_select_own" on public.swp_execution_logs;
create policy "swp_execution_logs_select_own"
  on public.swp_execution_logs for select
  using (auth.uid() = user_id);

drop policy if exists "swp_execution_logs_select_admin" on public.swp_execution_logs;
create policy "swp_execution_logs_select_admin"
  on public.swp_execution_logs for select
  using (exists (select 1 from public.profiles where id = auth.uid() and role = 'admin'));

create or replace function public.next_swp_execution_date(
  input_execution_day integer,
  input_from date default current_date
)
returns date
language plpgsql
stable
set search_path = public
as $$
declare
  safe_day integer := greatest(1, least(28, input_execution_day));
  base_date date := coalesce(input_from, current_date);
  candidate date;
begin
  candidate := make_date(
    extract(year from base_date)::integer,
    extract(month from base_date)::integer,
    safe_day
  );

  if candidate < base_date then
    candidate := make_date(
      extract(year from (base_date + interval '1 month'))::integer,
      extract(month from (base_date + interval '1 month'))::integer,
      safe_day
    );
  end if;

  return candidate;
end;
$$;

create or replace function public.resolve_platform_usdt_inr_rate()
returns numeric
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  config jsonb;
  resolved numeric;
begin
  select value
  into config
  from public.platform_settings
  where key = 'exchange_rate';

  if config is null then
    return 84.25;
  end if;

  if nullif(config->>'usdt_inr', '') is not null then
    resolved := (config->>'usdt_inr')::numeric;
  elsif config->>'mode' = 'custom' and nullif(config->>'custom_rate', '') is not null then
    resolved := (config->>'custom_rate')::numeric;
  else
    resolved :=
      coalesce(nullif(config->>'base_usd_inr', '')::numeric, 83.25) +
      coalesce(nullif(config->>'spread', '')::numeric, 1);
  end if;

  if resolved is null or resolved <= 0 then
    return 84.25;
  end if;

  return round(resolved, 6);
exception
  when others then
    return 84.25;
end;
$$;

create or replace function public.execute_due_swp_plans(input_run_date date default current_date)
returns table (
  log_id uuid,
  plan_id uuid,
  status text,
  order_id uuid,
  message text
)
language plpgsql
security definer
set search_path = public
as $$
declare
  plan_row public.swp_plans%rowtype;
  payment_row public.payment_methods%rowtype;
  balance_row public.wallet_balances%rowtype;
  rate_value numeric(18, 6);
  usdt_value numeric(24, 8);
  new_balance numeric(24, 8);
  new_order public.orders%rowtype;
  payment_mode_value text;
  min_inr numeric(18, 2);
  next_date date;
begin
  for plan_row in
    select *
    from public.swp_plans
    where status = 'active'
      and next_execution_date <= coalesce(input_run_date, current_date)
    order by next_execution_date asc, id asc
    for update skip locked
  loop
    log_id := null;
    plan_id := plan_row.id;
    order_id := null;
    status := 'processing';
    message := 'Processing';

    begin
      insert into public.swp_execution_logs (
        plan_id,
        user_id,
        scheduled_for,
        amount,
        payment_method_id,
        status
      )
      values (
        plan_row.id,
        plan_row.user_id,
        plan_row.next_execution_date,
        plan_row.amount,
        plan_row.payment_method_id,
        'processing'
      )
      on conflict (plan_id, scheduled_for) do nothing
      returning id into log_id;

      if log_id is null then
        select id, order_id
        into log_id, order_id
        from public.swp_execution_logs
        where plan_id = plan_row.id
          and scheduled_for = plan_row.next_execution_date
        limit 1;

        next_date := public.next_swp_execution_date(plan_row.execution_day, coalesce(input_run_date, current_date) + 1);

        update public.swp_plans
        set last_execution_date = coalesce(input_run_date, current_date),
            next_execution_date = next_date
        where id = plan_row.id
          and next_execution_date <= coalesce(input_run_date, current_date);

        status := 'skipped';
        message := 'Execution already exists; schedule advanced';
        return next;
        continue;
      end if;

      select *
      into payment_row
      from public.payment_methods
      where id = plan_row.payment_method_id
        and user_id = plan_row.user_id;

      if not found then
        next_date := public.next_swp_execution_date(plan_row.execution_day, coalesce(input_run_date, current_date) + 1);

        update public.swp_execution_logs
        set status = 'failed',
            failure_reason = 'Payment method unavailable'
        where id = log_id;

        update public.swp_plans
        set last_execution_date = coalesce(input_run_date, current_date),
            next_execution_date = next_date
        where id = plan_row.id;

        status := 'failed';
        message := 'Payment method unavailable';
        return next;
        continue;
      end if;

      payment_mode_value := coalesce(
        payment_row.type,
        case when nullif(payment_row.upi_id, '') is not null then 'upi' else 'bank' end
      );

      min_inr := case when payment_mode_value = 'upi' then 3000 else 10000 end;

      if plan_row.amount < min_inr then
        next_date := public.next_swp_execution_date(plan_row.execution_day, coalesce(input_run_date, current_date) + 1);

        update public.swp_execution_logs
        set status = 'failed',
            failure_reason = 'Amount below payout minimum'
        where id = log_id;

        update public.swp_plans
        set last_execution_date = coalesce(input_run_date, current_date),
            next_execution_date = next_date
        where id = plan_row.id;

        status := 'failed';
        message := 'Amount below payout minimum';
        return next;
        continue;
      end if;

      rate_value := public.resolve_platform_usdt_inr_rate();
      usdt_value := round(plan_row.amount / rate_value, 4);

      if usdt_value <= 0 then
        next_date := public.next_swp_execution_date(plan_row.execution_day, coalesce(input_run_date, current_date) + 1);

        update public.swp_execution_logs
        set status = 'failed',
            rate = rate_value,
            usdt_amount = usdt_value,
            failure_reason = 'Invalid withdrawal amount'
        where id = log_id;

        update public.swp_plans
        set last_execution_date = coalesce(input_run_date, current_date),
            next_execution_date = next_date
        where id = plan_row.id;

        status := 'failed';
        message := 'Invalid withdrawal amount';
        return next;
        continue;
      end if;

      insert into public.wallet_balances (user_id, asset, available_balance)
      values (plan_row.user_id, 'USDT', 0)
      on conflict (user_id, asset) do nothing;

      select *
      into balance_row
      from public.wallet_balances
      where user_id = plan_row.user_id
        and asset = 'USDT'
      for update;

      if balance_row.available_balance < usdt_value then
        next_date := public.next_swp_execution_date(plan_row.execution_day, coalesce(input_run_date, current_date) + 1);

        update public.swp_execution_logs
        set status = 'skipped',
            rate = rate_value,
            usdt_amount = usdt_value,
            failure_reason = 'Insufficient balance'
        where id = log_id;

        update public.swp_plans
        set last_execution_date = coalesce(input_run_date, current_date),
            next_execution_date = next_date
        where id = plan_row.id;

        status := 'skipped';
        message := 'Insufficient balance';
        return next;
        continue;
      end if;

      insert into public.orders (
        user_id,
        usdt_amount,
        inr_amount,
        rate,
        payment_mode,
        network,
        wallet_network,
        transaction_hash,
        screenshot_url,
        payment_snapshot,
        status,
        expires_at,
        admin_notes
      )
      values (
        plan_row.user_id,
        usdt_value,
        plan_row.amount,
        rate_value,
        payment_mode_value,
        'wallet',
        'wallet',
        null,
        null,
        jsonb_build_object(
          'method', payment_mode_value,
          'bank_name', payment_row.bank_name,
          'account_holder', payment_row.account_holder,
          'account_number', payment_row.account_number,
          'ifsc', payment_row.ifsc,
          'upi', payment_row.upi_id,
          'source', 'swp',
          'swp_plan_id', plan_row.id
        ),
        'usdt_received',
        null,
        'Smart Withdrawal Plan'
      )
      returning * into new_order;

      new_balance := balance_row.available_balance - usdt_value;

      update public.wallet_balances
      set available_balance = new_balance
      where id = balance_row.id;

      insert into public.wallet_transactions (
        user_id,
        asset,
        network,
        transaction_type,
        amount,
        balance_after,
        order_id,
        metadata
      )
      values (
        plan_row.user_id,
        'USDT',
        'wallet',
        'order_debit',
        -usdt_value,
        new_balance,
        new_order.id,
        jsonb_build_object(
          'source', 'swp',
          'swp_plan_id', plan_row.id,
          'inr_amount', plan_row.amount,
          'rate', rate_value,
          'payment_mode', payment_mode_value
        )
      );

      next_date := public.next_swp_execution_date(plan_row.execution_day, coalesce(input_run_date, current_date) + 1);

      update public.swp_execution_logs
      set status = 'completed',
          order_id = new_order.id,
          usdt_amount = usdt_value,
          rate = rate_value
      where id = log_id;

      update public.swp_plans
      set last_execution_date = coalesce(input_run_date, current_date),
          next_execution_date = next_date
      where id = plan_row.id;

      order_id := new_order.id;
      status := 'completed';
      message := 'Withdrawal order created';
      return next;
    exception
      when others then
        if log_id is not null then
          update public.swp_execution_logs
          set status = 'failed',
              failure_reason = sqlerrm
          where id = log_id;
        end if;

        status := 'failed';
        message := sqlerrm;
        return next;
    end;
  end loop;
end;
$$;

grant execute on function public.next_swp_execution_date(integer, date) to authenticated;
grant execute on function public.resolve_platform_usdt_inr_rate() to authenticated;
grant execute on function public.execute_due_swp_plans(date) to service_role;
