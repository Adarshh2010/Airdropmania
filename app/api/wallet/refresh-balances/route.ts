import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createOptionalServiceClient } from '@/lib/supabase/admin'
import { scanForDeposits } from '@/lib/wallet/deposit-monitor'
import { jsonError } from '@/lib/security/api'

/**
 * POST /api/wallet/refresh-balances
 *
 * User-triggered balance refresh that scans on-chain balances across all
 * chains (ERC20, BEP20, TRC20, Solana, Base) for the authenticated user
 * and credits any new deposits to their internal wallet balance.
 *
 * No CRON_SECRET needed — uses session authentication.
 */
export async function POST() {
  const supabase = await createClient()
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError || !user) {
    return jsonError('Unauthorized', 401)
  }

  const adminSupabase = createOptionalServiceClient()

  if (!adminSupabase) {
    console.error('[refresh-balances] SUPABASE_SERVICE_ROLE_KEY not configured')
    return NextResponse.json(
      {
        error: 'Service role not configured — deposits cannot be detected',
        debug: {
          hasServiceRoleKey: !!process.env.SUPABASE_SERVICE_ROLE_KEY,
          hasServiceKey: !!process.env.SUPABASE_SERVICE_KEY,
          hasServiceRole: !!process.env.SUPABASE_SERVICE_ROLE,
        },
      },
      { status: 500 },
    )
  }

  try {
    // Log available RPC configs for debugging
    console.info('[refresh-balances] RPC config check', {
      userId: user.id.slice(0, 8),
      hasBscRpc: !!process.env.QUICKNODE_BSC_URL,
      hasEthRpc: !!process.env.QUICKNODE_ETH_URL,
      hasSolRpc: !!process.env.SOLANA_RPC_URL,
      hasTronKey: !!process.env.TRONGRID_API_KEY,
      hasBaseRpc: !!process.env.BASE_RPC_URL,
    })

    const result = await scanForDeposits(adminSupabase, user.id, 20_000)

    console.info('[refresh-balances] scan complete', {
      userId: user.id.slice(0, 8),
      scanned: result.scanned,
      depositsFound: result.depositsFound,
      errors: result.errors,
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
      balance: Number(balanceRow?.available_balance ?? 0),
      debug: {
        hasBscRpc: !!process.env.QUICKNODE_BSC_URL,
        hasEthRpc: !!process.env.QUICKNODE_ETH_URL,
        hasSolRpc: !!process.env.SOLANA_RPC_URL,
        hasTronKey: !!process.env.TRONGRID_API_KEY,
        hasBaseRpc: !!process.env.BASE_RPC_URL,
        hasServiceRoleKey: !!process.env.SUPABASE_SERVICE_ROLE_KEY,
      }
    })
  } catch (error) {
    console.error('[refresh-balances] scan failed', {
      userId: user.id.slice(0, 8),
      error: error instanceof Error ? error.message : 'Unknown error',
      stack: error instanceof Error ? error.stack : undefined,
    })
    return NextResponse.json(
      { error: 'Balance refresh failed', detail: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 },
    )
  }
}

// Also allow GET for convenience
export async function GET() {
  return POST()
}
