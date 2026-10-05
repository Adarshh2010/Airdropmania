import { NextResponse } from 'next/server'
import { createClient as createSupabaseClient, type SupabaseClient } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/server'
import { getSupabasePublicEnv } from '@/lib/supabase/env'
import {
  WALLET_ASSET,
  normalizeWalletNetwork,
  normalizeWalletTxHash,
  walletDepositAssetLabel,
} from '@/lib/db/wallet'
import { notifyDepositCreditedFromDatabase } from '@/lib/email/transactional'
import { verifyWalletDeposit } from '@/lib/wallet/verify-deposit'
import { applyWalletDepositEnvOverrides, parseWalletDepositConfig } from '@/lib/wallet/deposit-config'
import {
  getClientIp,
  hashForLog,
  jsonError,
  rateLimit,
  requireSameOrigin,
  safeErrorMessage,
} from '@/lib/security/api'

async function getWalletAddress(
  supabase: SupabaseClient,
  network: ReturnType<typeof normalizeWalletNetwork>,
) {
  const { data, error } = await supabase
    .from('platform_settings')
    .select('value')
    .eq('key', 'wallets')
    .maybeSingle()

  if (error) throw new Error('Could not load deposit wallet settings.')

  const config = applyWalletDepositEnvOverrides(parseWalletDepositConfig(data?.value))
  const address = config[network].address

  if (!address) {
    throw new Error(`${network.toUpperCase()} deposit address is missing.`)
  }

  return address
}

function getBearerToken(request: Request) {
  const authorization = request.headers.get('authorization') ?? ''
  const match = authorization.match(/^Bearer\s+(.+)$/i)
  return match?.[1]?.trim() || null
}

function createBearerClient(accessToken: string) {
  const { url, anonKey } = getSupabasePublicEnv()

  return createSupabaseClient(url, anonKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
    global: {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
  })
}

export async function POST(request: Request) {
  const originError = requireSameOrigin(request)
  if (originError) return originError

  const ipLimit = rateLimit('wallet-deposit-ip', getClientIp(request), {
    limit: 180,
    windowMs: 60_000,
  })
  if (ipLimit) return ipLimit

  const cookieSupabase = await createClient()
  const bearerToken = getBearerToken(request)
  let supabase: SupabaseClient = bearerToken ? createBearerClient(bearerToken) : cookieSupabase
  let {
    data: { user },
    error: authError,
  } = bearerToken ? await supabase.auth.getUser(bearerToken) : await supabase.auth.getUser()

  if (bearerToken && (authError || !user)) {
    const fallback = await cookieSupabase.auth.getUser()
    if (fallback.data.user && !fallback.error) {
      supabase = cookieSupabase
      user = fallback.data.user
      authError = null
    }
  }

  if (authError || !user) {
    console.warn('[wallet:deposit] unauthorized verification request', {
      hasBearerToken: Boolean(bearerToken),
      authFailed: Boolean(authError),
    })
    return jsonError('Unauthorized', 401)
  }

  const userLimit = rateLimit('wallet-deposit-user', user.id, {
    limit: 80,
    windowMs: 60_000,
  })
  if (userLimit) return userLimit

  try {
    const body = (await request.json()) as {
      network?: string
      txHash?: string
    }

    const network = normalizeWalletNetwork(body.network ?? '')
    const txHash = normalizeWalletTxHash(body.txHash ?? '', network)
    const receiverWallet = await getWalletAddress(supabase, network)

    console.info('[wallet:deposit] verification requested', {
      user: hashForLog(user.id),
      network,
      tx: hashForLog(txHash),
    })

    const existing = await supabase
      .from('deposit_requests')
      .select('id')
      .eq('network', network)
      .ilike('tx_hash', txHash)
      .maybeSingle()

    if (existing.error) {
      console.error('[wallet:deposit] duplicate check failed', {
        user: hashForLog(user.id),
        network,
        tx: hashForLog(txHash),
        error: existing.error.message,
      })
      return jsonError('Could not verify transaction status.', 400)
    }

    if (existing.data) {
      console.warn('[wallet:deposit] duplicate transaction rejected', {
        user: hashForLog(user.id),
        network,
        tx: hashForLog(txHash),
      })
      return jsonError('Already credited', 409)
    }

    const verification = await verifyWalletDeposit({
      network,
      txHash,
      receiverWallet,
    })

    const depositAsset = verification.asset || walletDepositAssetLabel(network)

    if (!verification.amount || verification.amount <= 0) {
      return jsonError(`No ${depositAsset} amount was detected in this transaction.`, 422)
    }

    const { data, error } = await supabase.rpc('credit_wallet_deposit', {
      input_asset: WALLET_ASSET,
      input_network: network,
      input_tx_hash: txHash,
      input_amount: verification.amount,
      input_verification: {
        ...verification,
        deposited_asset: depositAsset,
        credited_asset: WALLET_ASSET,
      },
    })

    if (error) {
      console.error('[wallet:deposit] credit rpc failed', {
        user: hashForLog(user.id),
        network,
        tx: hashForLog(txHash),
        amount: verification.amount,
        error: error.message,
      })
      if (
        error.code === '23505' ||
        /duplicate|deposit_requests_tx_hash_unique_idx|tx_hash/i.test(error.message)
      ) {
        return jsonError('Already credited', 409)
      }
      return jsonError(safeErrorMessage(error, 'Deposit verification failed.'), 400)
    }

    const { data: balance } = await supabase
      .from('wallet_balances')
      .select('available_balance')
      .eq('user_id', user.id)
      .eq('asset', 'USDT')
      .maybeSingle()

    console.info('[wallet:deposit] deposit credited', {
      user: hashForLog(user.id),
      network,
      tx: hashForLog(txHash),
      amount: verification.amount,
      balance: Number(balance?.available_balance ?? 0),
    })

    void notifyDepositCreditedFromDatabase(supabase, {
      userId: user.id,
      amount: verification.amount,
      asset: depositAsset,
      network,
      txHash,
      creditedAt: new Date().toISOString(),
    })

    return NextResponse.json({
      deposit: data,
      balance: Number(balance?.available_balance ?? 0),
    })
  } catch (error) {
    const rawMessage = error instanceof Error ? error.message : String(error)
    console.error('[wallet:deposit] verification failed', {
      user: hashForLog(user.id),
      error: rawMessage,
    })
    // Only definitive verdicts are final. RPC timeouts, rate limits and
    // provider outages are reported as pending so the client keeps retrying.
    const definitive =
      /wrong|invalid|not successful|no matching|no incoming|no [a-z0-9]+ amount|already credited|unsupported|missing/i.test(rawMessage)
    if (!definitive) {
      return jsonError('Transaction is pending confirmation.', 503)
    }
    return jsonError(safeErrorMessage(error, 'Deposit verification failed.'), 400)
  }
}
