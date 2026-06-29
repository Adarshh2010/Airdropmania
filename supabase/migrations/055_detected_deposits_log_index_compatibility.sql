-- Production compatibility for the log-index-aware credit_detected_deposit RPC.
--
-- Production evidence shows public.detected_deposits is missing log_index while
-- migration 048's credit_detected_deposit function inserts and conflicts on it.
-- This preserves existing rows by backfilling the new NOT NULL column with 0,
-- then ensures the required unique index exists.

ALTER TABLE public.detected_deposits
  ADD COLUMN IF NOT EXISTS log_index INTEGER NOT NULL DEFAULT 0;

DO $$
DECLARE
  index_row RECORD;
BEGIN
  FOR index_row IN
    SELECT c.relname
    FROM pg_index i
    JOIN pg_class c ON c.oid = i.indexrelid
    WHERE i.indrelid = 'public.detected_deposits'::regclass
      AND i.indisunique = true
      AND i.indisprimary = false
      AND pg_get_indexdef(i.indexrelid) ILIKE '%tx_hash%'
      AND pg_get_indexdef(i.indexrelid) ILIKE '%network%'
      AND pg_get_indexdef(i.indexrelid) NOT ILIKE '%log_index%'
  LOOP
    EXECUTE format('DROP INDEX IF EXISTS public.%I', index_row.relname);
  END LOOP;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS detected_deposits_tx_hash_network_log_index_idx
  ON public.detected_deposits (lower(tx_hash), network, log_index);
