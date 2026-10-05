-- Persistent scan cursors for the deposit monitor.
--
-- Each row records how far a chain has been scanned for a scope:
--   global:<network>              — the background worker (all users at once)
--   addr:<address_id>:<network>   — on-demand scans for a single user
--
-- With a cursor the scanner only reads blocks it has not seen yet, so a
-- deposit is picked up within one poll interval and is never skipped because
-- it fell outside a fixed "last N blocks" window.

CREATE TABLE IF NOT EXISTS public.deposit_scan_cursors (
  scope TEXT PRIMARY KEY,
  state JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.deposit_scan_cursors ENABLE ROW LEVEL SECURITY;

-- No policies: only the service role (which bypasses RLS) may read or write.
REVOKE ALL ON public.deposit_scan_cursors FROM anon;
REVOKE ALL ON public.deposit_scan_cursors FROM authenticated;
GRANT ALL ON public.deposit_scan_cursors TO service_role;

-- Push balance changes to the wallet page the moment a deposit is credited
-- (by the worker, webhook, cron or another tab). Row-level security still
-- applies, so each user only receives their own rows.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'wallet_balances'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.wallet_balances;
  END IF;
END
$$;
