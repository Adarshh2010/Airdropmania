import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { jsonError } from '@/lib/security/api'
import { SweepService, type SweepNetwork, type SweepToken } from '@/lib/wallet/sweep-service'

export async function POST(request: Request) {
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

  try {
    const body = await request.json().catch(() => ({}))
    const { network, token, derivationIndex, userId, walletAddress } = body

    // 2. Validate parameters
    if (!network || !['trc20', 'bep20', 'erc20', 'base', 'sol'].includes(network)) {
      return jsonError('Invalid network parameter.', 400)
    }

    if (!token || !['USDT', 'USDC'].includes(token)) {
      return jsonError('Invalid token parameter.', 400)
    }

    if (typeof derivationIndex !== 'number' || derivationIndex < 0) {
      return jsonError('Invalid derivation index parameter.', 400)
    }

    if (!userId || typeof userId !== 'string') {
      return jsonError('Invalid user ID parameter.', 400)
    }

    if (!walletAddress || typeof walletAddress !== 'string') {
      return jsonError('Invalid wallet address parameter.', 400)
    }

    // 3. Execute sweep
    const result = await SweepService.executeSweep(
      user.id, // Admin ID
      userId,
      derivationIndex,
      network as SweepNetwork,
      token as SweepToken,
      walletAddress
    )

    if (!result.success) {
      return NextResponse.json(
        {
          error: result.error || 'Sweep execution failed.',
          amount: result.amount,
          gasFee: result.gasFee,
          treasuryAddress: result.treasuryAddress,
        },
        { status: 400 }
      )
    }

    return NextResponse.json({
      success: true,
      txHash: result.txHash,
      amount: result.amount,
      gasFee: result.gasFee,
      treasuryAddress: result.treasuryAddress,
    })
  } catch (error) {
    return jsonError(error instanceof Error ? error.message : 'Unexpected error executing sweep.', 500)
  }
}
