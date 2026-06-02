import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import {
  normalizeWalletNetwork,
  normalizeWalletTxHash,
} from '@/lib/db/wallet'
import { verifyWalletDeposit } from '@/lib/wallet/verify-deposit'
import { parseWalletDepositConfig } from '@/lib/wallet/deposit-config'

async function getWalletAddress(
  supabase: Awaited<ReturnType<typeof createClient>>,
  network: ReturnType<typeof normalizeWalletNetwork>,
) {
  const { data, error } = await supabase
    .from('platform_settings')
    .select('value')
    .eq('key', 'wallets')
    .maybeSingle()

  if (error) throw new Error('Could not load deposit wallet settings.')

  const config = parseWalletDepositConfig(data?.value)
  const address = config[network].address

  if (!address) {
    throw new Error(`${network.toUpperCase()} deposit address is missing.`)
  }

  return address
}

export async function POST(request: Request) {
  const supabase = await createClient()
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError || !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const body = (await request.json()) as {
      network?: string
      txHash?: string
    }

    const network = normalizeWalletNetwork(body.network ?? '')
    const txHash = normalizeWalletTxHash(body.txHash ?? '')
    const receiverWallet = await getWalletAddress(supabase, network)

    console.info('[wallet:deposit] verification requested', {
      userId: user.id,
      network,
      txHash,
    })

    const existing = await supabase
      .from('deposit_requests')
      .select('id')
      .ilike('tx_hash', txHash)
      .maybeSingle()

    if (existing.error) {
      console.error('[wallet:deposit] duplicate check failed', {
        userId: user.id,
        network,
        txHash,
        error: existing.error.message,
      })
      return NextResponse.json(
        { error: 'Could not verify transaction status.' },
        { status: 400 },
      )
    }

    if (existing.data) {
      console.warn('[wallet:deposit] duplicate transaction rejected', {
        userId: user.id,
        network,
        txHash,
      })
      return NextResponse.json(
        { error: 'Already credited' },
        { status: 409 },
      )
    }

    const verification = await verifyWalletDeposit({
      network,
      txHash,
      receiverWallet,
    })

    if (!verification.amount || verification.amount <= 0) {
      return NextResponse.json(
        { error: 'No USDT amount was detected in this transaction.' },
        { status: 422 },
      )
    }

    const { data, error } = await supabase.rpc('credit_wallet_deposit', {
      input_asset: 'USDT',
      input_network: network,
      input_tx_hash: txHash,
      input_amount: verification.amount,
      input_verification: verification,
    })

    if (error) {
      console.error('[wallet:deposit] credit rpc failed', {
        userId: user.id,
        network,
        txHash,
        amount: verification.amount,
        error: error.message,
      })
      if (
        error.code === '23505' ||
        /duplicate|deposit_requests_tx_hash_unique_idx|tx_hash/i.test(error.message)
      ) {
        return NextResponse.json({ error: 'Already credited' }, { status: 409 })
      }
      return NextResponse.json({ error: error.message }, { status: 400 })
    }

    const { data: balance } = await supabase
      .from('wallet_balances')
      .select('available_balance')
      .eq('user_id', user.id)
      .eq('asset', 'USDT')
      .maybeSingle()

    console.info('[wallet:deposit] deposit credited', {
      userId: user.id,
      network,
      txHash,
      amount: verification.amount,
      balance: Number(balance?.available_balance ?? 0),
    })

    return NextResponse.json({
      deposit: data,
      balance: Number(balance?.available_balance ?? 0),
    })
  } catch (error) {
    console.error('[wallet:deposit] verification failed', {
      userId: user.id,
      error: error instanceof Error ? error.message : 'Deposit verification failed.',
    })
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Deposit verification failed.' },
      { status: 400 },
    )
  }
}
