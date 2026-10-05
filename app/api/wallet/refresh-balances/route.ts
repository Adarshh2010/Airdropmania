import { NextResponse, type NextRequest } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createOptionalServiceClient } from '@/lib/supabase/admin'
import { getClientIp, jsonError, rateLimit, requireSameOrigin } from '@/lib/security/api'
import {
  DEPOSIT_SCAN_NETWORKS,
  scanForDeposits,
  type DepositScanNetwork,
  type ScanResult,
} from '@/lib/wallet/deposit-monitor'

export const maxDuration = 30

/**
 * POST /api/wallet/refresh-balances
 *
 * Scans the signed-in user's own deposit addresses on-chain and credits any
 * new deposits, then returns the fresh balance. The wallet page polls this
 * every few seconds while the Direct Address view is open.
 *
 * Safe for users to trigger: it only ever credits verified on-chain transfers
 * to addresses owned by the caller, and crediting is idempotent per tx hash.
 * Body (optional): { networks: ['bep20', ...] } to scan only those chains.
 */

// Server-side floor between scans per user (all networks / one network).
const MIN_FULL_SCAN_INTERVAL_MS = 2_500
const MIN_NETWORK_SCAN_INTERVAL_MS = 2_500

type ScanEntry = { promise: Promise<ScanResult>; startedAt: number }

const recentScans =
  (globalThis as typeof globalThis & { __amotcxUserScans?: Map<string, ScanEntry> }).__amotcxUserScans ??
  new Map<string, ScanEntry>()
;(globalThis as typeof globalThis & { __amotcxUserScans?: Map<string, ScanEntry> }).__amotcxUserScans = recentScans

function readNetworks(body: unknown): DepositScanNetwork[] {
  const raw = (body as { networks?: unknown } | null)?.networks
  if (!Array.isArray(raw)) return []
  return raw.filter((item): item is DepositScanNetwork =>
    DEPOSIT_SCAN_NETWORKS.includes(item as DepositScanNetwork),
  )
}

/** Share one in-flight scan per user+networks and skip back-to-back rescans. */
function scanOnce(key: string, run: () => Promise<ScanResult>) {
  const existing = recentScans.get(key)
  const minInterval = key.endsWith(':all') ? MIN_FULL_SCAN_INTERVAL_MS : MIN_NETWORK_SCAN_INTERVAL_MS
  if (existing && Date.now() - existing.startedAt < minInterval) return existing.promise

  const entry: ScanEntry = { promise: run(), startedAt: Date.now() }
  recentScans.set(key, entry)
  entry.promise.catch(() => recentScans.delete(key))

  if (recentScans.size > 5_000) {
    const cutoff = Date.now() - 60_000
    for (const [scanKey, value] of recentScans) {
      if (value.startedAt < cutoff) recentScans.delete(scanKey)
    }
  }
  return entry.promise
}

export async function POST(request: NextRequest) {
  const originError = requireSameOrigin(request)
  if (originError) return originError

  const ipLimit = rateLimit('wallet-refresh-ip', getClientIp(request), {
    limit: 120,
    windowMs: 60_000,
  })
  if (ipLimit) return ipLimit

  const supabase = await createClient()
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError || !user) {
    return jsonError('Unauthorized', 401)
  }

  const userLimit = rateLimit('wallet-refresh-user', user.id, {
    limit: 40,
    windowMs: 60_000,
  })
  if (userLimit) return userLimit

  const body = await request.json().catch(() => null)
  const networks = readNetworks(body)

  const adminSupabase = createOptionalServiceClient()
  if (!adminSupabase) {
    console.error('[refresh-balances] SUPABASE_SERVICE_ROLE_KEY not configured')
    return jsonError('Service role not configured.', 500)
  }

  const scanStartedAt = performance.now()
  let result: ScanResult
  try {
    result = await scanOnce(`${user.id}:${networks.join(',') || 'all'}`, () =>
      scanForDeposits(adminSupabase, user.id, undefined, { networks }),
    )
  } catch (error) {
    console.error('[refresh-balances] scan failed', {
      userId: user.id.slice(0, 8),
      error: error instanceof Error ? error.message : 'Unknown error',
    })
    result = {
      scanned: 0,
      depositsFound: 0,
      errors: ['Scan failed'],
      scannedNetworks: [],
      networkErrors: [],
    }
  }
  const scanDurationMs = Math.round(performance.now() - scanStartedAt)

  if (result.errors.length || result.depositsFound) {
    console.info('[refresh-balances] scan complete', {
      userId: user.id.slice(0, 8),
      networks: networks.length ? networks : 'all',
      scanDurationMs,
      depositsFound: result.depositsFound,
      errors: result.errors,
    })
  }

  const { data: balanceRow } = await adminSupabase
    .from('wallet_balances')
    .select('available_balance')
    .eq('user_id', user.id)
    .eq('asset', 'USDT')
    .maybeSingle()

  return NextResponse.json(
    {
      scanned: result.scanned,
      depositsFound: result.depositsFound,
      scannedNetworks: result.scannedNetworks,
      // Network names only — never leak RPC URLs or provider error text.
      errors: result.errors.length ? ['Some networks are slow to respond; retrying automatically.'] : [],
      networkErrors: result.networkErrors.map((item) => ({ network: item.network, address: '', error: 'unavailable' })),
      scanDurationMs,
      balance: Number(balanceRow?.available_balance ?? 0),
    },
    { headers: { 'Cache-Control': 'no-store' } },
  )
}

export async function GET() {
  return jsonError('Method not allowed', 405)
}
