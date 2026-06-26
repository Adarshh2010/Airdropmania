import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createOptionalServiceClient } from '@/lib/supabase/admin'

export async function GET() {
  const supabase = await createClient()
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError || !user) {
    return NextResponse.json({ error: 'Unauthorized', authError }, { status: 401 })
  }

  const adminSupabase = createOptionalServiceClient()

  if (!adminSupabase) {
    return NextResponse.json({
      error: 'Service role key not configured',
      env: {
        hasServiceRole: !!process.env.SUPABASE_SERVICE_ROLE_KEY,
      }
    }, { status: 500 })
  }

  try {
    // 1. Fetch current wallet balance row
    const { data: balanceRow, error: balanceError } = await adminSupabase
      .from('wallet_balances')
      .select('*')
      .eq('user_id', user.id)
      .eq('asset', 'USDT')
      .maybeSingle()

    // 2. Fetch all transactions
    const { data: transactions, error: txError } = await adminSupabase
      .from('wallet_transactions')
      .select('*')
      .eq('user_id', user.id)
      .eq('asset', 'USDT')

    // 3. Sum transactions
    const calculatedSum = (transactions ?? []).reduce((acc, tx) => acc + Number(tx.amount), 0)

    // 4. Update the balance row to match the sum
    let updateResult = null
    let updateError = null

    if (calculatedSum !== Number(balanceRow?.available_balance ?? 0)) {
      // Ensure row exists first
      await adminSupabase
        .from('wallet_balances')
        .upsert(
          { user_id: user.id, asset: 'USDT', available_balance: calculatedSum },
          { onConflict: 'user_id,asset' }
        )

      const { data, error } = await adminSupabase
        .from('wallet_balances')
        .update({ available_balance: calculatedSum })
        .eq('user_id', user.id)
        .eq('asset', 'USDT')
        .select('*')
        .maybeSingle()
      
      updateResult = data
      updateError = error
    }

    return NextResponse.json({
      userId: user.id,
      email: user.email,
      databaseBalanceRow: balanceRow,
      balanceError,
      transactionCount: transactions?.length ?? 0,
      transactions,
      txError,
      calculatedSum,
      updateResult,
      updateError,
      success: !balanceError && !txError && !updateError,
    })
  } catch (err) {
    return NextResponse.json({
      error: err instanceof Error ? err.message : String(err),
      stack: err instanceof Error ? err.stack : undefined,
    }, { status: 500 })
  }
}
