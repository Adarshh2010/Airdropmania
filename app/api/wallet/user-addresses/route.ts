import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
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
      if (process.env.NODE_ENV === 'development') {
        console.warn('[wallet:addresses] RPC failed, falling back to local derivation for development:', rpcError.message)
        const derivationIndex = uuidToDerivationIndex(user.id)
        
        addressRows = [
          {
            id: 'mock-evm',
            user_id: user.id,
            network: 'evm',
            address: `pending_${derivationIndex}_evm`,
            derivation_index: derivationIndex,
            is_active: true,
            created_at: new Date().toISOString()
          },
          {
            id: 'mock-trc20',
            user_id: user.id,
            network: 'trc20',
            address: `pending_${derivationIndex}_trc20`,
            derivation_index: derivationIndex,
            is_active: true,
            created_at: new Date().toISOString()
          },
          {
            id: 'mock-sol',
            user_id: user.id,
            network: 'sol',
            address: `pending_${derivationIndex}_sol`,
            derivation_index: derivationIndex,
            is_active: true,
            created_at: new Date().toISOString()
          }
        ]
      } else {
        console.error('[wallet:addresses] RPC failed', {
          user: hashForLog(user.id),
          error: rpcError.message,
        })
        return jsonError('Could not load deposit addresses.', 500)
      }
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
        const { createOptionalServiceClient } = await import('@/lib/supabase/admin')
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
