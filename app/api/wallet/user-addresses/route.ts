import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createOptionalServiceClient } from '@/lib/supabase/admin'
import { jsonError, hashForLog } from '@/lib/security/api'
import { deriveAllAddresses } from '@/lib/wallet/hd-wallet'
import type { WalletDepositNetwork } from '@/lib/db/wallet'

type UserDepositAddressRow = {
  id: string
  user_id: string
  network: 'evm' | 'trc20' | 'sol'
  address: string
  derivation_index: number
  is_active: boolean
  created_at: string
}

type NetworkAddressInfo = {
  network: WalletDepositNetwork
  address: string
  asset: string
}

const NETWORK_ASSET_MAP: Record<WalletDepositNetwork, string> = {
  bep20: 'USDT',
  erc20: 'USDT',
  base: 'USDC',
  trc20: 'USDT',
  sol: 'USDT',
}

const DEPOSIT_NETWORKS: Array<UserDepositAddressRow['network']> = ['evm', 'trc20', 'sol']

function uuidToDerivationIndex(uuid: string): number {
  let hash = 0
  for (let i = 0; i < uuid.length; i++) {
    const char = uuid.charCodeAt(i)
    hash = (hash << 5) - hash + char
    hash = hash & hash // Convert to 32bit integer
  }
  return Math.abs(hash) % 2147483648
}

function deriveAddressForRow(row: UserDepositAddressRow) {
  const derived = deriveAllAddresses(row.derivation_index)
  return derived[row.network]
}

function buildAddressRow(
  userId: string,
  network: UserDepositAddressRow['network'],
  derivationIndex: number,
): Omit<UserDepositAddressRow, 'id' | 'created_at'> {
  const derived = deriveAllAddresses(derivationIndex)
  return {
    user_id: userId,
    network,
    address: derived[network],
    derivation_index: derivationIndex,
    is_active: true,
  }
}

async function getOrCreateAddressRowsWithServiceRole(userId: string) {
  const adminSupabase = createOptionalServiceClient()
  if (!adminSupabase) {
    throw new Error('SUPABASE_SERVICE_ROLE_KEY is required to create deposit addresses.')
  }

  const { data: existingRows, error: selectError } = await adminSupabase
    .from('user_deposit_addresses')
    .select('id, user_id, network, address, derivation_index, is_active, created_at')
    .eq('user_id', userId)
    .eq('is_active', true)

  if (selectError) {
    throw new Error(selectError.message)
  }

  const rows = ((existingRows ?? []) as UserDepositAddressRow[]).filter((row) =>
    DEPOSIT_NETWORKS.includes(row.network),
  )

  const derivationIndex =
    rows.find((row) => Number.isInteger(row.derivation_index))?.derivation_index ??
    uuidToDerivationIndex(userId)

  for (const network of DEPOSIT_NETWORKS) {
    const current = rows.find((row) => row.network === network)
    const desired = buildAddressRow(userId, network, derivationIndex)

    if (current) {
      if (current.address.startsWith('pending_')) {
        const { data: updated, error: updateError } = await adminSupabase
          .from('user_deposit_addresses')
          .update({
            address: desired.address,
            derivation_index: derivationIndex,
            is_active: true,
          })
          .eq('id', current.id)
          .select('id, user_id, network, address, derivation_index, is_active, created_at')
          .single()

        if (updateError) {
          throw new Error(updateError.message)
        }

        Object.assign(current, updated)
      }
      continue
    }

    const { data: inserted, error: insertError } = await adminSupabase
      .from('user_deposit_addresses')
      .insert(desired)
      .select('id, user_id, network, address, derivation_index, is_active, created_at')
      .single()

    if (insertError) {
      const { data: retryRows, error: retryError } = await adminSupabase
        .from('user_deposit_addresses')
        .select('id, user_id, network, address, derivation_index, is_active, created_at')
        .eq('user_id', userId)
        .eq('network', network)
        .eq('is_active', true)

      if (retryError || !retryRows?.length) {
        throw new Error(insertError.message)
      }

      rows.push(retryRows[0] as UserDepositAddressRow)
    } else if (inserted) {
      rows.push(inserted as UserDepositAddressRow)
    }
  }

  return rows
}

/**
 * GET /api/wallet/user-addresses
 *
 * Returns the authenticated user's unique deposit addresses (one per network).
 * If addresses don't exist yet, they are created on the fly using HD derivation.
 */
export async function GET() {
  const supabase = await createClient()
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError || !user) {
    return jsonError('Unauthorized', 401)
  }

  try {
    // Step 1: Get or create placeholder rows (assigns derivation index atomically)
    const { data: rows, error: rpcError } = await supabase
      .rpc('get_or_create_user_deposit_addresses', {
        target_user_id: user.id,
      })

    let addressRows: UserDepositAddressRow[] = []

    if (rpcError) {
      console.warn('[wallet:addresses] RPC failed, using service-role fallback', {
        user: hashForLog(user.id),
        error: rpcError.message,
      })
      addressRows = await getOrCreateAddressRowsWithServiceRole(user.id)
    } else {
      addressRows = (rows ?? []) as UserDepositAddressRow[]
    }

    if (!addressRows.length) {
      return jsonError('Could not create deposit addresses.', 500)
    }

    // Step 2: If any address is still a placeholder, derive the real addresses
    const needsDerivation = addressRows.some((row) => row.address.startsWith('pending_'))

    if (needsDerivation) {
      console.info('[wallet:addresses] deriving HD addresses', {
        user: hashForLog(user.id),
        indexes: addressRows.map((row) => ({
          network: row.network,
          index: row.derivation_index,
        })),
      })

      const isMock = addressRows.some((row) => row.id.startsWith('mock-'))

      if (!isMock) {
        // Update each placeholder with the real address using service role
        // We need to use a direct update since RLS might block updates
        const adminSupabase = createOptionalServiceClient()

        if (!adminSupabase) {
          if (process.env.NODE_ENV === 'development') {
            console.warn('[wallet:addresses] service role client not available in development, returning derived addresses directly')
            for (const row of addressRows) {
              const realAddress = deriveAddressForRow(row)
              if (row.address.startsWith('pending_') && realAddress) {
                row.address = realAddress
              }
            }
          } else {
            console.error('[wallet:addresses] service role client not available')
            return jsonError('Could not derive deposit addresses.', 500)
          }
        } else {
          for (const row of addressRows) {
            const realAddress = deriveAddressForRow(row)
            if (row.address.startsWith('pending_') && realAddress) {
              const { error: updateError } = await adminSupabase
                .from('user_deposit_addresses')
                .update({ address: realAddress })
                .eq('id', row.id)

              if (updateError) {
                console.error('[wallet:addresses] failed to update address', {
                  user: hashForLog(user.id),
                  network: row.network,
                  error: updateError.message,
                })
                return jsonError('Could not derive deposit addresses.', 500)
              }
              row.address = realAddress
            }
          }
        }
      } else {
        // Just assign derived addresses directly for mock rows
        for (const row of addressRows) {
          const realAddress = deriveAddressForRow(row)
          if (realAddress) {
            row.address = realAddress
          }
        }
      }
    }


    // Step 3: Build the response — map network groups to display networks
    const evmAddress = addressRows.find((r) => r.network === 'evm')?.address ?? ''
    const tronAddress = addressRows.find((r) => r.network === 'trc20')?.address ?? ''
    const solAddress = addressRows.find((r) => r.network === 'sol')?.address ?? ''

    const addresses: Record<WalletDepositNetwork, NetworkAddressInfo> = {
      bep20: { network: 'bep20', address: evmAddress, asset: NETWORK_ASSET_MAP.bep20 },
      erc20: { network: 'erc20', address: evmAddress, asset: NETWORK_ASSET_MAP.erc20 },
      base:  { network: 'base',  address: evmAddress, asset: NETWORK_ASSET_MAP.base },
      trc20: { network: 'trc20', address: tronAddress, asset: NETWORK_ASSET_MAP.trc20 },
      sol:   { network: 'sol',   address: solAddress, asset: NETWORK_ASSET_MAP.sol },
    }

    return NextResponse.json({ addresses })
  } catch (error) {
    console.error('[wallet:addresses] unexpected error', {
      user: hashForLog(user.id),
      error: error instanceof Error ? error.message : 'Unknown error',
    })
    return jsonError('Could not load deposit addresses.', 500)
  }
}
