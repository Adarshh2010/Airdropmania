-- Migration 039_treasury_sweeps.sql
-- Manual Treasury Sweeps logging and concurrency locking

CREATE TABLE IF NOT EXISTS public.treasury_sweeps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id UUID NOT NULL REFERENCES public.profiles(id),
  user_id UUID NOT NULL REFERENCES public.profiles(id),
  wallet_address TEXT NOT NULL,
  network TEXT NOT NULL CHECK (network IN ('trc20', 'bep20', 'erc20', 'base', 'sol')),
  token TEXT NOT NULL CHECK (token IN ('USDT', 'USDC')),
  amount NUMERIC(24, 8) NOT NULL CHECK (amount > 0),
  gas_fee NUMERIC(24, 8) NOT NULL CHECK (gas_fee >= 0),
  treasury_address TEXT NOT NULL,
  tx_hash TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'failed')),
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Fast lookup indexes
CREATE INDEX IF NOT EXISTS treasury_sweeps_user_idx ON public.treasury_sweeps(user_id);
CREATE INDEX IF NOT EXISTS treasury_sweeps_created_at_idx ON public.treasury_sweeps(created_at DESC);

-- Unique index for pending status to prevent concurrent sweep operations on the same address/network
CREATE UNIQUE INDEX IF NOT EXISTS treasury_sweeps_pending_idx
ON public.treasury_sweeps (wallet_address, network)
WHERE status = 'pending';

-- Trigger function to enforce immutability:
-- 1. Nobody (including admin) can delete a sweep log.
-- 2. Once a sweep is marked 'completed' or 'failed', it can never be modified.
CREATE OR REPLACE FUNCTION public.check_treasury_sweep_immutability()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'Deletion of treasury sweep logs is not allowed';
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF OLD.status IN ('completed', 'failed') THEN
      RAISE EXCEPTION 'Cannot update a completed or failed treasury sweep log';
    END IF;
  END IF;

  -- Auto update updated_at on change
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS enforce_treasury_sweeps_immutability ON public.treasury_sweeps;
CREATE TRIGGER enforce_treasury_sweeps_immutability
BEFORE UPDATE OR DELETE ON public.treasury_sweeps
FOR EACH ROW EXECUTE FUNCTION public.check_treasury_sweep_immutability();

-- Enable Row Level Security (RLS)
ALTER TABLE public.treasury_sweeps ENABLE ROW LEVEL SECURITY;

-- Admins policy: Full read, write, and update permissions
DROP POLICY IF EXISTS "treasury_sweeps_admin_all" ON public.treasury_sweeps;
CREATE POLICY "treasury_sweeps_admin_all"
  ON public.treasury_sweeps
  FOR ALL
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin'))
  WITH CHECK (EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin'));
