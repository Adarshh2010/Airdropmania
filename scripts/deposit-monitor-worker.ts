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

process.on('uncaughtException', (error) => {
  console.error('[deposit-monitor] uncaught exception', error)
})
process.on('unhandledRejection', (error) => {
  console.error('[deposit-monitor] unhandled rejection', error)
})

async function main() {
  console.info('[deposit-monitor] starting one-shot on-demand scan')
  const result = await scanForDeposits(supabase)
  console.info('[deposit-monitor] one-shot scan complete', {
    scanned: result.scanned,
    depositsFound: result.depositsFound,
    scannedNetworks: result.scannedNetworks,
    errors: result.errors,
    networkErrors: result.networkErrors.map((item) => ({
      network: item.network,
      error: item.error,
    })),
  })
}

main().catch((error) => {
  console.error('[deposit-monitor] one-shot scan failed', error)
  process.exit(1)
})
