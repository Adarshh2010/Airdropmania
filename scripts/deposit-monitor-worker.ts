import 'dotenv/config'
import { createClient } from '@supabase/supabase-js'
import { DepositEventMonitor } from '../lib/wallet/deposit-event-monitor'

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

const monitor = new DepositEventMonitor(supabase, {
  addressBatchSize: Number(process.env.DEPOSIT_MONITOR_ADDRESS_BATCH_SIZE) || undefined,
  heartbeatMs: Number(process.env.DEPOSIT_MONITOR_HEARTBEAT_MS) || undefined,
  fallbackIntervalMs: Number(process.env.DEPOSIT_MONITOR_FALLBACK_INTERVAL_MS) || undefined,
  healthPublishMs: Number(process.env.DEPOSIT_MONITOR_HEALTH_PUBLISH_MS) || undefined,
  queueConcurrency: Number(process.env.DEPOSIT_MONITOR_QUEUE_CONCURRENCY) || undefined,
  queueMaxAttempts: Number(process.env.DEPOSIT_MONITOR_QUEUE_MAX_ATTEMPTS) || undefined,
})

async function shutdown(signal: string) {
  console.info(`[deposit-monitor] received ${signal}; shutting down`)
  await monitor.stop()
  process.exit(0)
}

process.on('SIGINT', () => void shutdown('SIGINT'))
process.on('SIGTERM', () => void shutdown('SIGTERM'))
process.on('uncaughtException', (error) => {
  console.error('[deposit-monitor] uncaught exception', error)
})
process.on('unhandledRejection', (error) => {
  console.error('[deposit-monitor] unhandled rejection', error)
})

monitor.start()
