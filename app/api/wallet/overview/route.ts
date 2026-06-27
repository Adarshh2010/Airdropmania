import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { jsonError } from '@/lib/security/api'
import { createOptionalServiceClient } from '@/lib/supabase/admin'
import { scanForDeposits } from '@/lib/wallet/deposit-monitor'

export async function GET() {
  const supabase = await createClient()
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError || !user) {
    return jsonError('Unauthorized', 401)
  }

  if (process.env.WALLET_OVERVIEW_ENABLE_SCAN_FALLBACK === 'true') {
    // Optional legacy fallback. Production detection should come from the
    // event monitor worker; this keeps the API backwards-compatible without
    // turning every balance read into an RPC scan.
    try {
      const adminSupabase = createOptionalServiceClient()
      if (adminSupabase) {
        await scanForDeposits(adminSupabase, user.id, 500)
      }
    } catch (err) {
      console.error('[overview-auto-scan] failed:', err)
    }
  }

  const [balanceRes, transactionsRes, depositsRes] = await Promise.all([
    supabase
      .from('wallet_balances')
      .select('available_balance')
      .eq('user_id', user.id)
      .eq('asset', 'USDT')
      .maybeSingle(),
    supabase
      .from('wallet_transactions')
      .select('id, user_id, asset, network, transaction_type, amount, balance_after, order_id, deposit_request_id, tx_hash, metadata, created_at')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(25),
    supabase
      .from('deposit_requests')
      .select('id, user_id, asset, network, tx_hash, amount, status, verification, rejection_reason, created_at, verified_at, rejected_at')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(10),
  ])

  if (balanceRes.error) {
    return jsonError('Could not load wallet balance.', 500)
  }
  if (transactionsRes.error) {
    return jsonError('Could not load wallet activity.', 500)
  }
  if (depositsRes.error) {
    return jsonError('Could not load deposit activity.', 500)
  }

  return NextResponse.json({
    balance: Number(balanceRes.data?.available_balance ?? 0),
    transactions: transactionsRes.data ?? [],
    deposits: depositsRes.data ?? [],
  })
}
