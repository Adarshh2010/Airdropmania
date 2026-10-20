import { NextResponse, type NextRequest } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { jsonError, requireSameOrigin } from '@/lib/security/api'

/**
 * POST /api/wallet/refresh-balances
 *
 * This endpoint intentionally does not scan or credit deposits. Deposit
 * crediting is a privileged server-side operation performed by the deposit
 * monitor worker (or the cron endpoint). A user refresh may only reload the
 * already-recorded wallet balance.
 */
export async function POST(request: NextRequest) {
  const originError = requireSameOrigin(request)
  if (originError) return originError

  const supabase = await createClient()
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError || !user) {
    return jsonError('Unauthorized', 401)
  }

  const { data: balanceRow, error } = await supabase
    .from('wallet_balances')
    .select('available_balance')
    .eq('user_id', user.id)
    .eq('asset', 'USDT')
    .maybeSingle()

  if (error) {
    return jsonError('Could not load wallet balance.', 500)
  }

  return NextResponse.json({
    scanned: 0,
    depositsFound: 0,
    balance: Number(balanceRow?.available_balance ?? 0),
    scanDurationMs: 0,
    errors: [],
    scannedNetworks: [],
    networkErrors: [],
  })
}

export async function GET() {
  return jsonError('Method not allowed', 405)
}
