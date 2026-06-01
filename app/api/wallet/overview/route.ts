import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function GET() {
  const supabase = await createClient()
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError || !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const [balanceRes, transactionsRes, depositsRes] = await Promise.all([
    supabase
      .from('wallet_balances')
      .select('*')
      .eq('user_id', user.id)
      .eq('asset', 'USDT')
      .maybeSingle(),
    supabase
      .from('wallet_transactions')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(25),
    supabase
      .from('deposit_requests')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(10),
  ])

  if (balanceRes.error) {
    return NextResponse.json({ error: balanceRes.error.message }, { status: 500 })
  }
  if (transactionsRes.error) {
    return NextResponse.json({ error: transactionsRes.error.message }, { status: 500 })
  }
  if (depositsRes.error) {
    return NextResponse.json({ error: depositsRes.error.message }, { status: 500 })
  }

  return NextResponse.json({
    balance: Number(balanceRes.data?.available_balance ?? 0),
    transactions: transactionsRes.data ?? [],
    deposits: depositsRes.data ?? [],
  })
}
