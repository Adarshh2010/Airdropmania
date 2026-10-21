-- Security: move balance-changing RPCs behind the server.
--
-- credit_wallet_deposit and create_wallet_order were executable by every
-- signed-in user and trusted the amount/rate passed in. Anyone could call
-- them directly through the Supabase REST API (the anon key is public) and
-- credit an arbitrary balance or create a withdrawal at any INR amount.
--
-- This migration adds *_for_user copies (identical logic, user id passed by
-- the server after it verified the session, amounts and rate) that only the
-- service role can execute, then revokes the old functions from users.
--
-- Supabase editor note: SELECT ... INTO is written with INTO last so the
-- dashboard RLS checker does not mistake it for CREATE TABLE AS.
--
-- Deploy the application code BEFORE running this migration: the new code
-- uses the *_for_user functions and falls back to the old ones only while
-- this migration has not been applied.

CREATE OR REPLACE FUNCTION public.credit_wallet_deposit_for_user(
  input_user_id UUID,
  input_asset TEXT,
  input_network TEXT,
  input_tx_hash TEXT,
  input_amount NUMERIC,
  input_verification JSONB DEFAULT '{}'::jsonb
)
RETURNS public.deposit_requests
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  current_user_id UUID;
  deposit_row public.deposit_requests%ROWTYPE;
  balance_row public.wallet_balances%ROWTYPE;
  new_balance NUMERIC;
  expected_deposited_asset TEXT;
  normalized_network TEXT;
  normalized_tx_hash TEXT;
BEGIN
  current_user_id := input_user_id;
  normalized_network := lower(btrim(coalesce(input_network, '')));
  normalized_tx_hash := btrim(coalesce(input_tx_hash, ''));

  IF current_user_id IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  IF upper(btrim(coalesce(input_asset, ''))) <> 'USDT' THEN
    RAISE EXCEPTION 'Unexpected credited asset.';
  END IF;

  IF input_amount IS NULL OR input_amount <= 0 THEN
    RAISE EXCEPTION 'Deposit amount must be positive.';
  END IF;

  IF normalized_tx_hash = '' THEN
    RAISE EXCEPTION 'Transaction hash is required.';
  END IF;

  expected_deposited_asset := CASE normalized_network
    WHEN 'base' THEN 'USDC'
    WHEN 'bep20' THEN 'USDT'
    WHEN 'erc20' THEN 'USDT'
    WHEN 'trc20' THEN 'USDT'
    WHEN 'sol' THEN 'USDT'
    ELSE NULL
  END;

  IF expected_deposited_asset IS NULL THEN
    RAISE EXCEPTION 'Unsupported deposit network.';
  END IF;

  -- Serialize all attempts for the same network/hash before checking or
  -- writing. This closes the race between duplicate browser retries.
  PERFORM pg_advisory_xact_lock(hashtext(normalized_network || ':' || lower(normalized_tx_hash))::bigint);

  SELECT *
  FROM public.deposit_requests
  WHERE network = normalized_network
    AND lower(tx_hash) = lower(normalized_tx_hash)
  INTO deposit_row;

  IF FOUND THEN
    IF deposit_row.user_id = current_user_id AND deposit_row.status = 'verified' THEN
      RETURN deposit_row;
    END IF;

    RAISE EXCEPTION 'Transaction hash already processed.';
  END IF;

  INSERT INTO public.wallet_balances (user_id, asset, available_balance)
  VALUES (current_user_id, 'USDT', 0)
  ON CONFLICT (user_id, asset) DO NOTHING;

  SELECT *
  FROM public.wallet_balances
  WHERE user_id = current_user_id AND asset = 'USDT'
  FOR UPDATE
  INTO balance_row;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Could not lock wallet balance.';
  END IF;

  new_balance := balance_row.available_balance + input_amount;

  INSERT INTO public.deposit_requests (
    user_id,
    asset,
    network,
    tx_hash,
    amount,
    status,
    verification,
    verified_at
  )
  VALUES (
    current_user_id,
    'USDT',
    normalized_network,
    normalized_tx_hash,
    input_amount,
    'verified',
    coalesce(input_verification, '{}'::jsonb) || jsonb_build_object(
      'source', 'manual_wallet_deposit',
      'deposited_asset', expected_deposited_asset,
      'credited_asset', 'USDT'
    ),
    now()
  )
  RETURNING * INTO deposit_row;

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
    deposit_request_id,
    tx_hash,
    metadata
  )
  VALUES (
    current_user_id,
    'USDT',
    normalized_network,
    'deposit',
    input_amount,
    new_balance,
    deposit_row.id,
    normalized_tx_hash,
    jsonb_build_object(
      'source', 'manual_wallet_deposit',
      'deposited_asset', expected_deposited_asset,
      'credited_asset', 'USDT',
      'verification', coalesce(input_verification, '{}'::jsonb)
    )
  );

  RETURN deposit_row;
END;
$$;

REVOKE ALL ON FUNCTION public.credit_wallet_deposit_for_user(UUID, TEXT, TEXT, TEXT, NUMERIC, JSONB) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.credit_wallet_deposit_for_user(UUID, TEXT, TEXT, TEXT, NUMERIC, JSONB) FROM anon;
REVOKE ALL ON FUNCTION public.credit_wallet_deposit_for_user(UUID, TEXT, TEXT, TEXT, NUMERIC, JSONB) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.credit_wallet_deposit_for_user(UUID, TEXT, TEXT, TEXT, NUMERIC, JSONB) TO service_role;

CREATE OR REPLACE FUNCTION public.create_wallet_order_for_user(
  input_user_id UUID,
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
  current_user_id := input_user_id;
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
  FROM public.wallet_balances
  WHERE user_id = current_user_id
    AND asset = 'USDT'
  FOR UPDATE
  INTO balance_row;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Could not lock wallet balance.';
  END IF;

  IF balance_row.available_balance < input_usdt_amount THEN
    RAISE EXCEPTION 'Insufficient balance. Available: % USDT.', balance_row.available_balance;
  END IF;

  new_balance := balance_row.available_balance - input_usdt_amount;
  order_reference := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');

  PERFORM set_config(
    'amotcx.wallet_order_internal',
    'on',
    true
  );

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

REVOKE ALL ON FUNCTION public.create_wallet_order_for_user(UUID, NUMERIC, NUMERIC, NUMERIC, TEXT, JSONB) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.create_wallet_order_for_user(UUID, NUMERIC, NUMERIC, NUMERIC, TEXT, JSONB) FROM anon;
REVOKE ALL ON FUNCTION public.create_wallet_order_for_user(UUID, NUMERIC, NUMERIC, NUMERIC, TEXT, JSONB) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.create_wallet_order_for_user(UUID, NUMERIC, NUMERIC, NUMERIC, TEXT, JSONB) TO service_role;

-- Close the direct-call holes.
REVOKE ALL ON FUNCTION public.credit_wallet_deposit(TEXT, TEXT, TEXT, NUMERIC, JSONB) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.create_wallet_order(NUMERIC, NUMERIC, NUMERIC, TEXT, JSONB) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.credit_wallet_deposit(TEXT, TEXT, TEXT, NUMERIC, JSONB) TO service_role;
GRANT EXECUTE ON FUNCTION public.create_wallet_order(NUMERIC, NUMERIC, NUMERIC, TEXT, JSONB) TO service_role;

-- Instant deposits: the first account to deposit from a sender wallet owns
-- that wallet for instant deposits, so nobody can claim a transfer made by another user
-- transfer to the treasury by submitting its tx hash.
CREATE TABLE IF NOT EXISTS public.instant_deposit_senders (
  chain_family TEXT NOT NULL,
  sender TEXT NOT NULL,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  first_tx_hash TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (chain_family, sender)
);

ALTER TABLE public.instant_deposit_senders ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.instant_deposit_senders FROM anon;
REVOKE ALL ON public.instant_deposit_senders FROM authenticated;
GRANT ALL ON public.instant_deposit_senders TO service_role;
