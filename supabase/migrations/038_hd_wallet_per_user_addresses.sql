-- HD Wallet: Per-user deposit addresses
-- Each user gets a unique deposit address per network group (evm, trc20, sol)
-- derived from a single HD master key using BIP-44 derivation paths.

-- -----------------------------------------------------------------------
-- Per-user derived deposit addresses
-- -----------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.user_deposit_addresses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  network TEXT NOT NULL CHECK (network IN ('evm', 'trc20', 'sol')),
  address TEXT NOT NULL,
  derivation_index INTEGER NOT NULL CHECK (derivation_index >= 0),
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),

  -- Each user gets one address per network group
  UNIQUE(user_id, network),
  -- Each address must be unique per network
  UNIQUE(network, address),
  -- Each derivation index must be unique per network (prevent collisions)
  UNIQUE(derivation_index, network)
);

-- Fast lookup by address (for deposit detection)
CREATE INDEX IF NOT EXISTS user_deposit_addresses_address_idx
  ON public.user_deposit_addresses (lower(address));

-- Fast lookup by user
CREATE INDEX IF NOT EXISTS user_deposit_addresses_user_idx
  ON public.user_deposit_addresses (user_id);

-- -----------------------------------------------------------------------
-- Detected deposits (auto-detected incoming transfers)
-- -----------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.detected_deposits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_deposit_address_id UUID NOT NULL REFERENCES public.user_deposit_addresses(id),
  user_id UUID NOT NULL REFERENCES public.profiles(id),
  network TEXT NOT NULL,
  asset TEXT NOT NULL DEFAULT 'USDT',
  tx_hash TEXT NOT NULL,
  amount NUMERIC(24, 8) NOT NULL CHECK (amount > 0),
  status TEXT NOT NULL DEFAULT 'credited' CHECK (status IN ('credited', 'failed')),
  detected_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  credited_at TIMESTAMPTZ
);

-- Prevent double-crediting the same TX
CREATE UNIQUE INDEX IF NOT EXISTS detected_deposits_tx_hash_network_idx
  ON public.detected_deposits (lower(tx_hash), network);

CREATE INDEX IF NOT EXISTS detected_deposits_user_idx
  ON public.detected_deposits (user_id, detected_at DESC);

-- -----------------------------------------------------------------------
-- Sequence for derivation index assignment
-- -----------------------------------------------------------------------

CREATE SEQUENCE IF NOT EXISTS public.hd_wallet_derivation_index_seq START 0 MINVALUE 0;

-- -----------------------------------------------------------------------
-- RPC: Assign deposit addresses for a user
-- Returns the user's addresses (creates them if they don't exist)
-- -----------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.get_or_create_user_deposit_addresses(
  target_user_id UUID
)
RETURNS SETOF public.user_deposit_addresses
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  address_count INTEGER;
  next_index INTEGER;
BEGIN
  -- Check if addresses already exist
  SELECT count(*)::integer INTO address_count
  FROM public.user_deposit_addresses
  WHERE user_id = target_user_id;

  -- If user already has addresses, just return them
  IF address_count >= 3 THEN
    RETURN QUERY
      SELECT * FROM public.user_deposit_addresses
      WHERE user_id = target_user_id
      ORDER BY network;
    RETURN;
  END IF;

  -- Assign the next derivation index atomically
  next_index := nextval('public.hd_wallet_derivation_index_seq');

  -- Insert placeholder rows (addresses will be computed by the app server)
  -- We use 'pending' as placeholder address — the API will update them
  INSERT INTO public.user_deposit_addresses (user_id, network, address, derivation_index)
  VALUES
    (target_user_id, 'evm', 'pending_' || next_index || '_evm', next_index),
    (target_user_id, 'trc20', 'pending_' || next_index || '_trc20', next_index),
    (target_user_id, 'sol', 'pending_' || next_index || '_sol', next_index)
  ON CONFLICT (user_id, network) DO NOTHING;

  RETURN QUERY
    SELECT * FROM public.user_deposit_addresses
    WHERE user_id = target_user_id
    ORDER BY network;
END;
$$;

-- -----------------------------------------------------------------------
-- Row Level Security
-- -----------------------------------------------------------------------

ALTER TABLE public.user_deposit_addresses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.detected_deposits ENABLE ROW LEVEL SECURITY;

-- Users can see their own deposit addresses
DROP POLICY IF EXISTS "user_deposit_addresses_select_own" ON public.user_deposit_addresses;
CREATE POLICY "user_deposit_addresses_select_own"
  ON public.user_deposit_addresses FOR SELECT
  USING (auth.uid() = user_id);

-- Admins can see all deposit addresses
DROP POLICY IF EXISTS "user_deposit_addresses_select_admin" ON public.user_deposit_addresses;
CREATE POLICY "user_deposit_addresses_select_admin"
  ON public.user_deposit_addresses FOR SELECT
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin'));

-- Users can see their own detected deposits
DROP POLICY IF EXISTS "detected_deposits_select_own" ON public.detected_deposits;
CREATE POLICY "detected_deposits_select_own"
  ON public.detected_deposits FOR SELECT
  USING (auth.uid() = user_id);

-- Admins can see all detected deposits
DROP POLICY IF EXISTS "detected_deposits_select_admin" ON public.detected_deposits;
CREATE POLICY "detected_deposits_select_admin"
  ON public.detected_deposits FOR SELECT
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin'));

-- Grant execute to authenticated users
GRANT EXECUTE ON FUNCTION public.get_or_create_user_deposit_addresses(UUID) TO authenticated;
