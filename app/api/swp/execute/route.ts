import { NextResponse, type NextRequest } from 'next/server'
import { createOptionalServiceClient } from '@/lib/supabase/admin'
import { sendSwpEmail } from '@/lib/email/swp'
import {
  getClientIp,
  jsonError,
  rateLimit,
  safeDateString,
  timingSafeEquals,
} from '@/lib/security/api'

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

const SWP_EXECUTION_TIME_ZONE = 'Asia/Kolkata'

function getSwpRunDateForBusinessDay(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: SWP_EXECUTION_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date)

  const byType = new Map(parts.map((part) => [part.type, part.value]))
  const year = byType.get('year')
  const month = byType.get('month')
  const day = byType.get('day')

  if (!year || !month || !day) {
    return date.toISOString().slice(0, 10)
  }

  return `${year}-${month}-${day}`
}

function authorized(request: NextRequest) {
  const secret = process.env.SWP_EXECUTION_SECRET || process.env.CRON_SECRET
  if (!secret) return process.env.NODE_ENV !== 'production'

  const header = request.headers.get('authorization') ?? ''
  const token = header.match(/^Bearer\s+(.+)$/i)?.[1]?.trim() ?? ''
  return token ? timingSafeEquals(token, secret) : false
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
      (log.status === 'failed' || log.status === 'skipped') &&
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
  const ipLimit = rateLimit('swp-execute-ip', getClientIp(request), {
    limit: 20,
    windowMs: 60_000,
  })
  if (ipLimit) return ipLimit

  if (!authorized(request)) {
    return jsonError('Unauthorized', 401)
  }

  const supabase = createOptionalServiceClient()
  if (!supabase) {
    return jsonError('SWP execution is not configured.', 503)
  }

  const runDate =
    typeof bodyDate === 'string' && bodyDate.trim()
      ? bodyDate.trim()
      : request.nextUrl.searchParams.get('date')

  const safeRunDate = safeDateString(runDate)
  if (runDate && !safeRunDate) {
    return jsonError('Invalid execution date.', 400)
  }

  const effectiveRunDate = safeRunDate ?? getSwpRunDateForBusinessDay()
  const rpcArgs = { input_run_date: effectiveRunDate }
  const { data, error } = await supabase.rpc('execute_due_swp_plans', rpcArgs)

  if (error) {
    console.error('[swp:execute] RPC failed', {
      runDate: effectiveRunDate,
      code: error.code,
      message: error.message,
      details: error.details,
      hint: error.hint,
    })
    return jsonError('Could not execute SWP plans.', 500)
  }

  const results = (data ?? []) as ExecutionResult[]
  const notifications = await notifyExecutionResults(supabase, results)

  return NextResponse.json({
    ok: true,
    runDate: effectiveRunDate,
    timeZone: SWP_EXECUTION_TIME_ZONE,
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
