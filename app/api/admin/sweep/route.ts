import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createOptionalServiceClient } from '@/lib/supabase/admin'
import { jsonError } from '@/lib/security/api'
import { SweepService, type SweepNetwork } from '@/lib/wallet/sweep-service'

async function mapWithConcurrencyLimit<T, R>(
  items: T[],
  limit: number,
  worker: (item: T) => Promise<R>,
) {
  const results = new Array<R>(items.length)
  let nextIndex = 0
  const safeLimit = Number.isInteger(limit) && limit > 0 ? limit : 4
  const workerCount = Math.min(safeLimit, items.length)

  await Promise.all(
    Array.from({ length: workerCount }, async () => {
      while (nextIndex < items.length) {
        const index = nextIndex
        nextIndex += 1
        results[index] = await worker(items[index])
      }
    }),
  )

  return results
}

export async function GET() {
  const supabase = await createClient()

  // 1. Authenticate caller and ensure admin role
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError || !user) {
    return jsonError('Unauthorized', 401)
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single()

  if (profile?.role !== 'admin') {
    return jsonError('Forbidden', 403)
  }

  const adminSupabase = createOptionalServiceClient()
  if (!adminSupabase) {
    return jsonError('Service role not configured.', 500)
  }

  try {
    // 2. Fetch all active user deposit addresses
    const { data: addresses, error: addrError } = await adminSupabase
      .from('user_deposit_addresses')
      .select('id, user_id, network, address, derivation_index, is_active, profiles(email, full_name)')
      .eq('is_active', true)
      .not('address', 'like', 'pending_%')

    if (addrError) {
      return jsonError(`Failed to fetch deposit addresses: ${addrError.message}`, 500)
    }

    // Latest sweep and last deposit for every wallet in two queries, instead
    // of two queries per wallet per network.
    const addressList = Array.from(new Set((addresses || []).map((row) => row.address)))
    const addressIds = (addresses || []).map((row) => row.id)
    const [sweepsRes, depositsRes] = await Promise.all([
      addressList.length
        ? adminSupabase
            .from('treasury_sweeps')
            .select('wallet_address, network, status, tx_hash, error_message, updated_at, created_at')
            .in('wallet_address', addressList)
            .order('created_at', { ascending: false })
            .limit(10000)
        : Promise.resolve({ data: [] as Array<Record<string, unknown>> }),
      addressIds.length
        ? adminSupabase
            .from('detected_deposits')
            .select('user_deposit_address_id, network, amount, credited_at, detected_at')
            .in('user_deposit_address_id', addressIds)
            .order('detected_at', { ascending: false })
            .limit(10000)
        : Promise.resolve({ data: [] as Array<Record<string, unknown>> }),
    ])
    const latestSweepByKey = new Map<string, { status: string; tx_hash: string | null; error_message: string | null; updated_at: string | null }>()
    for (const row of (sweepsRes.data ?? []) as Array<Record<string, any>>) {
      const key = `${row.wallet_address}|${row.network}`
      if (!latestSweepByKey.has(key)) latestSweepByKey.set(key, row as any)
    }
    const lastDepositByKey = new Map<string, { amount: number; credited_at: string | null }>()
    for (const row of (depositsRes.data ?? []) as Array<Record<string, any>>) {
      const key = `${row.user_deposit_address_id}|${row.network}`
      if (!lastDepositByKey.has(key)) lastDepositByKey.set(key, row as any)
    }

    const tasks: Array<() => Promise<any>> = []

    for (const row of addresses || []) {
      const p = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles
      const userLite = {
        id: row.user_id,
        email: p?.email || '',
        fullName: p?.full_name || 'User',
      }

      if (row.network === 'evm') {
        const evmNetworks: SweepNetwork[] = ['bep20', 'erc20', 'base']
        for (const net of evmNetworks) {
          tasks.push(
            async () => {
              try {
                const state = await SweepService.fetchSubWalletState(net, row.address)

                // Fetch latest sweep log status
                const latestSweep = latestSweepByKey.get(`${row.address}|${net}`) ?? null

                // Fetch latest verified/credited deposit
                const lastDeposit = lastDepositByKey.get(`${row.id}|${net}`) ?? null

                return {
                  id: `${row.id}_${net}`,
                  addressId: row.id,
                  user: userLite,
                  walletAddress: row.address,
                  network: net,
                  token: state.token,
                  balance: state.balance,
                  nativeBalance: state.nativeBalance,
                  nativeAsset: state.nativeAsset,
                  gasFeeEstimate: state.gasFeeEstimate,
                  isNativeBalanceSufficient: state.isNativeBalanceSufficient,
                  treasuryAddress: state.treasuryAddress,
                  derivationIndex: row.derivation_index,
                  lastDeposit: lastDeposit
                    ? {
                        amount: Number(lastDeposit.amount),
                        date: lastDeposit.credited_at,
                      }
                    : null,
                  sweepStatus: latestSweep?.status || 'not_started',
                  sweepTxHash: latestSweep?.tx_hash || null,
                  sweepError: latestSweep?.error_message || null,
                  sweepUpdatedAt: latestSweep?.updated_at || null,
                }
              } catch (err) {
                return {
                  id: `${row.id}_${net}`,
                  addressId: row.id,
                  user: userLite,
                  walletAddress: row.address,
                  network: net,
                  token: net === 'base' ? 'USDC' : 'USDT',
                  balance: 0,
                  nativeBalance: 0,
                  nativeAsset: net === 'bep20' ? 'BNB' : 'ETH',
                  gasFeeEstimate: 0,
                  isNativeBalanceSufficient: false,
                  treasuryAddress: '',
                  derivationIndex: row.derivation_index,
                  lastDeposit: null,
                  sweepStatus: 'failed',
                  sweepTxHash: null,
                  sweepError: err instanceof Error ? err.message : 'Query failed',
                  sweepUpdatedAt: new Date().toISOString(),
                }
              }
            }
          )
        }
      } else if (row.network === 'trc20') {
        tasks.push(
          async () => {
            try {
              const state = await SweepService.fetchSubWalletState('trc20', row.address)

              const latestSweep = latestSweepByKey.get(`${row.address}|${'trc20'}`) ?? null

              const lastDeposit = lastDepositByKey.get(`${row.id}|${'trc20'}`) ?? null

              return {
                id: `${row.id}_trc20`,
                addressId: row.id,
                user: userLite,
                walletAddress: row.address,
                network: 'trc20',
                token: state.token,
                balance: state.balance,
                nativeBalance: state.nativeBalance,
                nativeAsset: state.nativeAsset,
                gasFeeEstimate: state.gasFeeEstimate,
                isNativeBalanceSufficient: state.isNativeBalanceSufficient,
                treasuryAddress: state.treasuryAddress,
                derivationIndex: row.derivation_index,
                lastDeposit: lastDeposit
                  ? {
                      amount: Number(lastDeposit.amount),
                      date: lastDeposit.credited_at,
                    }
                  : null,
                sweepStatus: latestSweep?.status || 'not_started',
                sweepTxHash: latestSweep?.tx_hash || null,
                sweepError: latestSweep?.error_message || null,
                sweepUpdatedAt: latestSweep?.updated_at || null,
              }
            } catch (err) {
              return {
                id: `${row.id}_trc20`,
                addressId: row.id,
                user: userLite,
                walletAddress: row.address,
                network: 'trc20',
                token: 'USDT',
                balance: 0,
                nativeBalance: 0,
                nativeAsset: 'TRX',
                gasFeeEstimate: 0,
                isNativeBalanceSufficient: false,
                treasuryAddress: '',
                derivationIndex: row.derivation_index,
                lastDeposit: null,
                sweepStatus: 'failed',
                sweepTxHash: null,
                sweepError: err instanceof Error ? err.message : 'Query failed',
                sweepUpdatedAt: new Date().toISOString(),
              }
            }
          }
        )
      } else if (row.network === 'sol') {
        tasks.push(
          async () => {
            try {
              const state = await SweepService.fetchSubWalletState('sol', row.address)

              const latestSweep = latestSweepByKey.get(`${row.address}|${'sol'}`) ?? null

              const lastDeposit = lastDepositByKey.get(`${row.id}|${'sol'}`) ?? null

              return {
                id: `${row.id}_sol`,
                addressId: row.id,
                user: userLite,
                walletAddress: row.address,
                network: 'sol',
                token: state.token,
                balance: state.balance,
                nativeBalance: state.nativeBalance,
                nativeAsset: state.nativeAsset,
                gasFeeEstimate: state.gasFeeEstimate,
                isNativeBalanceSufficient: state.isNativeBalanceSufficient,
                treasuryAddress: state.treasuryAddress,
                derivationIndex: row.derivation_index,
                lastDeposit: lastDeposit
                  ? {
                      amount: Number(lastDeposit.amount),
                      date: lastDeposit.credited_at,
                    }
                  : null,
                sweepStatus: latestSweep?.status || 'not_started',
                sweepTxHash: latestSweep?.tx_hash || null,
                sweepError: latestSweep?.error_message || null,
                sweepUpdatedAt: latestSweep?.updated_at || null,
              }
            } catch (err) {
              return {
                id: `${row.id}_sol`,
                addressId: row.id,
                user: userLite,
                walletAddress: row.address,
                network: 'sol',
                token: 'USDT',
                balance: 0,
                nativeBalance: 0,
                nativeAsset: 'SOL',
                gasFeeEstimate: 0,
                isNativeBalanceSufficient: false,
                treasuryAddress: '',
                derivationIndex: row.derivation_index,
                lastDeposit: null,
                sweepStatus: 'failed',
                sweepTxHash: null,
                sweepError: err instanceof Error ? err.message : 'Query failed',
                sweepUpdatedAt: new Date().toISOString(),
              }
            }
          }
        )
      }
    }

    const items = await mapWithConcurrencyLimit(
      tasks,
      Number.parseInt(process.env.SWEEP_WALLET_STATE_CONCURRENCY ?? '12', 10),
      (task) => task(),
    )
    return NextResponse.json({ wallets: items })
  } catch (error) {
    return jsonError(error instanceof Error ? error.message : 'Unexpected error fetching wallets.', 500)
  }
}
