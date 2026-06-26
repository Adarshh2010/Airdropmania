-- Add RPC function to handle crediting of detected deposits atomically.
-- This uses SELECT ... FOR UPDATE row-level locking to prevent race conditions
-- when multiple deposits are detected and credited concurrently.

CREATE OR REPLACE FUNCTION public.credit_detected_deposit(
  input_address_id UUID,
  input_user_id UUID,
  input_network TEXT,
  input_asset TEXT,
  input_tx_hash TEXT,
  input_amount NUMERIC
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  inserted_id UUID;
  balance_row public.wallet_balances;
  new_balance NUMERIC;
BEGIN
  -- 1. Try to insert into detected_deposits. Unique index on (lower(tx_hash), network)
  -- will prevent duplicates. ON CONFLICT DO NOTHING returns NULL.
  INSERT INTO public.detected_deposits (
    user_deposit_address_id,
    user_id,
    network,
    asset,
    tx_hash,
    amount,
    status,
    credited_at
  )
  VALUES (
    input_address_id,
    input_user_id,
    input_network,
    input_asset,
    input_tx_hash,
    input_amount,
    'credited',
    now()
  )
  ON CONFLICT (lower(tx_hash), network) DO NOTHING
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
    input_tx_hash,
    jsonb_build_object(
      'source', 'blockchain_scan',
      'deposited_asset', input_asset,
      'credited_asset', 'USDT'
    )
  );

  RETURN TRUE;
END;
$$;

-- Grant permissions
GRANT EXECUTE ON FUNCTION public.credit_detected_deposit(UUID, UUID, TEXT, TEXT, TEXT, NUMERIC) TO authenticated;
GRANT EXECUTE ON FUNCTION public.credit_detected_deposit(UUID, UUID, TEXT, TEXT, TEXT, NUMERIC) TO service_role;
