import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { jsonError } from '@/lib/security/api'

export async function GET() {
  const startedAt = performance.now()
  const supabase = await createClient()
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError || !user) {
    return jsonError('Unauthorized', 401)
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

  const dbFetchMs = Math.round(performance.now() - startedAt)
  console.info('[wallet-overview] database fetch complete', {
    userId: user.id.slice(0, 8),
    dbFetchMs,
  })

  return NextResponse.json({
    balance: Number(balanceRes.data?.available_balance ?? 0),
    transactions: transactionsRes.data ?? [],
    deposits: depositsRes.data ?? [],
    dbFetchMs,
  })
}
