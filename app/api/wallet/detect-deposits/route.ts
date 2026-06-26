import { NextResponse } from 'next/server'
import { createOptionalServiceClient } from '@/lib/supabase/admin'
import { scanForDeposits } from '@/lib/wallet/deposit-monitor'

/**
 * POST /api/wallet/detect-deposits
 *
 * Cron endpoint that scans all user deposit addresses for new incoming
 * transfers and credits them to internal wallet balances.
 *
 * Protected by CRON_SECRET — only callable by Vercel Cron or manual trigger.
 * Recommended frequency: every 15-30 seconds.
 */
export async function POST(request: Request) {
  // Verify cron secret
  const authorization = request.headers.get('authorization') ?? ''
  const cronSecret = process.env.CRON_SECRET || process.env.DEPOSIT_MONITOR_CRON_SECRET

  if (!cronSecret) {
    return NextResponse.json({ error: 'Cron secret not configured' }, { status: 500 })
  }

  if (authorization !== `Bearer ${cronSecret}`) {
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
