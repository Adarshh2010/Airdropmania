import { NextResponse } from 'next/server'
import {
  DEVELOPER_SANDBOX_RATE,
  insertDeveloperAudit,
  insertDeveloperSandboxEvent,
  isSupportedDeveloperPair,
  isDeveloperContext,
  recordDeveloperUsage,
  requireDeveloperWorkspace,
  sanitizeText,
} from '@/lib/developers'
import { getClientIp, jsonError, rateLimit, requireSameOrigin, safeErrorMessage } from '@/lib/security/api'

const PAYOUT_METHODS = new Set(['BANK', 'UPI'])

export async function GET() {
  const context = await requireDeveloperWorkspace()
  if (!isDeveloperContext(context)) return context

  const { data, error } = await context.supabase
    .from('developer_sandbox_runs')
    .select('*')
    .eq('workspace_id', context.workspace.id)
    .order('created_at', { ascending: false })
    .limit(30)

  if (error) return jsonError('Could not load sandbox simulations.', 400)
  return NextResponse.json({ runs: data ?? [] })
}

export async function POST(request: Request) {
  const originError = requireSameOrigin(request)
  if (originError) return originError

  const limit = rateLimit('developers-sandbox-create', getClientIp(request), {
    limit: 40,
    windowMs: 60_000,
  })
  if (limit) return limit

  const context = await requireDeveloperWorkspace()
  if (!isDeveloperContext(context)) return context

  try {
    const body = (await request.json().catch(() => ({}))) as {
      asset?: string
      network?: string
      payoutMethod?: string
      amount?: number
    }
    const asset = sanitizeText(body.asset, 12).toUpperCase() || 'USDT'
    const network = sanitizeText(body.network, 16).toLowerCase() || 'trc20'
    const payoutMethod = sanitizeText(body.payoutMethod, 16).toUpperCase() || 'BANK'
    const amount = Number(body.amount ?? 1000)

    if (!isSupportedDeveloperPair(asset, network)) {
      return jsonError('Select a supported asset and network combination.', 400)
    }
    if (!PAYOUT_METHODS.has(payoutMethod)) return jsonError('Select a supported payout method.', 400)
    if (!Number.isFinite(amount) || amount <= 0 || amount > 1_000_000) {
      return jsonError('Enter a valid sandbox amount.', 400)
    }

    const rate = DEVELOPER_SANDBOX_RATE
    const inrAmount = Number((amount * rate).toFixed(2))

    const { data, error } = await context.supabase
      .from('developer_sandbox_runs')
      .insert({
        workspace_id: context.workspace.id,
        created_by: context.user.id,
        asset,
        network,
        payout_method: payoutMethod,
        amount,
        inr_amount: inrAmount,
        rate,
        metadata: {
          sample: true,
          phase: 'developer-platform-phase-1',
          note: 'Sandbox-only simulation. No wallet, order, payout, or settlement table is touched.',
        },
      })
      .select('*')
      .single()

    if (error) return jsonError(safeErrorMessage(error, 'Could not create sandbox simulation.'), 400)

    await insertDeveloperSandboxEvent(
      context.supabase,
      context.workspace.id,
      data.id,
      'sandbox.created',
      { id: data.id, status: data.status, asset, amount, inrAmount },
    )

    await Promise.all([
      insertDeveloperAudit(
        context.supabase,
        context.workspace.id,
        context.user.id,
        'sandbox.created',
        { targetType: 'developer_sandbox_run', targetId: data.id },
      ),
      recordDeveloperUsage(
        context.supabase,
        context.workspace.id,
        '/api/developers/sandbox',
        'POST',
        200,
      ),
    ])

    return NextResponse.json({ run: data })
  } catch (error) {
    return jsonError(safeErrorMessage(error, 'Could not create sandbox simulation.'), 400)
  }
}
