import { NextResponse, type NextRequest } from 'next/server'
import { createOptionalServiceClient } from '@/lib/supabase/admin'
import { sendSwpEmail } from '@/lib/email/swp'

export const runtime = 'nodejs'

type ExecutionResult = {
  log_id: string | null
  plan_id: string
  status: 'completed' | 'failed' | 'skipped' | 'processing'
  order_id: string | null
  message: string
}

type SwpExecutionLogForEmail = {
  id: string
  user_id: string
  scheduled_for: string
  amount: number | string
  status: string
  failure_reason: string | null
  order_id: string | null
  notification_status: Record<string, unknown>
}

type ProfileForEmail = {
  id: string
  email: string | null
}

function authorized(request: NextRequest) {
  const secret = process.env.SWP_EXECUTION_SECRET || process.env.CRON_SECRET
  if (!secret) return process.env.NODE_ENV !== 'production'

  const header = request.headers.get('authorization') ?? ''
  return header === `Bearer ${secret}`
}

async function notifyExecutionResults(
  supabase: NonNullable<ReturnType<typeof createOptionalServiceClient>>,
  results: ExecutionResult[],
) {
  const logIds = results
    .map((result) => result.log_id)
    .filter((id): id is string => Boolean(id))

  if (logIds.length === 0) return []

  const { data: logs, error: logsError } = await supabase
    .from('swp_execution_logs')
    .select('id, user_id, scheduled_for, amount, status, failure_reason, order_id, notification_status')
    .in('id', logIds)

  if (logsError) throw logsError

  const rows = (logs ?? []) as SwpExecutionLogForEmail[]
  const userIds = Array.from(new Set(rows.map((row) => row.user_id)))
  const { data: profiles, error: profilesError } = await supabase
    .from('profiles')
    .select('id, email')
    .in('id', userIds)

  if (profilesError) throw profilesError

  const profilesById = new Map(
    ((profiles ?? []) as ProfileForEmail[]).map((profile) => [profile.id, profile]),
  )

  const notifications = []

  for (const log of rows) {
    const profile = profilesById.get(log.user_id)
    const email = profile?.email?.trim()
    if (!email) continue

    const isInsufficient =
      log.status === 'failed' &&
      (log.failure_reason ?? '').toLowerCase().includes('insufficient balance')
    const kind =
      log.status === 'completed'
        ? 'processing'
        : isInsufficient
          ? 'insufficient_balance'
          : null

    if (!kind) continue

    const result = await sendSwpEmail({
      to: email,
      kind,
      amount: Number(log.amount),
      executionDate: log.scheduled_for,
      orderId: log.order_id,
    })

    const notificationStatus = {
      ...(log.notification_status ?? {}),
      [kind]: {
        ...result,
        sent_at: new Date().toISOString(),
      },
    }

    await supabase
      .from('swp_execution_logs')
      .update({ notification_status: notificationStatus })
      .eq('id', log.id)

    notifications.push({ logId: log.id, kind, ...result })
  }

  return notifications
}

async function runSwpExecution(request: NextRequest, bodyDate?: string | null) {
  if (!authorized(request)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const supabase = createOptionalServiceClient()
  if (!supabase) {
    return NextResponse.json(
      { error: 'Service role client is not configured.' },
      { status: 503 },
    )
  }

  const runDate =
    typeof bodyDate === 'string' && bodyDate.trim()
      ? bodyDate.trim()
      : request.nextUrl.searchParams.get('date')

  const rpcArgs = runDate ? { input_run_date: runDate } : {}
  const { data, error } = await supabase.rpc('execute_due_swp_plans', rpcArgs)

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  const results = (data ?? []) as ExecutionResult[]
  const notifications = await notifyExecutionResults(supabase, results)

  return NextResponse.json({
    ok: true,
    runDate: runDate || new Date().toISOString().slice(0, 10),
    results,
    notifications,
  })
}

export async function GET(request: NextRequest) {
  return runSwpExecution(request)
}

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => ({}))
  const bodyDate = typeof body?.date === 'string' ? body.date : null
  return runSwpExecution(request, bodyDate)
}
