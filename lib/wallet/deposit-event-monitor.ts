import { confirmationCount } from './deposit-event-utils'

type MonitorStatus = 'starting' | 'connected' | 'reconnecting' | 'fallback' | 'stopped' | 'error'
type Transport = 'websocket' | 'solana-websocket' | 'tron-api' | 'polling-fallback'

export type ChainHealthSnapshot = {
  network: string
  transport: Transport
  status: MonitorStatus
  wsUrl?: string
  currentBlock: number | null
  lastHeartbeatAt: string | null
  lastEventAt: string | null
  lastDepositAt: string | null
  lastProcessedTx: string | null
  rpcLatencyMs: number | null
  reconnectCount: number
  failedReconnects: number
  eventsReceived: number
  duplicatesIgnored: number
  depositsCredited: number
  pendingConfirmations: number
  processingQueue: number
  deadLetterQueueSize: number
  retryCount: number
  failedDeposits: number
  verificationFailures: number
  averageProcessingLatencyMs: number | null
  fallbackActive: boolean
  lastError: string | null
}

export type DepositMonitorHealthSnapshot = {
  version: 1
  mode: 'event-driven'
  status: MonitorStatus
  startedAt: string
  updatedAt: string
  processId: number | null
  chains: ChainHealthSnapshot[]
  totals: {
    eventsReceived: number
    depositsCredited: number
    duplicatesIgnored: number
    pendingConfirmations: number
    processingQueue: number
    deadLetterQueueSize: number
    reconnectCount: number
    failedReconnects: number
    retryCount: number
    failedDeposits: number
    verificationFailures: number
  }
  runtime: {
    memoryRssMb: number | null
    memoryHeapUsedMb: number | null
    uptimeSec: number | null
    cpuUserMs: number | null
    cpuSystemMs: number | null
  }
}

const HEALTH_SETTINGS_KEY = 'deposit_monitor_health'

export { HEALTH_SETTINGS_KEY, confirmationCount }
