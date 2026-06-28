-- Add log_index to detected_deposits to support multiple transfers in one tx
ALTER TABLE public.detected_deposits ADD COLUMN IF NOT EXISTS log_index INTEGER NOT NULL DEFAULT 0;

DO $$
DECLARE
  idx record;
BEGIN
  FOR idx IN
    SELECT c.relname
    FROM pg_index i
    JOIN pg_class c ON c.oid = i.indexrelid
    JOIN pg_class t ON t.oid = i.indrelid
    WHERE t.relname = 'detected_deposits' 
      AND i.indisunique = true 
      AND i.indisprimary = false
  LOOP
    EXECUTE 'DROP INDEX IF EXISTS public.' || quote_ident(idx.relname);
  END LOOP;
END $$;

CREATE UNIQUE INDEX detected_deposits_tx_hash_network_log_index_idx 
ON public.detected_deposits (lower(tx_hash), network, log_index);

