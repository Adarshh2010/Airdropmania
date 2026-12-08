import { NextResponse, type NextRequest } from 'next/server'
import { requireAdmin } from '@/lib/auth/admin'
import { createOptionalServiceClient } from '@/lib/supabase/admin'
import {
  getClientIp,
  jsonError,
  rateLimit,
  requireSameOrigin,
} from '@/lib/security/api'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

type ProfileHit = {
  id: string
  email: string | null
  full_name: string | null
  display_name: string | null
}

/** Search users by email, name or id; returns their USDT balance and recent admin adjustments. */
export async function GET(request: NextRequest) {
  const ipLimit = rateLimit('admin-wallet-search-ip', getClientIp(request), {
    limit: 120,
    windowMs: 60_000,
  })
  if (ipLimit) return ipLimit

  const { isAdmin } = await requireAdmin()
  if (!isAdmin) return jsonError('Admin access required.', 403)

  const db = createOptionalServiceClient()
  if (!db) return jsonError('Server is not configured.', 500)

  const raw = (request.nextUrl.searchParams.get('q') ?? '').trim().slice(0, 120)
  if (raw.length < 2) return NextResponse.json({ users: [] })

  // Escape PostgREST "or" filter syntax and LIKE wildcards.
  const term = raw.replace(/[%_,()\\*]/g, ' ').trim()
  let query = db
    .from('profiles')
    .select('id, email, full_name, display_name')
    .limit(8)
  query = UUID_RE.test(raw)
    ? query.eq('id', raw)
    : query.or(`email.ilike.%${term}%,full_name.ilike.%${term}%,display_name.ilike.%${term}%`)

  const { data: profiles, error } = await query
  if (error) return jsonError('Could not search users.', 500)

  const hits = (profiles ?? []) as ProfileHit[]
  const ids = hits.map((p) => p.id)
  if (!ids.length) return NextResponse.json({ users: [] })

  const [balancesRes, adjustmentsRes] = await Promise.all([
    db.from('wallet_balances').select('user_id, available_balance').eq('asset', 'USDT').in('user_id', ids),
    db
      .from('wallet_transactions')
      .select('id, user_id, amount, balance_after, metadata, created_at')
      .eq('transaction_type', 'admin_adjustment')
      .in('user_id', ids)
      .order('created_at', { ascending: false })
      .limit(40),
  ])

  const balances = new Map(
    (balancesRes.data ?? []).map((row) => [row.user_id as string, Number(row.available_balance ?? 0)]),
  )

  return NextResponse.json({
    users: hits.map((p) => ({
      id: p.id,
      email: p.email,
      name: p.display_name?.trim() || p.full_name?.trim() || null,
      balance: balances.get(p.id) ?? 0,
      adjustments: (adjustmentsRes.data ?? [])
        .filter((tx) => tx.user_id === p.id)
        .slice(0, 5)
        .map((tx) => ({
          id: tx.id,
          amount: Number(tx.amount),
          balanceAfter: Number(tx.balance_after),
          note: (tx.metadata as { note?: string } | null)?.note ?? '',
          createdAt: tx.created_at,
        })),
    })),
  })
}

/** Add (positive amount) or deduct (negative amount) USDT for a user. */
export async function POST(request: NextRequest) {
  const originError = requireSameOrigin(request)
  if (originError) return originError

  const ipLimit = rateLimit('admin-wallet-adjust-ip', getClientIp(request), {
    limit: 30,
    windowMs: 60_000,
  })
  if (ipLimit) return ipLimit

  const { user, isAdmin } = await requireAdmin()
  if (!isAdmin || !user) return jsonError('Admin access required.', 403)

  const userLimit = rateLimit('admin-wallet-adjust-user', user.id, {
    limit: 20,
    windowMs: 60_000,
  })
  if (userLimit) return userLimit

  const body = (await request.json().catch(() => null)) as {
    userId?: unknown
    amount?: unknown
    note?: unknown
  } | null

  const userId = typeof body?.userId === 'string' ? body.userId.trim() : ''
  const amount = Number(body?.amount)
  const note = typeof body?.note === 'string' ? body.note.trim().slice(0, 500) : ''

  if (!UUID_RE.test(userId)) return jsonError('Select a user.', 400)
  if (!Number.isFinite(amount) || amount === 0) return jsonError('Enter an amount other than zero.', 400)
  if (Math.abs(amount) > 1_000_000) return jsonError('Amount is too large.', 400)
  // Up to 6 decimal places, matching USDT precision.
  const rounded = Math.round(amount * 1e6) / 1e6
  if (rounded === 0) return jsonError('Amount is too small.', 400)
  if (!note) return jsonError('Add a short note for the ledger.', 400)

  const db = createOptionalServiceClient()
  if (!db) return jsonError('Server is not configured.', 500)

  const { data, error } = await db.rpc('admin_adjust_wallet_balance', {
    input_user_id: userId,
    input_amount: rounded,
    input_note: note,
    input_admin_id: user.id,
  })

  if (error) {
    const message = String(error.message ?? '')
    console.error('[admin-wallet-adjust] failed', { admin: user.id.slice(0, 8), code: error.code, message })
    if (/function .*admin_adjust_wallet_balance.* does not exist|Could not find the function/i.test(message)) {
      return jsonError('Run migration 060_admin_wallet_adjustment.sql in Supabase first.', 500)
    }
    const known = [
      'Deduction is larger than the available balance',
      'User not found',
      'Amount is too large',
      'Amount must not be zero',
      'A note is required',
      'Admin access required',
    ].find((k) => message.includes(k))
    return jsonError(known ? message.replace(/^.*?(Deduction|User|Amount|A note|Admin)/, '$1') : 'Could not adjust balance.', 400)
  }

  console.info('[admin-wallet-adjust] applied', {
    admin: user.id.slice(0, 8),
    user: userId.slice(0, 8),
    amount: rounded,
  })

  return NextResponse.json({ ok: true, result: data })
}
