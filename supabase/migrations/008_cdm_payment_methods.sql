alter table public.payment_methods
  drop constraint if exists payment_methods_type_check,
  add constraint payment_methods_type_check check (type is null or type in ('cdm', 'upi', 'bank'));

create index if not exists payment_methods_user_type_created_idx
  on public.payment_methods (user_id, type, created_at);
