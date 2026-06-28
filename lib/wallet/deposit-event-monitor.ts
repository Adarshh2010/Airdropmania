import type { SupabaseClient } from '@supabase/supabase-js'
import {
  EVM_CHAIN_CONFIGS,
  ERC20_TRANSFER_TOPIC,
  creditDeposit,
  describeRpcUrl,
  evmRpc,
  scanForDeposits,
  uniqueValues,
  type DepositCandidate,
  type ScanResult,
  type UserAddressRow,
} from './deposit-monitor'
import {
  ProcessingQueue,
  computeBackoffMs,
  confirmationCount,
  evmAddressToTopic,
  hasRequiredConfirmations,
  parseEvmDepositLog,
} from './deposit-event-utils'

type MonitorStatus = 'starting' | 'connected' | 'reconnecting' | 'fallback' | 'stopped' | 'error'
type Transport = 'websocket' | 'solana-websocket' | 'tron-api' | 'polling-fallback'

type EvmReceiptLog = {
  address?: string
  blockNumber?: string
  transactionHash?: string
  logIndex?: string
  topics?: string[]
  data?: string
}

type EvmReceipt = {
  status?: string
  blockNumber?: string
  logs?: EvmReceiptLog[]
}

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

type EvmEventConfig = {
  network: string
  asset: string
  httpRpcUrls: string[]
  wsUrls: string[]
  tokenContract: string
  decimals: number
  requiredConfirmations: number
  blockTimeMs: number
}

type JsonRpcMessage = {
  id?: number
  method?: string
  params?: {
    subscription?: string
    result?: EvmReceiptLog
  }
  result?: unknown
  error?: { message?: string }
}

type SolanaRpcMessage = {
  id?: number
  method?: string
  params?: {
    subscription?: number
    result?: unknown
  }
  result?: unknown
  error?: { message?: string }
}

type DepositEventMonitorOptions = {
  addressBatchSize?: number
  heartbeatMs?: number
  fallbackIntervalMs?: number
  healthPublishMs?: number
  queueConcurrency?: number
  queueMaxAttempts?: number
  logger?: Pick<Console, 'info' | 'warn' | 'error'>
}

const HEALTH_SETTINGS_KEY = 'deposit_monitor_health'
const DEFAULT_ADDRESS_BATCH_SIZE = 10
const DEFAULT_HEARTBEAT_MS = 20_000
const DEFAULT_FALLBACK_INTERVAL_MS = 60_000
const DEFAULT_HEALTH_PUBLISH_MS = 10_000
const DEFAULT_QUEUE_CONCURRENCY = 8
const DEFAULT_QUEUE_MAX_ATTEMPTS = 50

function nowIso() {
  return new Date().toISOString()
}

function cleanError(error: unknown) {
  return (error instanceof Error ? error.message : String(error || '')).slice(0, 180)
}

function readNumberEnv(name: string, fallback: number) {
  const value = Number(process.env[name])
  return Number.isFinite(value) && value > 0 ? value : fallback
}

function readRuntimeMemory() {
  if (typeof process === 'undefined' || typeof process.memoryUsage !== 'function') {
    return { memoryRssMb: null, memoryHeapUsedMb: null, uptimeSec: null, cpuUserMs: null, cpuSystemMs: null }
  }

  const memory = process.memoryUsage()
  const cpu = typeof process.cpuUsage === 'function' ? process.cpuUsage() : null
  return {
    memoryRssMb: Math.round(memory.rss / 1024 / 1024),
    memoryHeapUsedMb: Math.round(memory.heapUsed / 1024 / 1024),
    uptimeSec: Math.round(process.uptime()),
    cpuUserMs: cpu ? Math.round(cpu.user / 1000) : null,
    cpuSystemMs: cpu ? Math.round(cpu.system / 1000) : null,
  }
}

function wsEnvNames(network: string) {
  if (network === 'bep20') return ['QUICKNODE_BSC_WS_URL', 'BSC_WS_URL', 'BNB_WS_URL']
  if (network === 'erc20') return ['QUICKNODE_ETH_WS_URL', 'ETH_WS_URL', 'ETHEREUM_WS_URL']
  if (network === 'base') return ['BASE_WS_URL', 'BASE_RPC_WS_URL']
  return []
}

function getSolanaWsUrls() {
  return uniqueValues([
    process.env.SOLANA_WS_URL,
    process.env.NEXT_PUBLIC_SOLANA_WS_URL,
    process.env.SOLANA_RPC_URL?.replace(/^http/i, 'ws'),
    process.env.NEXT_PUBLIC_SOLANA_RPC_URL?.replace(/^http/i, 'ws'),
  ])
}

function confirmationEnvName(network: string) {
  if (network === 'bep20') return 'BEP20_REQUIRED_CONFIRMATIONS'
  if (network === 'erc20') return 'ERC20_REQUIRED_CONFIRMATIONS'
  if (network === 'base') return 'BASE_REQUIRED_CONFIRMATIONS'
  return 'DEPOSIT_REQUIRED_CONFIRMATIONS'
}

function defaultConfirmations(network: string) {
  if (network === 'erc20') return 12
  if (network === 'base') return 3
  return 5
}

function defaultBlockTimeMs(network: string) {
  if (network === 'erc20') return 12_000
  if (network === 'base') return 2_000
  return 3_000
}

function buildEvmEventConfigs() {
  return EVM_CHAIN_CONFIGS.map((config): EvmEventConfig => {
    const httpRpcUrls = uniqueValues([
      process.env[config.rpcUrlEnv],
      ...config.fallbackRpcUrls,
    ])
    const wsUrls = uniqueValues(wsEnvNames(config.network).map((name) => process.env[name]))
    return {
      network: config.network,
      asset: config.asset,
      httpRpcUrls,
      wsUrls,
      tokenContract: (process.env[config.contractEnv] ?? config.defaultContract).toLowerCase(),
      decimals: readNumberEnv(config.decimalsEnv, config.defaultDecimals),
      requiredConfirmations: readNumberEnv(
        confirmationEnvName(config.network),
        readNumberEnv('DEPOSIT_REQUIRED_CONFIRMATIONS', defaultConfirmations(config.network)),
      ),
      blockTimeMs: readNumberEnv(`${config.network.toUpperCase()}_BLOCK_TIME_MS`, defaultBlockTimeMs(config.network)),
    }
  })
}

function chunk<T>(items: T[], size: number) {
  const chunks: T[][] = []
  for (let index = 0; index < items.length; index += size) {
    chunks.push(items.slice(index, index + size))
  }
  return chunks
}

function createChainHealth(network: string, transport: Transport): ChainHealthSnapshot {
  return {
    network,
    transport,
    status: 'starting',
    currentBlock: null,
    lastHeartbeatAt: null,
    lastEventAt: null,
    lastDepositAt: null,
    lastProcessedTx: null,
    rpcLatencyMs: null,
    reconnectCount: 0,
    failedReconnects: 0,
    eventsReceived: 0,
    duplicatesIgnored: 0,
    depositsCredited: 0,
    pendingConfirmations: 0,
    processingQueue: 0,
    deadLetterQueueSize: 0,
    retryCount: 0,
    failedDeposits: 0,
    verificationFailures: 0,
    averageProcessingLatencyMs: null,
    fallbackActive: false,
    lastError: null,
  }
}

class EvmWebSocketChainListener {
  private ws: WebSocket | null = null
  private stopped = false
  private reconnectAttempt = 0
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null
  private addressRefreshTimer: ReturnType<typeof setInterval> | null = null
  private fallbackTimer: ReturnType<typeof setInterval> | null = null
  private readonly subscribedAddressTopics = new Set<string>()
  private readonly queue: ProcessingQueue

  constructor(
    private readonly supabase: SupabaseClient,
    private readonly config: EvmEventConfig,
    private readonly options: Required<Pick<DepositEventMonitorOptions, 'addressBatchSize' | 'heartbeatMs' | 'fallbackIntervalMs' | 'queueConcurrency' | 'queueMaxAttempts' | 'logger'>>,
    private readonly health: ChainHealthSnapshot,
    private readonly getEvmAddresses: () => Promise<UserAddressRow[]>,
  ) {
    this.queue = new ProcessingQueue({
      concurrency: this.options.queueConcurrency,
      maxAttempts: this.options.queueMaxAttempts,
      logger: this.options.logger,
      onComplete: (result) => {
        const stats = this.queue.getStats()
        this.health.processingQueue = stats.pending + stats.processing
        this.health.averageProcessingLatencyMs = stats.averageLatencyMs
        this.options.logger.info(`[deposit-monitor:${this.config.network}] verification complete`, result)
      },
      onRetry: (task) => {
        this.health.retryCount += 1
        this.health.lastError = task.error
        this.options.logger.warn(`[deposit-monitor:${this.config.network}] verification retry`, task)
      },
      onDeadLetter: (deadLetter) => {
        const stats = this.queue.getStats()
        this.health.deadLetterQueueSize = stats.deadLetter
        this.health.failedDeposits += 1
        this.health.lastError = deadLetter.error
        this.options.logger.error(`[deposit-monitor:${this.config.network}] dead letter`, deadLetter)
      },
    })
  }

  start() {
    this.stopped = false
    void this.runRecoveryScan('worker startup')
    if (!this.config.wsUrls.length) {
      this.options.logger.warn(`[deposit-monitor:${this.config.network}] WebSocket URL missing; using fallback scanner`)
      this.startFallback('WebSocket URL not configured')
      return
    }
    void this.connect()
  }

  stop() {
    this.stopped = true
    this.health.status = 'stopped'
    if (this.heartbeatTimer) clearInterval(this.heartbeatTimer)
    if (this.addressRefreshTimer) clearInterval(this.addressRefreshTimer)
    if (this.fallbackTimer) clearInterval(this.fallbackTimer)
    this.ws?.close()
    this.ws = null
  }

  private async connect() {
    if (this.stopped) return

    const wsUrl = this.config.wsUrls[this.reconnectAttempt % this.config.wsUrls.length]
    this.health.status = this.reconnectAttempt > 0 ? 'reconnecting' : 'starting'
    this.health.wsUrl = describeRpcUrl(wsUrl)

    try {
      const addresses = await this.getEvmAddresses()
      if (!addresses.length) {
        this.options.logger.warn(`[deposit-monitor:${this.config.network}] no active EVM deposit addresses`)
      }

      const ws = new WebSocket(wsUrl)
      this.ws = ws

      ws.onopen = () => {
        this.reconnectAttempt = 0
        this.health.status = 'connected'
        this.health.lastHeartbeatAt = nowIso()
        this.health.lastError = null
        this.subscribedAddressTopics.clear()
        this.options.logger.info(`[deposit-monitor:${this.config.network}] WebSocket connected`)
        this.subscribe(addresses)
        this.startHeartbeat()
        this.startAddressRefresh()
      }

      ws.onmessage = (event) => {
        this.handleMessage(String(event.data)).catch((error) => {
          this.health.lastError = cleanError(error)
          this.options.logger.error(`[deposit-monitor:${this.config.network}] message error`, error)
        })
      }

      ws.onerror = () => {
        this.health.status = 'error'
        this.health.lastError = 'WebSocket error'
        this.health.failedReconnects += 1
        this.startFallback('WebSocket error')
      }

      ws.onclose = () => {
        if (this.stopped) return
        this.options.logger.warn(`[deposit-monitor:${this.config.network}] WebSocket disconnected`)
        this.scheduleReconnect()
      }
    } catch (error) {
      this.health.lastError = cleanError(error)
      this.health.failedReconnects += 1
      this.scheduleReconnect()
    }
  }

  private subscribe(addresses: UserAddressRow[]) {
    const newTopics = addresses
      .map((row) => evmAddressToTopic(row.address))
      .filter((topic) => {
        if (this.subscribedAddressTopics.has(topic)) return false
        this.subscribedAddressTopics.add(topic)
        return true
      })
    const batches = chunk(newTopics, this.options.addressBatchSize)
    if (!batches.length) return

    batches.forEach((addressTopics, index) => {
      this.send({
        jsonrpc: '2.0',
        id: 1_000 + index,
        method: 'eth_subscribe',
        params: [
          'logs',
          {
            address: this.config.tokenContract,
            topics: [ERC20_TRANSFER_TOPIC, null, addressTopics],
          },
        ],
      })
    })
  }

  private send(payload: unknown) {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload))
    }
  }

  private startHeartbeat() {
    if (this.heartbeatTimer) clearInterval(this.heartbeatTimer)
    this.heartbeatTimer = setInterval(() => {
      this.send({ jsonrpc: '2.0', id: 9_001, method: 'eth_blockNumber', params: [] })
    }, this.options.heartbeatMs)
  }

  private startAddressRefresh() {
    if (this.addressRefreshTimer) clearInterval(this.addressRefreshTimer)
    this.addressRefreshTimer = setInterval(() => {
      this.refreshSubscriptions().catch((error) => {
        this.health.lastError = cleanError(error)
        this.options.logger.warn(`[deposit-monitor:${this.config.network}] address refresh failed`, {
          error: this.health.lastError,
        })
      })
    }, Math.max(30_000, this.options.fallbackIntervalMs))
  }

  private async refreshSubscriptions() {
    if (this.stopped || this.ws?.readyState !== WebSocket.OPEN) return
    const before = this.subscribedAddressTopics.size
    const addresses = await this.getEvmAddresses()
    this.subscribe(addresses)
    const added = this.subscribedAddressTopics.size - before
    if (added > 0) {
      this.options.logger.info(`[deposit-monitor:${this.config.network}] new deposit addresses subscribed`, { added })
      await this.runRecoveryScan('address refresh')
    }
  }

  private scheduleReconnect() {
    if (this.heartbeatTimer) clearInterval(this.heartbeatTimer)
    if (this.addressRefreshTimer) clearInterval(this.addressRefreshTimer)
    this.health.status = 'reconnecting'
    this.health.reconnectCount += 1
    this.reconnectAttempt += 1
    void this.runRecoveryScan('websocket reconnect')
    this.startFallback('WebSocket reconnecting')

    const delay = computeBackoffMs(this.reconnectAttempt)
    setTimeout(() => {
      if (this.stopped) return
      void this.connect()
    }, delay)
  }

  private startFallback(reason: string) {
    this.health.status = this.health.status === 'reconnecting' ? 'reconnecting' : 'fallback'
    this.health.transport = this.health.transport === 'websocket' ? 'websocket' : 'polling-fallback'
    this.health.fallbackActive = true
    this.health.lastError = reason
    if (this.fallbackTimer) return

    const run = async () => {
      try {
        this.health.lastHeartbeatAt = nowIso()
        const result = await scanForDeposits(this.supabase, undefined, 5_000, { addressNetworks: ['evm'] })
        this.mergeFallbackResult(result)
      } catch (error) {
        this.health.lastError = cleanError(error)
        this.health.failedReconnects += 1
      }
    }

    void run()
    this.fallbackTimer = setInterval(() => void run(), this.options.fallbackIntervalMs)
  }

  private stopFallback() {
    if (this.fallbackTimer) clearInterval(this.fallbackTimer)
    this.fallbackTimer = null
    this.health.fallbackActive = false
  }

  private async runRecoveryScan(reason: string) {
    try {
      this.options.logger.info(`[deposit-monitor:${this.config.network}] recovery scan started`, { reason })
      const result = await scanForDeposits(this.supabase, undefined, 5_000, { addressNetworks: ['evm'] })
      this.mergeFallbackResult(result)
      this.options.logger.info(`[deposit-monitor:${this.config.network}] recovery scan complete`, result)
    } catch (error) {
      this.health.lastError = cleanError(error)
      this.options.logger.warn(`[deposit-monitor:${this.config.network}] recovery scan failed`, {
        error: this.health.lastError,
      })
    }
  }

  private mergeFallbackResult(result: ScanResult) {
    if (result.depositsFound > 0) {
      this.health.depositsCredited += result.depositsFound
      this.health.lastDepositAt = nowIso()
    }
    if (result.errors.length) this.health.lastError = result.errors.slice(0, 2).join(' | ')
  }

  private async handleMessage(raw: string) {
    const message = JSON.parse(raw) as JsonRpcMessage
    if (message.error) {
      this.health.lastError = message.error.message ?? 'WebSocket RPC error'
      this.options.logger.error(`[deposit-monitor:${this.config.network}] WebSocket RPC error: ${this.health.lastError}`)
      if (this.ws) this.ws.close()
      return
    }

    if (message.id === 9_001 && typeof message.result === 'string') {
      this.health.currentBlock = Number(BigInt(message.result))
      this.health.lastHeartbeatAt = nowIso()
      if (this.health.status === 'connected') this.stopFallback()
      return
    }

    if (message.method !== 'eth_subscription' || !message.params?.result) return

    this.health.eventsReceived += 1
    this.health.lastEventAt = nowIso()
    this.processLog(message.params.result)
  }

  private processLog(log: EvmReceiptLog) {
    if (!log.transactionHash) return
    const inFlightKey = `${this.config.network}:${log.transactionHash.toLowerCase()}`
    const queued = this.queue.enqueue(inFlightKey, () => this.validateReceiptAndCredit(log.transactionHash ?? ''))
    if (!queued) {
      this.health.duplicatesIgnored += 1
      return
    }

    const stats = this.queue.getStats()
    this.health.processingQueue = stats.pending + stats.processing
    this.options.logger.info(`[deposit-monitor:${this.config.network}] deposit event queued`, {
      txHash: log.transactionHash,
      queue: this.health.processingQueue,
    })
  }

  private async validateReceiptAndCredit(txHash: string) {
    const addresses = await this.getEvmAddresses()
    const addressMap = new Map(addresses.map((row) => [row.address.toLowerCase(), row]))
    const receipt = await this.rpcWithLatency<EvmReceipt | null>('eth_getTransactionReceipt', [txHash])
    if (!receipt) {
      this.health.verificationFailures += 1
      throw new Error('Transaction receipt not found')
    }
    if (receipt.status !== '0x1') {
      this.health.verificationFailures += 1
      throw new Error('Transaction reverted')
    }

    const txBlock = receipt.blockNumber ? BigInt(receipt.blockNumber) : null
    if (txBlock) {
      const latestHex = await this.rpcWithLatency<string>('eth_blockNumber', [])
      const latestBlock = BigInt(latestHex)
      this.health.currentBlock = Number(latestBlock)
      if (!hasRequiredConfirmations(latestBlock, txBlock, this.config.requiredConfirmations)) {
        this.health.pendingConfirmations += 1
        const confirmationCount = latestBlock >= txBlock ? latestBlock - txBlock + BigInt(1) : BigInt(0)
        throw new Error(`Waiting for confirmations (${confirmationCount}/${this.config.requiredConfirmations})`)
      }
    }

    let creditedCount = 0
    for (const receiptLog of receipt.logs ?? []) {
      const parsed = parseEvmDepositLog(receiptLog, {
        network: this.config.network,
        asset: this.config.asset,
        tokenContract: this.config.tokenContract,
        decimals: this.config.decimals,
        addressesByLowercase: addressMap,
      })
      if (!parsed) continue

      const deposit: DepositCandidate = {
        addressId: parsed.addressId,
        userId: parsed.userId,
        network: parsed.network,
        asset: parsed.asset,
        txHash: parsed.txHash,
        logIndex: parsed.logIndex,
        amount: parsed.amount,
      }

      const credited = await creditDeposit(this.supabase, deposit)
      if (credited) {
        creditedCount += 1
        this.health.depositsCredited += 1
        this.health.lastDepositAt = nowIso()
        this.health.lastProcessedTx = txHash
        this.options.logger.info(`[deposit-monitor:${this.config.network}] deposit credited`, {
          txHash,
          amount: deposit.amount,
          asset: deposit.asset,
        })
      } else {
        this.health.duplicatesIgnored += 1
        this.options.logger.info(`[deposit-monitor:${this.config.network}] duplicate ignored`, { txHash })
      }
    }

    if (creditedCount === 0) {
      this.health.duplicatesIgnored += 1
      this.health.verificationFailures += 1
      this.options.logger.warn(`[deposit-monitor:${this.config.network}] verification produced no creditable deposits`, { txHash })
    }
  }



  private async rpcWithLatency<T>(method: string, params: unknown[]) {
    const startedAt = performance.now()
    const errors: string[] = []

    for (const rpcUrl of this.config.httpRpcUrls) {
      try {
        const result = await evmRpc<T>(rpcUrl, method, params)
        this.health.rpcLatencyMs = Math.round(performance.now() - startedAt)
        return result
      } catch (error) {
        errors.push(`${describeRpcUrl(rpcUrl)}: ${cleanError(error)}`)
      }
    }

    throw new Error(errors.join(' | ') || `${method} failed`)
  }
}

class TronDepositListener {
  private timer: ReturnType<typeof setInterval> | null = null
  private stopped = false

  constructor(
    private readonly supabase: SupabaseClient,
    private readonly fallbackIntervalMs: number,
    private readonly health: ChainHealthSnapshot,
    private readonly logger: Pick<Console, 'info' | 'warn' | 'error'>,
  ) {}

  start() {
    this.stopped = false
    this.health.status = 'fallback'
    const run = async () => {
      if (this.stopped) return
      try {
        this.health.lastHeartbeatAt = nowIso()
        const result = await scanForDeposits(this.supabase, undefined, 5_000, { addressNetworks: ['trc20'] })
        this.health.eventsReceived += result.scanned
        if (result.depositsFound > 0) {
          this.health.depositsCredited += result.depositsFound
          this.health.lastDepositAt = nowIso()
          this.logger.info('[deposit-monitor:trc20] deposits credited', { count: result.depositsFound })
        }
        if (result.errors.length) this.health.lastError = result.errors.slice(0, 2).join(' | ')
      } catch (error) {
        this.health.status = 'error'
        this.health.lastError = cleanError(error)
      }
    }

    void run()
    this.timer = setInterval(() => void run(), this.fallbackIntervalMs)
  }

  stop() {
    this.stopped = true
    this.health.status = 'stopped'
    if (this.timer) clearInterval(this.timer)
  }
}

class SolanaDepositListener {
  private ws: WebSocket | null = null
  private stopped = false
  private reconnectAttempt = 0
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null
  private addressRefreshTimer: ReturnType<typeof setInterval> | null = null
  private fallbackTimer: ReturnType<typeof setInterval> | null = null
  private readonly subscribedAddresses = new Set<string>()

  constructor(
    private readonly supabase: SupabaseClient,
    private readonly options: Required<Pick<DepositEventMonitorOptions, 'fallbackIntervalMs' | 'heartbeatMs' | 'logger'>>,
    private readonly health: ChainHealthSnapshot,
    private readonly getSolAddresses: () => Promise<UserAddressRow[]>,
  ) {}

  start() {
    this.stopped = false
    void this.runRecoveryScan('worker startup')
    if (!getSolanaWsUrls().length) {
      this.startFallback('Solana WebSocket URL not configured')
      return
    }
    void this.connect()
  }

  stop() {
    this.stopped = true
    this.health.status = 'stopped'
    if (this.heartbeatTimer) clearInterval(this.heartbeatTimer)
    if (this.addressRefreshTimer) clearInterval(this.addressRefreshTimer)
    if (this.fallbackTimer) clearInterval(this.fallbackTimer)
    this.ws?.close()
  }

  private async connect() {
    if (this.stopped) return
    const wsUrls = getSolanaWsUrls()
    const wsUrl = wsUrls[this.reconnectAttempt % wsUrls.length]
    this.health.status = this.reconnectAttempt > 0 ? 'reconnecting' : 'starting'
    this.health.wsUrl = describeRpcUrl(wsUrl)

    try {
      const addresses = await this.getSolAddresses()
      const subscriptionAddresses = await this.getSubscriptionAddresses(addresses)
      const ws = new WebSocket(wsUrl)
      this.ws = ws

      ws.onopen = () => {
        this.reconnectAttempt = 0
        this.health.status = 'connected'
        this.health.lastHeartbeatAt = nowIso()
        this.health.lastError = null
        this.subscribedAddresses.clear()
        this.options.logger.info('[deposit-monitor:sol] WebSocket connected')
        this.subscribe(subscriptionAddresses)
        this.startHeartbeat()
        this.startAddressRefresh()
      }

      ws.onmessage = (event) => {
        this.handleMessage(String(event.data)).catch((error) => {
          this.health.lastError = cleanError(error)
          this.options.logger.error('[deposit-monitor:sol] message error', error)
        })
      }

      ws.onerror = () => {
        this.health.status = 'error'
        this.health.failedReconnects += 1
        this.health.lastError = 'Solana WebSocket error'
        this.startFallback('Solana WebSocket error')
      }

      ws.onclose = () => {
        if (this.stopped) return
        this.options.logger.warn('[deposit-monitor:sol] WebSocket disconnected')
        this.scheduleReconnect()
      }
    } catch (error) {
      this.health.failedReconnects += 1
      this.health.lastError = cleanError(error)
      this.scheduleReconnect()
    }
  }

  private async getSubscriptionAddresses(rows: UserAddressRow[]) {
    const { PublicKey } = await import('@solana/web3.js')
    const { getAssociatedTokenAddress } = await import('@solana/spl-token')
    const mint = new PublicKey(process.env.SOLANA_USDT_MINT || 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB')
    const addresses: string[] = []

    for (const row of rows) {
      addresses.push(row.address)
      try {
        const ata = await getAssociatedTokenAddress(mint, new PublicKey(row.address))
        addresses.push(ata.toBase58())
      } catch (error) {
        this.health.lastError = cleanError(error)
      }
    }

    return uniqueValues(addresses)
  }

  private async subscribe(addresses: string[]) {
    const before = this.subscribedAddresses.size
    const newAddresses = addresses.filter((address) => {
      if (this.subscribedAddresses.has(address)) return false
      this.subscribedAddresses.add(address)
      return true
    })

    for (let i = 0; i < newAddresses.length; i++) {
      if (this.stopped || this.ws?.readyState !== WebSocket.OPEN) break
      this.send({
        jsonrpc: '2.0',
        id: 2_000 + before + i,
        method: 'accountSubscribe',
        params: [newAddresses[i], { encoding: 'jsonParsed', commitment: 'confirmed' }],
      })
      // Throttle: 5 requests per second
      if (i % 5 === 4) {
        await new Promise((resolve) => setTimeout(resolve, 1000))
      }
    }
  }

  private send(payload: unknown) {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload))
    }
  }

  private startHeartbeat() {
    if (this.heartbeatTimer) clearInterval(this.heartbeatTimer)
    this.heartbeatTimer = setInterval(() => {
      this.send({ jsonrpc: '2.0', id: 9_002, method: 'getSlot', params: [{ commitment: 'confirmed' }] })
    }, this.options.heartbeatMs)
  }

  private startAddressRefresh() {
    if (this.addressRefreshTimer) clearInterval(this.addressRefreshTimer)
    this.addressRefreshTimer = setInterval(() => {
      this.refreshSubscriptions().catch((error) => {
        this.health.lastError = cleanError(error)
        this.options.logger.warn('[deposit-monitor:sol] address refresh failed', { error: this.health.lastError })
      })
    }, Math.max(30_000, this.options.fallbackIntervalMs))
  }

  private async refreshSubscriptions() {
    if (this.stopped || this.ws?.readyState !== WebSocket.OPEN) return
    const before = this.subscribedAddresses.size
    const addresses = await this.getSubscriptionAddresses(await this.getSolAddresses())
    await this.subscribe(addresses)
    const added = this.subscribedAddresses.size - before
    if (added > 0) {
      this.options.logger.info('[deposit-monitor:sol] new deposit addresses subscribed', { added })
      await this.runRecoveryScan('address refresh')
    }
  }

  private scheduleReconnect() {
    if (this.heartbeatTimer) clearInterval(this.heartbeatTimer)
    if (this.addressRefreshTimer) clearInterval(this.addressRefreshTimer)
    this.health.status = 'reconnecting'
    this.health.reconnectCount += 1
    this.reconnectAttempt += 1
    void this.runRecoveryScan('websocket reconnect')
    this.startFallback('Solana WebSocket reconnecting')
    const delay = computeBackoffMs(this.reconnectAttempt)
    setTimeout(() => {
      if (!this.stopped) void this.connect()
    }, delay)
  }

  private async handleMessage(raw: string) {
    const message = JSON.parse(raw) as SolanaRpcMessage
    if (message.error) {
      this.health.lastError = message.error.message ?? 'Solana WebSocket RPC error'
      this.options.logger.error(`[deposit-monitor:sol] WebSocket RPC error: ${this.health.lastError}`)
      if (this.ws) this.ws.close()
      return
    }

    if (message.method === 'accountNotification') {
      this.health.eventsReceived += 1
      this.health.lastEventAt = nowIso()
      await this.runRecoveryScan('account notification')
      return
    }

    if (message.id === 9_002 && typeof message.result === 'number') {
      this.health.currentBlock = message.result
      this.health.lastHeartbeatAt = nowIso()
      this.stopFallback()
    }
  }

  private startFallback(reason: string) {
    this.health.status = this.health.status === 'reconnecting' ? 'reconnecting' : 'fallback'
    this.health.transport = this.health.transport === 'solana-websocket' ? 'solana-websocket' : 'polling-fallback'
    this.health.fallbackActive = true
    this.health.lastError = reason
    if (this.fallbackTimer) return

    const run = () => this.runRecoveryScan('fallback scan')
    void run()
    this.fallbackTimer = setInterval(() => void run(), this.options.fallbackIntervalMs)
  }

  private stopFallback() {
    if (this.fallbackTimer) clearInterval(this.fallbackTimer)
    this.fallbackTimer = null
    this.health.fallbackActive = false
  }

  private async runRecoveryScan(reason: string) {
    try {
      this.options.logger.info('[deposit-monitor:sol] scan started', { reason })
      const result = await scanForDeposits(this.supabase, undefined, undefined, { addressNetworks: ['sol'] })
      this.health.lastHeartbeatAt = nowIso()
      if (result.depositsFound > 0) {
        this.health.depositsCredited += result.depositsFound
        this.health.lastDepositAt = nowIso()
      }
      if (result.errors.length) this.health.lastError = result.errors.slice(0, 2).join(' | ')
      this.options.logger.info('[deposit-monitor:sol] scan complete', result)
    } catch (error) {
      this.health.failedDeposits += 1
      this.health.lastError = cleanError(error)
      this.options.logger.warn('[deposit-monitor:sol] scan failed', { error: this.health.lastError })
    }
  }
}

export class DepositEventMonitor {
  private readonly startedAt = nowIso()
  private readonly options: Required<DepositEventMonitorOptions>
  private readonly chainHealth: ChainHealthSnapshot[]
  private readonly listeners: Array<{ start: () => void; stop: () => void }> = []
  private healthTimer: ReturnType<typeof setInterval> | null = null
  private addressCache: { expiresAt: number; rows: UserAddressRow[] } | null = null

  constructor(private readonly supabase: SupabaseClient, options: DepositEventMonitorOptions = {}) {
    this.options = {
      addressBatchSize: options.addressBatchSize ?? DEFAULT_ADDRESS_BATCH_SIZE,
      heartbeatMs: options.heartbeatMs ?? DEFAULT_HEARTBEAT_MS,
      fallbackIntervalMs: options.fallbackIntervalMs ?? DEFAULT_FALLBACK_INTERVAL_MS,
      healthPublishMs: options.healthPublishMs ?? DEFAULT_HEALTH_PUBLISH_MS,
      queueConcurrency: options.queueConcurrency ?? DEFAULT_QUEUE_CONCURRENCY,
      queueMaxAttempts: options.queueMaxAttempts ?? DEFAULT_QUEUE_MAX_ATTEMPTS,
      logger: options.logger ?? console,
    }

    const evmConfigs = buildEvmEventConfigs()
    this.chainHealth = [
      ...evmConfigs.map((config) => createChainHealth(config.network, 'websocket')),
      createChainHealth('sol', 'solana-websocket'),
      createChainHealth('trc20', 'tron-api'),
    ]

    for (const config of evmConfigs) {
      const health = this.chainHealth.find((item) => item.network === config.network)
      if (!health) continue
      this.listeners.push(
        new EvmWebSocketChainListener(
          this.supabase,
          config,
          this.options,
          health,
          () => this.getAddresses('evm'),
        ),
      )
    }

    const tronHealth = this.chainHealth.find((item) => item.network === 'trc20')
    if (tronHealth) {
      this.listeners.push(
        new TronDepositListener(this.supabase, this.options.fallbackIntervalMs, tronHealth, this.options.logger),
      )
    }

    const solHealth = this.chainHealth.find((item) => item.network === 'sol')
    if (solHealth) {
      this.listeners.push(
        new SolanaDepositListener(
          this.supabase,
          this.options,
          solHealth,
          () => this.getAddresses('sol'),
        ),
      )
    }
  }

  start() {
    this.options.logger.info('[deposit-monitor] starting event-driven deposit monitor')
    this.listeners.forEach((listener) => listener.start())
    this.healthTimer = setInterval(() => void this.publishHealth(), this.options.healthPublishMs)
    void this.publishHealth()
  }

  async stop() {
    this.listeners.forEach((listener) => listener.stop())
    if (this.healthTimer) clearInterval(this.healthTimer)
    await this.publishHealth('stopped')
  }

  getHealth(statusOverride?: MonitorStatus): DepositMonitorHealthSnapshot {
    const totals = this.chainHealth.reduce(
      (acc, chain) => ({
        eventsReceived: acc.eventsReceived + chain.eventsReceived,
        depositsCredited: acc.depositsCredited + chain.depositsCredited,
        duplicatesIgnored: acc.duplicatesIgnored + chain.duplicatesIgnored,
        pendingConfirmations: acc.pendingConfirmations + chain.pendingConfirmations,
        processingQueue: acc.processingQueue + chain.processingQueue,
        deadLetterQueueSize: acc.deadLetterQueueSize + chain.deadLetterQueueSize,
        reconnectCount: acc.reconnectCount + chain.reconnectCount,
        failedReconnects: acc.failedReconnects + chain.failedReconnects,
        retryCount: acc.retryCount + chain.retryCount,
        failedDeposits: acc.failedDeposits + chain.failedDeposits,
        verificationFailures: acc.verificationFailures + chain.verificationFailures,
      }),
      {
        eventsReceived: 0,
        depositsCredited: 0,
        duplicatesIgnored: 0,
        pendingConfirmations: 0,
        processingQueue: 0,
        deadLetterQueueSize: 0,
        reconnectCount: 0,
        failedReconnects: 0,
        retryCount: 0,
        failedDeposits: 0,
        verificationFailures: 0,
      },
    )

    const hasConnected = this.chainHealth.some((chain) => chain.status === 'connected')
    const hasRecovering = this.chainHealth.some((chain) => chain.status === 'reconnecting' || chain.status === 'fallback')
    const hasError = this.chainHealth.some((chain) => chain.status === 'error')

    return {
      version: 1,
      mode: 'event-driven',
      status:
        statusOverride ??
        (hasError ? 'error' : hasConnected ? 'connected' : hasRecovering ? 'fallback' : 'starting'),
      startedAt: this.startedAt,
      updatedAt: nowIso(),
      processId: typeof process !== 'undefined' ? process.pid : null,
      chains: this.chainHealth,
      totals,
      runtime: readRuntimeMemory(),
    }
  }

  private async getAddresses(network: UserAddressRow['network']) {
    if (this.addressCache && this.addressCache.expiresAt > Date.now()) {
      return this.addressCache.rows.filter((row) => row.network === network)
    }

    const { data, error } = await this.supabase
      .from('user_deposit_addresses')
      .select('id, user_id, network, address, derivation_index')
      .eq('is_active', true)
      .not('address', 'like', 'pending_%')

    if (error) throw new Error(error.message)

    const rows = (data ?? []) as UserAddressRow[]
    this.addressCache = {
      rows,
      expiresAt: Date.now() + 60_000,
    }
    return rows.filter((row) => row.network === network)
  }

  private async publishHealth(statusOverride?: MonitorStatus) {
    const snapshot = this.getHealth(statusOverride)
    const { error } = await this.supabase.from('platform_settings').upsert(
      {
        key: HEALTH_SETTINGS_KEY,
        value: snapshot,
        updated_at: snapshot.updatedAt,
      },
      { onConflict: 'key' },
    )

    if (error) {
      this.options.logger.warn('[deposit-monitor] health publish failed', error.message)
    }
  }
}

export { HEALTH_SETTINGS_KEY, confirmationCount }
