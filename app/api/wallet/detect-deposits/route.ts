import { NextResponse } from 'next/server'
import { createOptionalServiceClient } from '@/lib/supabase/admin'
import { scanForDeposits } from '@/lib/wallet/deposit-monitor'
import { timingSafeEquals } from '@/lib/security/api'

/**
 * POST /api/wallet/detect-deposits
 *
 * Manual endpoint that scans all user deposit addresses for new incoming
 * transfers and credits them to internal wallet balances.
 *
 * Protected by CRON_SECRET — only callable by a trusted manual trigger.
 */
export const maxDuration = 60

export async function POST(request: Request) {
  // Accept the secret as a Bearer token or ?secret= so any external cron
  // service (Vercel Cron, cron-job.org, GitHub Actions, UptimeRobot…) can call it.
  const authorization = request.headers.get('authorization') ?? ''
  const provided = (
    authorization.replace(/^Bearer\s+/i, '') || new URL(request.url).searchParams.get('secret') || ''
  ).trim()
  const secrets = [process.env.CRON_SECRET, process.env.DEPOSIT_MONITOR_CRON_SECRET]
    .map((value) => value?.trim())
    .filter((value): value is string => Boolean(value))

  if (!secrets.length) {
    return NextResponse.json({ error: 'Cron secret not configured' }, { status: 500 })
  }

  if (!provided || !secrets.some((secret) => timingSafeEquals(provided, secret))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const adminSupabase = createOptionalServiceClient()

  if (!adminSupabase) {
    return NextResponse.json({ error: 'Service role not configured' }, { status: 500 })
  }

  try {
    const result = await scanForDeposits(adminSupabase)

    console.info('[deposit-monitor] scan complete', {
      scanned: result.scanned,
      depositsFound: result.depositsFound,
      errors: result.errors.length,
    })

    return NextResponse.json(result)
  } catch (error) {
    console.error('[deposit-monitor] scan failed', {
      error: error instanceof Error ? error.message : 'Unknown error',
    })
    return NextResponse.json(
      { error: 'Deposit scan failed' },
      { status: 500 },
    )
  }
}

// Also allow GET for easy manual testing in browser
export async function GET(request: Request) {
  return POST(request)
}
