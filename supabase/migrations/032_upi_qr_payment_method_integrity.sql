alter table public.payment_methods
  add column if not exists upi_qr_url text;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'payment-method-qrs',
  'payment-method-qrs',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update set
  public = true,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "payment_method_qrs_upload_own" on storage.objects;
create policy "payment_method_qrs_upload_own"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'payment-method-qrs'
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists "payment_method_qrs_update_own" on storage.objects;
create policy "payment_method_qrs_update_own"
on storage.objects for update
to authenticated
using (
  bucket_id = 'payment-method-qrs'
  and (storage.foldername(name))[1] = auth.uid()::text
)
with check (
  bucket_id = 'payment-method-qrs'
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists "payment_method_qrs_delete_own" on storage.objects;
create policy "payment_method_qrs_delete_own"
on storage.objects for delete
to authenticated
using (
  bucket_id = 'payment-method-qrs'
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists "payment_method_qrs_read_public" on storage.objects;
create policy "payment_method_qrs_read_public"
on storage.objects for select
to public
using (bucket_id = 'payment-method-qrs');

create or replace function public.protect_payment_method_integrity()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  normalized_type text := lower(btrim(coalesce(new.type, 'bank')));
begin
  if auth.uid() is not null and new.user_id <> auth.uid() and not public.is_admin() then
    raise exception 'payment method user mismatch';
  end if;

  if normalized_type not in ('cdm', 'upi', 'bank') then
    raise exception 'invalid payment method type';
  end if;

  new.type := normalized_type;
  new.bank_name := nullif(btrim(coalesce(new.bank_name, '')), '');
  new.account_number := nullif(regexp_replace(coalesce(new.account_number, ''), '\s+', '', 'g'), '');
  new.ifsc := upper(nullif(btrim(coalesce(new.ifsc, '')), ''));
  new.upi_id := lower(nullif(btrim(coalesce(new.upi_id, '')), ''));
  new.account_holder := nullif(btrim(coalesce(new.account_holder, '')), '');
  new.upi_qr_url := nullif(btrim(coalesce(new.upi_qr_url, '')), '');

  if normalized_type = 'upi' then
    if new.upi_id is null then
      raise exception 'enter UPI ID';
    end if;
    if new.account_holder is null then
      raise exception 'enter account holder name';
    end if;
    if new.upi_qr_url is null then
      raise exception 'upload UPI QR';
    end if;
    new.bank_name := null;
    new.account_number := null;
    new.ifsc := null;
    return new;
  end if;

  if new.bank_name is null then
    raise exception 'enter bank name';
  end if;
  if new.account_number is null then
    raise exception 'enter account number';
  end if;
  if new.account_number !~ '^[0-9]+$' then
    raise exception 'account number must contain digits only';
  end if;
  if new.account_holder is null then
    raise exception 'enter account holder name';
  end if;

  if normalized_type = 'bank' and new.ifsc is null then
    raise exception 'enter IFSC code';
  end if;

  if normalized_type = 'cdm' then
    new.ifsc := null;
  end if;

  new.upi_id := null;
  new.upi_qr_url := null;
  return new;
end;
$$;

drop trigger if exists payment_methods_integrity_guard on public.payment_methods;
create trigger payment_methods_integrity_guard
  before insert or update on public.payment_methods
  for each row
  execute function public.protect_payment_method_integrity();

create or replace function public.order_payment_snapshot_matches_method(
  input_user_id uuid,
  input_payment_mode text,
  input_payment_snapshot jsonb
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  normalized_mode text := lower(btrim(coalesce(input_payment_mode, '')));
begin
  if input_payment_snapshot is null or jsonb_typeof(input_payment_snapshot) <> 'object' then
    return false;
  end if;

  if normalized_mode not in ('cdm', 'upi', 'bank') then
    return false;
  end if;

  if lower(btrim(coalesce(input_payment_snapshot->>'method', ''))) <> normalized_mode then
    return false;
  end if;

  if normalized_mode = 'upi' then
    return exists (
      select 1
      from public.payment_methods pm
      where pm.user_id = input_user_id
        and coalesce(pm.type, 'upi') = 'upi'
        and lower(btrim(coalesce(pm.upi_id, ''))) =
            lower(btrim(coalesce(input_payment_snapshot->>'upi', '')))
        and btrim(coalesce(pm.upi_qr_url, '')) =
            btrim(coalesce(input_payment_snapshot->>'upi_qr_url', ''))
        and btrim(coalesce(input_payment_snapshot->>'upi', '')) <> ''
        and btrim(coalesce(input_payment_snapshot->>'upi_qr_url', '')) <> ''
    );
  end if;

  return exists (
    select 1
    from public.payment_methods pm
    where pm.user_id = input_user_id
      and coalesce(pm.type, normalized_mode) = normalized_mode
      and lower(btrim(coalesce(pm.bank_name, ''))) =
          lower(btrim(coalesce(input_payment_snapshot->>'bank_name', '')))
      and btrim(coalesce(pm.account_number, '')) =
          btrim(coalesce(input_payment_snapshot->>'account_number', ''))
      and lower(btrim(coalesce(pm.account_holder, ''))) =
          lower(btrim(coalesce(input_payment_snapshot->>'account_holder', '')))
      and (
        normalized_mode = 'cdm'
        or lower(btrim(coalesce(pm.ifsc, ''))) =
           lower(btrim(coalesce(input_payment_snapshot->>'ifsc', '')))
      )
      and btrim(coalesce(input_payment_snapshot->>'account_number', '')) <> ''
  );
end;
$$;
