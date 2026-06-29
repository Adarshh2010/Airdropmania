-- Create wallet-funded withdrawal orders atomically.
--
-- The web checkout calls this RPC after client-side validation. The database
-- still owns the financial mutation: lock the user's USDT wallet balance,
-- verify payout details, insert the order, debit the balance, and write the
-- wallet ledger row in one transaction.

DROP FUNCTION IF EXISTS public.create_wallet_order(NUMERIC, NUMERIC, NUMERIC, TEXT, JSONB);

CREATE FUNCTION public.create_wallet_order(
  input_usdt_amount NUMERIC,
  input_inr_amount NUMERIC,
  input_rate NUMERIC,
  input_payment_mode TEXT,
  input_payment_snapshot JSONB
)
RETURNS public.orders
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  current_user_id UUID;
  normalized_payment_mode TEXT;
  balance_row public.wallet_balances%ROWTYPE;
  order_row public.orders%ROWTYPE;
  new_balance NUMERIC;
  order_reference TEXT;
BEGIN
  current_user_id := auth.uid();
  normalized_payment_mode := lower(btrim(coalesce(input_payment_mode, '')));

  IF current_user_id IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  IF input_usdt_amount IS NULL OR input_usdt_amount <= 0 THEN
    RAISE EXCEPTION 'Enter a valid USDT amount.';
  END IF;

  IF input_inr_amount IS NULL OR input_inr_amount <= 0 OR input_rate IS NULL OR input_rate <= 0 THEN
    RAISE EXCEPTION 'Enter a valid order amount.';
  END IF;

  IF normalized_payment_mode NOT IN ('cdm', 'upi', 'bank') THEN
    RAISE EXCEPTION 'Select a valid payment method before submitting.';
  END IF;

  IF normalized_payment_mode = 'upi' AND input_inr_amount < 3000 THEN
    RAISE EXCEPTION 'Minimum UPI order is INR 3,000.';
  END IF;

  IF normalized_payment_mode IN ('cdm', 'bank') AND input_inr_amount < 10000 THEN
    RAISE EXCEPTION 'Minimum INR 10,000 required.';
  END IF;

  IF NOT public.order_payment_snapshot_matches_method(
    current_user_id,
    normalized_payment_mode,
    input_payment_snapshot
  ) THEN
    RAISE EXCEPTION 'Invalid payment details. Select the payout method again.';
  END IF;

  INSERT INTO public.wallet_balances (user_id, asset, available_balance)
  VALUES (current_user_id, 'USDT', 0)
  ON CONFLICT (user_id, asset) DO NOTHING;

  SELECT *
  INTO balance_row
  FROM public.wallet_balances
  WHERE user_id = current_user_id
    AND asset = 'USDT'
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Could not lock wallet balance.';
  END IF;

  IF balance_row.available_balance < input_usdt_amount THEN
    RAISE EXCEPTION 'Insufficient balance. Available: % USDT.', balance_row.available_balance;
  END IF;

  new_balance := balance_row.available_balance - input_usdt_amount;
  order_reference := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');

  INSERT INTO public.orders (
    user_id,
    network,
    usdt_amount,
    inr_amount,
    rate,
    payment_mode,
    transaction_hash,
    screenshot_url,
    status,
    expires_at,
    payment_snapshot
  )
  VALUES (
    current_user_id,
    'wallet',
    input_usdt_amount,
    input_inr_amount,
    input_rate,
    normalized_payment_mode,
    order_reference,
    NULL,
    'usdt_received',
    now() + interval '15 minutes',
    input_payment_snapshot
  )
  RETURNING * INTO order_row;

  UPDATE public.wallet_balances
  SET available_balance = new_balance,
      updated_at = now()
  WHERE id = balance_row.id;

  INSERT INTO public.wallet_transactions (
    user_id,
    asset,
    network,
    transaction_type,
    amount,
    balance_after,
    order_id,
    tx_hash,
    metadata
  )
  VALUES (
    current_user_id,
    'USDT',
    'wallet',
    'order_debit',
    -input_usdt_amount,
    new_balance,
    order_row.id,
    order_reference,
    jsonb_build_object(
      'source', 'wallet_order',
      'payment_mode', normalized_payment_mode,
      'inr_amount', input_inr_amount,
      'rate', input_rate
    )
  );

  RETURN order_row;
END;
$$;

REVOKE ALL ON FUNCTION public.create_wallet_order(NUMERIC, NUMERIC, NUMERIC, TEXT, JSONB) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.create_wallet_order(NUMERIC, NUMERIC, NUMERIC, TEXT, JSONB) FROM anon;
GRANT EXECUTE ON FUNCTION public.create_wallet_order(NUMERIC, NUMERIC, NUMERIC, TEXT, JSONB) TO authenticated;
