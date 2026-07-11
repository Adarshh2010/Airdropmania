import { NextResponse, type NextRequest } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createOptionalServiceClient } from '@/lib/supabase/admin'
import { scanForDeposits } from '@/lib/wallet/deposit-monitor'
import { getClientIp, jsonError, rateLimit, requireSameOrigin } from '@/lib/security/api'

/**
 * POST /api/wallet/refresh-balances
 *
 * User-triggered balance refresh that scans on-chain balances across all
 * chains (ERC20, BEP20, TRC20, Solana, Base) for the authenticated user
 * and credits any new deposits to their internal wallet balance.
 *
 * No CRON_SECRET needed — uses session authentication.
 */
export async function POST(request: NextRequest) {
  const originError = requireSameOrigin(request)
  if (originError) return originError

  const ipLimit = rateLimit('wallet-refresh-ip', getClientIp(request), {
    limit: 20,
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
    limit: 6,
    windowMs: 60_000,
  })
  if (userLimit) return userLimit

  const adminSupabase = createOptionalServiceClient()

  if (!adminSupabase) {
    console.error('[refresh-balances] SUPABASE_SERVICE_ROLE_KEY not configured')
    return jsonError('Service role not configured.', 500)
  }

  try {
    const scanStartedAt = performance.now()
    const result = await scanForDeposits(adminSupabase, user.id, undefined)
    const scanDurationMs = Math.round(performance.now() - scanStartedAt)

    console.info('[refresh-balances] scan complete', {
      userId: user.id.slice(0, 8),
      scanDurationMs,
      scanned: result.scanned,
      depositsFound: result.depositsFound,
      errors: result.errors,
      scannedNetworks: result.scannedNetworks,
      networkErrors: result.networkErrors.map((item) => ({
        network: item.network,
        error: item.error,
      })),
    })

    // After scan, fetch updated balance
    const { data: balanceRow } = await adminSupabase
      .from('wallet_balances')
      .select('available_balance')
      .eq('user_id', user.id)
      .eq('asset', 'USDT')
      .maybeSingle()

    return NextResponse.json({
      ...result,
      scanDurationMs,
      balance: Number(balanceRow?.available_balance ?? 0),
    })
  } catch (error) {
    console.error('[refresh-balances] scan failed', {
      userId: user.id.slice(0, 8),
      error: error instanceof Error ? error.message : 'Unknown error',
    })
    return NextResponse.json(
      { error: 'Balance refresh failed' },
      { status: 500 },
    )
  }
}

export async function GET() {
  return jsonError('Method not allowed', 405)
}
