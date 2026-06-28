-- Wallet-funded withdrawals are internal AMOTCX wallet orders. Production
-- schemas that predate wallet withdrawals may still reject the "wallet"
-- network marker, which prevents CDM, bank, and UPI wallet orders from being
-- created after the user reaches the final confirmation step.

DO $$
DECLARE
  constraint_row RECORD;
BEGIN
  FOR constraint_row IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'public.orders'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) ILIKE '%network%'
      AND (
        pg_get_constraintdef(oid) ILIKE '%trc20%'
        OR pg_get_constraintdef(oid) ILIKE '%bep20%'
        OR pg_get_constraintdef(oid) ILIKE '%erc20%'
        OR pg_get_constraintdef(oid) ILIKE '%base%'
        OR pg_get_constraintdef(oid) ILIKE '%sol%'
        OR pg_get_constraintdef(oid) ILIKE '%wallet%'
      )
  LOOP
    EXECUTE format('ALTER TABLE public.orders DROP CONSTRAINT %I', constraint_row.conname);
  END LOOP;

  ALTER TABLE public.orders
    DROP CONSTRAINT IF EXISTS orders_network_check;

  ALTER TABLE public.orders
    ADD CONSTRAINT orders_network_check
    CHECK (network IN ('trc20', 'bep20', 'erc20', 'base', 'sol', 'wallet'));
END;
$$;
