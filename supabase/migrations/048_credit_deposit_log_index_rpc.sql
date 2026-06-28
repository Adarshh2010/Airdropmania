-- Update credit_detected_deposit to include log_index for uniqueness

CREATE OR REPLACE FUNCTION public.credit_detected_deposit(
  input_address_id UUID,
  input_user_id UUID,
  input_network TEXT,
  input_asset TEXT,
  input_tx_hash TEXT,
  input_amount NUMERIC,
  input_log_index INTEGER DEFAULT 0
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  address_row public.user_deposit_addresses%ROWTYPE;
  inserted_id UUID;
  balance_row public.wallet_balances;
  new_balance NUMERIC;
  expected_address_network TEXT;
  expected_asset TEXT;
BEGIN
  IF input_amount IS NULL OR input_amount <= 0 THEN
    RAISE EXCEPTION 'Deposit amount must be positive.';
  END IF;

  IF btrim(coalesce(input_tx_hash, '')) = '' THEN
    RAISE EXCEPTION 'Transaction hash is required.';
  END IF;

  expected_address_network := CASE input_network
    WHEN 'bep20' THEN 'evm'
    WHEN 'erc20' THEN 'evm'
    WHEN 'base' THEN 'evm'
    WHEN 'trc20' THEN 'trc20'
    WHEN 'sol' THEN 'sol'
    ELSE NULL
  END;

  expected_asset := CASE input_network
    WHEN 'base' THEN 'USDC'
    WHEN 'bep20' THEN 'USDT'
    WHEN 'erc20' THEN 'USDT'
    WHEN 'trc20' THEN 'USDT'
    WHEN 'sol' THEN 'USDT'
    ELSE NULL
  END;

  IF expected_address_network IS NULL OR expected_asset IS NULL THEN
    RAISE EXCEPTION 'Unsupported deposit network.';
  END IF;

  IF upper(btrim(coalesce(input_asset, ''))) <> expected_asset THEN
    RAISE EXCEPTION 'Unexpected deposit asset for network %. Expected %.', input_network, expected_asset;
  END IF;

  SELECT *
  INTO address_row
  FROM public.user_deposit_addresses
  WHERE id = input_address_id
    AND user_id = input_user_id
    AND network = expected_address_network
    AND is_active = true
    AND address IS NOT NULL
    AND address NOT LIKE 'pending_%';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Deposit address does not belong to the credited user.';
  END IF;

  -- 1. Try to insert into detected_deposits. Unique index on (lower(tx_hash), network, log_index)
  -- will prevent duplicates. ON CONFLICT DO NOTHING returns NULL.
  INSERT INTO public.detected_deposits (
    user_deposit_address_id,
    user_id,
    network,
    asset,
    tx_hash,
    amount,
    status,
    credited_at,
    log_index
  )
  VALUES (
    input_address_id,
    input_user_id,
    input_network,
    expected_asset,
    btrim(input_tx_hash),
    input_amount,
    'credited',
    now(),
    COALESCE(input_log_index, 0)
  )
  ON CONFLICT (lower(tx_hash), network, log_index) DO NOTHING
  RETURNING id INTO inserted_id;

  -- If not inserted, this transaction was already processed.
  IF inserted_id IS NULL THEN
    RETURN FALSE;
  END IF;

  -- 2. Ensure wallet_balances row exists
  INSERT INTO public.wallet_balances (user_id, asset, available_balance)
  VALUES (input_user_id, 'USDT', 0)
  ON CONFLICT (user_id, asset) DO NOTHING;

  -- 3. Lock the balance row to block concurrent updates for this user
  SELECT *
  INTO balance_row
  FROM public.wallet_balances
  WHERE user_id = input_user_id AND asset = 'USDT'
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Could not lock wallet balance.';
  END IF;

  -- 4. Calculate new balance and update
  new_balance := balance_row.available_balance + input_amount;

  UPDATE public.wallet_balances
  SET available_balance = new_balance, updated_at = now()
  WHERE id = balance_row.id;

  -- 5. Record transaction history
  INSERT INTO public.wallet_transactions (
    user_id,
    asset,
    network,
    transaction_type,
    amount,
    balance_after,
    tx_hash,
    metadata
  )
  VALUES (
    input_user_id,
    'USDT',
    input_network,
    'deposit',
    input_amount,
    new_balance,
    btrim(input_tx_hash),
    jsonb_build_object(
      'source', 'blockchain_scan',
      'deposited_asset', expected_asset,
      'credited_asset', 'USDT',
      'user_deposit_address_id', input_address_id,
      'log_index', COALESCE(input_log_index, 0)
    )
  );

  RETURN TRUE;
END;
$$;

REVOKE ALL ON FUNCTION public.credit_detected_deposit(UUID, UUID, TEXT, TEXT, TEXT, NUMERIC, INTEGER) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.credit_detected_deposit(UUID, UUID, TEXT, TEXT, TEXT, NUMERIC, INTEGER) FROM anon;
REVOKE ALL ON FUNCTION public.credit_detected_deposit(UUID, UUID, TEXT, TEXT, TEXT, NUMERIC, INTEGER) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.credit_detected_deposit(UUID, UUID, TEXT, TEXT, TEXT, NUMERIC, INTEGER) TO service_role;
