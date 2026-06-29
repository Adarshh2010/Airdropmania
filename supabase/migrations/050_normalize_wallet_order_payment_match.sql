-- Keep wallet withdrawals compatible with historical payout-method rows.
--
-- Security remains strict: the selected payout method must still belong to the
-- authenticated user and match the submitted payout snapshot. This only
-- normalizes old aliases and account-number whitespace before comparison.

CREATE OR REPLACE FUNCTION public.order_payment_snapshot_matches_method(
  input_user_id uuid,
  input_payment_mode text,
  input_payment_snapshot jsonb
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  normalized_mode text := lower(btrim(coalesce(input_payment_mode, '')));
  snapshot_method text;
  snapshot_account_number text;
BEGIN
  normalized_mode := CASE
    WHEN normalized_mode IN ('cash', 'cash_deposit', 'cashdeposit', 'cash deposit', 'cash deposit (cdm)') THEN 'cdm'
    WHEN normalized_mode IN ('bank_transfer', 'banktransfer', 'bank transfer') THEN 'bank'
    ELSE normalized_mode
  END;

  IF input_payment_snapshot IS NULL OR jsonb_typeof(input_payment_snapshot) <> 'object' THEN
    RETURN false;
  END IF;

  snapshot_method := lower(btrim(coalesce(input_payment_snapshot->>'method', '')));
  snapshot_method := CASE
    WHEN snapshot_method IN ('cash', 'cash_deposit', 'cashdeposit', 'cash deposit', 'cash deposit (cdm)') THEN 'cdm'
    WHEN snapshot_method IN ('bank_transfer', 'banktransfer', 'bank transfer') THEN 'bank'
    ELSE snapshot_method
  END;
  snapshot_account_number := regexp_replace(coalesce(input_payment_snapshot->>'account_number', ''), '\s+', '', 'g');

  IF normalized_mode NOT IN ('cdm', 'upi', 'bank') THEN
    RETURN false;
  END IF;

  IF snapshot_method <> normalized_mode THEN
    RETURN false;
  END IF;

  IF normalized_mode = 'upi' THEN
    RETURN EXISTS (
      SELECT 1
      FROM public.payment_methods pm
      WHERE pm.user_id = input_user_id
        AND lower(btrim(coalesce(pm.type, 'upi'))) = 'upi'
        AND lower(btrim(coalesce(pm.upi_id, ''))) =
            lower(btrim(coalesce(input_payment_snapshot->>'upi', '')))
        AND btrim(coalesce(input_payment_snapshot->>'upi', '')) <> ''
    );
  END IF;

  RETURN EXISTS (
    SELECT 1
    FROM public.payment_methods pm
    WHERE pm.user_id = input_user_id
      AND (
        CASE
          WHEN lower(btrim(coalesce(pm.type, normalized_mode))) IN ('cash', 'cash_deposit', 'cashdeposit', 'cash deposit', 'cash deposit (cdm)') THEN 'cdm'
          WHEN lower(btrim(coalesce(pm.type, normalized_mode))) IN ('bank_transfer', 'banktransfer', 'bank transfer') THEN 'bank'
          ELSE lower(btrim(coalesce(pm.type, normalized_mode)))
        END
      ) = normalized_mode
      AND lower(btrim(coalesce(pm.bank_name, ''))) =
          lower(btrim(coalesce(input_payment_snapshot->>'bank_name', '')))
      AND regexp_replace(coalesce(pm.account_number, ''), '\s+', '', 'g') =
          snapshot_account_number
      AND lower(btrim(coalesce(pm.account_holder, ''))) =
          lower(btrim(coalesce(input_payment_snapshot->>'account_holder', '')))
      AND (
        normalized_mode = 'cdm'
        OR lower(btrim(coalesce(pm.ifsc, ''))) =
           lower(btrim(coalesce(input_payment_snapshot->>'ifsc', '')))
      )
      AND snapshot_account_number <> ''
  );
END;
$$;
