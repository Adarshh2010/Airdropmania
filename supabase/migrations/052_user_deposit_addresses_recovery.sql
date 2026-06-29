-- Recovery migration for production deposit address storage.
-- The deposit scanner depends on this table. Keep this migration additive and
-- idempotent so it is safe for databases that already have the objects.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS public.user_deposit_addresses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  network TEXT NOT NULL CHECK (network IN ('evm', 'trc20', 'sol')),
  address TEXT NOT NULL,
  derivation_index INTEGER NOT NULL CHECK (derivation_index >= 0),
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.user_deposit_addresses
  ADD COLUMN IF NOT EXISTS id UUID DEFAULT gen_random_uuid(),
  ADD COLUMN IF NOT EXISTS user_id UUID,
  ADD COLUMN IF NOT EXISTS network TEXT,
  ADD COLUMN IF NOT EXISTS address TEXT,
  ADD COLUMN IF NOT EXISTS derivation_index INTEGER,
  ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

CREATE UNIQUE INDEX IF NOT EXISTS user_deposit_addresses_user_network_active_idx
  ON public.user_deposit_addresses (user_id, network)
  WHERE is_active = true;

CREATE INDEX IF NOT EXISTS user_deposit_addresses_address_idx
  ON public.user_deposit_addresses (lower(address))
  WHERE is_active = true;

ALTER TABLE public.user_deposit_addresses ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can read own deposit addresses" ON public.user_deposit_addresses;
CREATE POLICY "Users can read own deposit addresses"
  ON public.user_deposit_addresses
  FOR SELECT
  USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.set_user_deposit_addresses_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS user_deposit_addresses_set_updated_at ON public.user_deposit_addresses;
CREATE TRIGGER user_deposit_addresses_set_updated_at
  BEFORE UPDATE ON public.user_deposit_addresses
  FOR EACH ROW
  EXECUTE FUNCTION public.set_user_deposit_addresses_updated_at();

DROP FUNCTION IF EXISTS public.get_or_create_user_deposit_addresses(UUID);

CREATE OR REPLACE FUNCTION public.get_or_create_user_deposit_addresses(target_user_id UUID)
RETURNS TABLE (
  id UUID,
  user_id UUID,
  network TEXT,
  address TEXT,
  derivation_index INTEGER,
  is_active BOOLEAN,
  created_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  target_index INTEGER;
  network_name TEXT;
BEGIN
  IF auth.uid() IS DISTINCT FROM target_user_id THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  SELECT uda.derivation_index
    INTO target_index
  FROM public.user_deposit_addresses uda
  WHERE uda.user_id = target_user_id
    AND uda.is_active = true
  ORDER BY uda.created_at ASC
  LIMIT 1;

  IF target_index IS NULL THEN
    target_index := ('x' || substr(md5(target_user_id::text), 1, 8))::bit(32)::integer;
    IF target_index < 0 THEN
      target_index := target_index * -1;
    END IF;
  END IF;

  FOREACH network_name IN ARRAY ARRAY['evm', 'trc20', 'sol']
  LOOP
    INSERT INTO public.user_deposit_addresses (
      user_id,
      network,
      address,
      derivation_index,
      is_active
    )
    VALUES (
      target_user_id,
      network_name,
      'pending_' || target_index::text || '_' || network_name,
      target_index,
      true
    )
    ON CONFLICT DO NOTHING;
  END LOOP;

  RETURN QUERY
  SELECT
    uda.id,
    uda.user_id,
    uda.network,
    uda.address,
    uda.derivation_index,
    uda.is_active,
    uda.created_at
  FROM public.user_deposit_addresses uda
  WHERE uda.user_id = target_user_id
    AND uda.is_active = true
  ORDER BY uda.network ASC;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_or_create_user_deposit_addresses(UUID) TO authenticated;
