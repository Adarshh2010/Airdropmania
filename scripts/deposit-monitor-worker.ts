import 'dotenv/config'
import { createClient } from '@supabase/supabase-js'
import { scanForDeposits } from '../lib/wallet/deposit-monitor'

function requiredEnv(name: string) {
  const value = process.env[name]
  if (!value) throw new Error(`${name} is required.`)
  return value
}

const supabaseUrl = requiredEnv('NEXT_PUBLIC_SUPABASE_URL')
const serviceRoleKey =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.SUPABASE_SERVICE_KEY ||
  process.env.SUPABASE_SERVICE_ROLE

if (!serviceRoleKey) {
  throw new Error('SUPABASE_SERVICE_ROLE_KEY is required.')
}

const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
})

const POLL_INTERVAL_MS = Number(process.env.DEPOSIT_MONITOR_INTERVAL_MS ?? 15_000)
const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

process.on('uncaughtException', (error) => {
  console.error('[deposit-monitor] uncaught exception', error)
})
process.on('unhandledRejection', (error) => {
  console.error('[deposit-monitor] unhandled rejection', error)
})

async function main() {
  console.info('[deposit-monitor] starting monitoring loop', {
    intervalMs: POLL_INTERVAL_MS,
  })

  while (true) {
    try {
      const result = await scanForDeposits(supabase)
      console.info('[deposit-monitor] scan complete', {
        scanned: result.scanned,
        depositsFound: result.depositsFound,
        scannedNetworks: result.scannedNetworks,
        errors: result.errors,
        networkErrors: result.networkErrors.map((item) => ({
          network: item.network,
          error: item.error,
        })),
      })
    } catch (error) {
      console.error('[deposit-monitor] scan failed', {
        error: error instanceof Error ? error.message : 'Unknown error',
      })
    }

    await delay(POLL_INTERVAL_MS)
  }
}

main().catch((error) => {
  console.error('[deposit-monitor] startup failed', error)
  process.exit(1)
})
