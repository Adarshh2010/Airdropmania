-- Keep instant wallet deposits reproducible across environments.
--
-- The API verifies the on-chain receipt before this RPC is called. This
-- function is still responsible for financial atomicity: one verified deposit
-- request, one ledger row, and one balance update in the same transaction.

CREATE UNIQUE INDEX IF NOT EXISTS deposit_requests_tx_hash_network_unique_idx
  ON public.deposit_requests (lower(tx_hash), network);

CREATE OR REPLACE FUNCTION public.credit_wallet_deposit(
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
  current_user_id := auth.uid();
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
  INTO deposit_row
  FROM public.deposit_requests
  WHERE network = normalized_network
    AND lower(tx_hash) = lower(normalized_tx_hash);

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
  INTO balance_row
  FROM public.wallet_balances
  WHERE user_id = current_user_id AND asset = 'USDT'
  FOR UPDATE;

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

REVOKE ALL ON FUNCTION public.credit_wallet_deposit(TEXT, TEXT, TEXT, NUMERIC, JSONB) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.credit_wallet_deposit(TEXT, TEXT, TEXT, NUMERIC, JSONB) FROM anon;
GRANT EXECUTE ON FUNCTION public.credit_wallet_deposit(TEXT, TEXT, TEXT, NUMERIC, JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION public.credit_wallet_deposit(TEXT, TEXT, TEXT, NUMERIC, JSONB) TO service_role;
