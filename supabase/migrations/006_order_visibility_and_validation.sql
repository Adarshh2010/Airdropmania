alter table public.orders
  add column if not exists payment_snapshot jsonb,
  add column if not exists completed_at timestamptz,
  add column if not exists rejected_at timestamptz;

alter table public.transactions
  add column if not exists payment_snapshot jsonb,
  add column if not exists completed_at timestamptz,
  add column if not exists rejected_at timestamptz;

create unique index if not exists orders_transaction_hash_unique_idx
  on public.orders (lower(btrim(transaction_hash)))
  where transaction_hash is not null and btrim(transaction_hash) <> '';

create index if not exists orders_updated_at_idx on public.orders (updated_at desc);
create index if not exists orders_completed_at_idx on public.orders (completed_at desc);
create index if not exists orders_rejected_at_idx on public.orders (rejected_at desc);

create or replace function public.set_order_status_timestamps()
returns trigger
language plpgsql
as $$
begin
  if new.status = 'completed' and old.status is distinct from 'completed' then
    new.completed_at = coalesce(new.completed_at, now());
  end if;

  if new.status = 'rejected' and old.status is distinct from 'rejected' then
    new.rejected_at = coalesce(new.rejected_at, now());
  end if;

  return new;
end;
$$;

drop trigger if exists orders_status_timestamps on public.orders;
create trigger orders_status_timestamps
  before update on public.orders
  for each row execute function public.set_order_status_timestamps();

create or replace function public.sync_transaction_from_order()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.transactions (
    order_id,
    user_id,
    amount,
    usdt_amount,
    inr_amount,
    rate,
    payment_mode,
    wallet_network,
    transaction_hash,
    notes,
    status,
    payment_snapshot,
    completed_at,
    rejected_at,
    created_at,
    updated_at
  )
  values (
    new.id,
    new.user_id,
    new.inr_amount,
    new.usdt_amount,
    new.inr_amount,
    new.rate,
    new.payment_mode,
    coalesce(new.network, new.wallet_network),
    new.transaction_hash,
    new.notes,
    new.status,
    new.payment_snapshot,
    new.completed_at,
    new.rejected_at,
    new.created_at,
    new.updated_at
  )
  on conflict (order_id) do update set
    user_id = excluded.user_id,
    amount = excluded.amount,
    usdt_amount = excluded.usdt_amount,
    inr_amount = excluded.inr_amount,
    rate = excluded.rate,
    payment_mode = excluded.payment_mode,
    wallet_network = excluded.wallet_network,
    transaction_hash = excluded.transaction_hash,
    notes = excluded.notes,
    status = excluded.status,
    payment_snapshot = excluded.payment_snapshot,
    completed_at = excluded.completed_at,
    rejected_at = excluded.rejected_at,
    updated_at = excluded.updated_at;

  return new;
end;
$$;
