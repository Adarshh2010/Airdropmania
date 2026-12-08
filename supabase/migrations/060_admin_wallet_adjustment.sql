-- 060: Admin wallet adjustments (add or deduct funds for any user).
--
-- One atomic function: locks the user's USDT balance row, applies a signed
-- amount, refuses to go below zero, and writes an 'admin_adjustment' ledger
-- row with the admin's note and id. Callable only by the service role, so it
-- is reachable solely through the admin-checked API route.

CREATE OR REPLACE FUNCTION public.admin_adjust_wallet_balance(
  input_user_id UUID,
  input_amount NUMERIC,
  input_note TEXT,
  input_admin_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  balance_row public.wallet_balances%ROWTYPE;
  new_balance NUMERIC;
  clean_note TEXT;
  tx_row public.wallet_transactions%ROWTYPE;
BEGIN
  clean_note := left(btrim(coalesce(input_note, '')), 500);

  IF input_user_id IS NULL OR input_admin_id IS NULL THEN
    RAISE EXCEPTION 'User and admin are required.';
  END IF;

  IF input_amount IS NULL OR input_amount = 0 THEN
    RAISE EXCEPTION 'Amount must not be zero.';
  END IF;

  IF abs(input_amount) > 1000000 THEN
    RAISE EXCEPTION 'Amount is too large.';
  END IF;

  IF clean_note = '' THEN
    RAISE EXCEPTION 'A note is required.';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = input_admin_id AND role = 'admin') THEN
    RAISE EXCEPTION 'Admin access required.';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = input_user_id) THEN
    RAISE EXCEPTION 'User not found.';
  END IF;

  INSERT INTO public.wallet_balances (user_id, asset, available_balance)
  VALUES (input_user_id, 'USDT', 0)
  ON CONFLICT (user_id, asset) DO NOTHING;

  SELECT *
  FROM public.wallet_balances
  WHERE user_id = input_user_id AND asset = 'USDT'
  FOR UPDATE
  INTO balance_row;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Could not lock wallet balance.';
  END IF;

  new_balance := balance_row.available_balance + input_amount;

  IF new_balance < 0 THEN
    RAISE EXCEPTION 'Deduction is larger than the available balance (%).', balance_row.available_balance;
  END IF;

  UPDATE public.wallet_balances
  SET available_balance = new_balance, updated_at = now()
  WHERE id = balance_row.id;

  INSERT INTO public.wallet_transactions (
    user_id,
    asset,
    network,
    transaction_type,
    amount,
    balance_after,
    metadata
  )
  VALUES (
    input_user_id,
    'USDT',
    'wallet',
    'admin_adjustment',
    input_amount,
    new_balance,
    jsonb_build_object(
      'source', 'admin_adjustment',
      'note', clean_note,
      'admin_id', input_admin_id,
      'previous_balance', balance_row.available_balance
    )
  )
  RETURNING * INTO tx_row;

  RETURN jsonb_build_object(
    'transaction_id', tx_row.id,
    'previous_balance', balance_row.available_balance,
    'balance', new_balance,
    'amount', input_amount,
    'created_at', tx_row.created_at
  );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_adjust_wallet_balance(UUID, NUMERIC, TEXT, UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_adjust_wallet_balance(UUID, NUMERIC, TEXT, UUID) FROM anon;
REVOKE ALL ON FUNCTION public.admin_adjust_wallet_balance(UUID, NUMERIC, TEXT, UUID) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.admin_adjust_wallet_balance(UUID, NUMERIC, TEXT, UUID) TO service_role;
