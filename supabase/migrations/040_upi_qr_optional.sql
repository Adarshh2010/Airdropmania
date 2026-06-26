-- Make UPI QR optional: remove the mandatory check from the integrity trigger
-- and update the snapshot matching to not require upi_qr_url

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
    -- upi_qr_url is now OPTIONAL, no longer raising an exception if null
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

-- Update snapshot matching: UPI QR URL match is now optional (only checked if both sides have it)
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
        and btrim(coalesce(input_payment_snapshot->>'upi', '')) <> ''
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
