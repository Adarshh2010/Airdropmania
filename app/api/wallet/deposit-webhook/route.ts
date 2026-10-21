import { createHmac, timingSafeEqual } from 'node:crypto'
import { NextResponse } from 'next/server'
import { createOptionalServiceClient } from '@/lib/supabase/admin'
import { jsonError, timingSafeEquals } from '@/lib/security/api'
import { scanForDeposits, type DepositScanNetwork } from '@/lib/wallet/deposit-monitor'

export const maxDuration = 30

/**
 * POST /api/wallet/deposit-webhook
 *
 * Push trigger for blockchain notification services (Alchemy Address
 * Activity, QuickNode Streams/QuickAlerts, Moralis Streams, Helius, Tatum…).
 * Point any of them at:
 *
 *   https://<domain>/api/wallet/deposit-webhook?secret=<DEPOSIT_WEBHOOK_SECRET>
 *
 * The payload is never trusted for amounts or tx data. Any user deposit
 * address mentioned in it simply triggers an immediate on-chain scan for that
 * user, which verifies and credits exactly like the poller does. Alchemy
 * requests are also accepted when signed with ALCHEMY_WEBHOOK_SIGNING_KEY.
 */

const MAX_ADDRESSES = 500
const MAX_USERS = 25
const EVM_ADDRESS = /0x[a-fA-F0-9]{40}/g
const TRON_ADDRESS = /T[1-9A-HJ-NP-Za-km-z]{33}/g
const SOLANA_ADDRESS = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/

function readSecret(request: Request) {
  const url = new URL(request.url)
  const authorization = request.headers.get('authorization') ?? ''
  return (
    url.searchParams.get('secret') ||
    request.headers.get('x-webhook-secret') ||
    authorization.replace(/^Bearer\s+/i, '') ||
    ''
  ).trim()
}

function validAlchemySignature(rawBody: string, signature: string | null) {
  if (!signature) return false
  const keys = (process.env.ALCHEMY_WEBHOOK_SIGNING_KEY ?? '')
    .split(',')
    .map((key) => key.trim())
    .filter(Boolean)

  return keys.some((key) => {
    const digest = createHmac('sha256', key).update(rawBody, 'utf8').digest('hex')
    const a = Buffer.from(digest)
    const b = Buffer.from(signature)
    return a.length === b.length && timingSafeEqual(a, b)
  })
}

function collectStrings(value: unknown, out: string[], depth = 0) {
  if (depth > 12 || out.length > 5_000) return
  if (typeof value === 'string') {
    out.push(value)
  } else if (Array.isArray(value)) {
    for (const item of value) collectStrings(item, out, depth + 1)
  } else if (value && typeof value === 'object') {
    for (const item of Object.values(value)) collectStrings(item, out, depth + 1)
  }
}

function extractAddresses(payload: unknown) {
  const strings: string[] = []
  collectStrings(payload, strings)

  const evm = new Set<string>()
  const tron = new Set<string>()
  const sol = new Set<string>()

  for (const value of strings) {
    for (const match of value.match(EVM_ADDRESS) ?? []) evm.add(match.toLowerCase())
    for (const match of value.match(TRON_ADDRESS) ?? []) tron.add(match)
    const trimmed = value.trim()
    if (SOLANA_ADDRESS.test(trimmed) && !trimmed.startsWith('T')) sol.add(trimmed)
  }

  return {
    evm: Array.from(evm).slice(0, MAX_ADDRESSES),
    tron: Array.from(tron).slice(0, MAX_ADDRESSES),
    sol: Array.from(sol).slice(0, MAX_ADDRESSES),
  }
}

export async function POST(request: Request) {
  const rawBody = await request.text()
  const configuredSecret = process.env.DEPOSIT_WEBHOOK_SECRET?.trim()
  const providedSecret = readSecret(request)

  const authorized =
    (configuredSecret && providedSecret && timingSafeEquals(providedSecret, configuredSecret)) ||
    validAlchemySignature(rawBody, request.headers.get('x-alchemy-signature'))

  if (!authorized) {
    return jsonError('Unauthorized', 401)
  }

  const adminSupabase = createOptionalServiceClient()
  if (!adminSupabase) {
    return jsonError('Service role not configured', 500)
  }

  let payload: unknown = null
  try {
    payload = rawBody ? JSON.parse(rawBody) : null
  } catch {
    // Some providers send a test ping with a non-JSON body.
    return NextResponse.json({ ok: true, matched: 0 })
  }

  const { evm, tron, sol } = extractAddresses(payload)
  const lookups = [
    evm.length ? { network: 'evm', addresses: evm } : null,
    tron.length ? { network: 'trc20', addresses: tron } : null,
    sol.length ? { network: 'sol', addresses: sol } : null,
  ].filter((item): item is { network: string; addresses: string[] } => Boolean(item))

  const networksByUser = new Map<string, Set<DepositScanNetwork>>()
  for (const lookup of lookups) {
    const { data, error } = await adminSupabase
      .from('user_deposit_addresses')
      .select('user_id, network')
      .eq('network', lookup.network)
      .eq('is_active', true)
      .in('address', lookup.addresses)

    if (error) {
      console.error('[deposit-webhook] address lookup failed', { error: error.message })
      return jsonError('Address lookup failed', 500)
    }

    for (const row of (data ?? []) as Array<{ user_id: string; network: string }>) {
      const set = networksByUser.get(row.user_id) ?? new Set<DepositScanNetwork>()
      if (row.network === 'evm') {
        set.add('bep20')
        set.add('erc20')
        set.add('base')
      } else {
        set.add(row.network as DepositScanNetwork)
      }
      networksByUser.set(row.user_id, set)
    }
  }

  const users = Array.from(networksByUser.entries()).slice(0, MAX_USERS)
  const results = await Promise.all(
    users.map(([userId, networks]) =>
      scanForDeposits(adminSupabase, userId, undefined, { networks: Array.from(networks) }).catch(
        (error: unknown) => ({
          depositsFound: 0,
          errors: [error instanceof Error ? error.message : String(error)],
        }),
      ),
    ),
  )

  const depositsFound = results.reduce((sum, result) => sum + result.depositsFound, 0)
  console.info('[deposit-webhook] processed', {
    matchedUsers: users.length,
    depositsFound,
    errors: results.flatMap((result) => result.errors).length,
  })

  return NextResponse.json({ ok: true, matched: users.length, depositsFound })
}

export async function GET() {
  return NextResponse.json({ ok: true })
}
