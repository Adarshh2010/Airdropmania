-- Drop restrictive constraints for wallet orders and payment modes
DO $$
DECLARE
  constraint_row RECORD;
BEGIN
  -- Orders table constraints
  FOR constraint_row IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'public.orders'::regclass
      AND contype = 'c'
      AND (
        pg_get_constraintdef(oid) ILIKE '%payment_mode%'
        OR pg_get_constraintdef(oid) ILIKE '%status%'
        OR pg_get_constraintdef(oid) ILIKE '%transaction_hash%'
        OR pg_get_constraintdef(oid) ILIKE '%network%'
      )
  LOOP
    EXECUTE format('ALTER TABLE public.orders DROP CONSTRAINT %I', constraint_row.conname);
  END LOOP;

  -- Re-add orders constraints safely
  ALTER TABLE public.orders
    ADD CONSTRAINT orders_network_check
    CHECK (network IN ('trc20', 'bep20', 'erc20', 'base', 'sol', 'wallet'));

  ALTER TABLE public.orders
    ADD CONSTRAINT orders_payment_mode_check
    CHECK (payment_mode IN ('cdm', 'upi', 'bank'));

  ALTER TABLE public.orders
    ADD CONSTRAINT orders_status_check
    CHECK (status IN ('draft', 'awaiting_verification', 'usdt_received', 'inr_sent', 'completed', 'refund_support', 'rejected', 'expired'));

  -- Wallet transactions constraints
  FOR constraint_row IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'public.wallet_transactions'::regclass
      AND contype = 'c'
      AND (
        pg_get_constraintdef(oid) ILIKE '%network%'
        OR pg_get_constraintdef(oid) ILIKE '%transaction_type%'
      )
  LOOP
    EXECUTE format('ALTER TABLE public.wallet_transactions DROP CONSTRAINT %I', constraint_row.conname);
  END LOOP;

  ALTER TABLE public.wallet_transactions
    ADD CONSTRAINT wallet_transactions_network_check
    CHECK (network IS NULL OR network IN ('trc20', 'bep20', 'erc20', 'base', 'sol', 'wallet'));

  ALTER TABLE public.wallet_transactions
    ADD CONSTRAINT wallet_transactions_type_check
    CHECK (transaction_type IN ('deposit', 'order_debit', 'order_refund', 'admin_adjustment'));

END;
$$;

-- Ensure transaction_hash can be null
ALTER TABLE public.orders ALTER COLUMN transaction_hash DROP NOT NULL;

