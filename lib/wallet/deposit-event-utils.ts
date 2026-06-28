import {
  ERC20_TRANSFER_TOPIC,
  parseTokenUnits,
  type DepositCandidate,
  type UserAddressRow,
} from './deposit-monitor'

export type EvmLogLike = {
  address?: string
  blockNumber?: string
  transactionHash?: string
  logIndex?: string
  topics?: string[]
  data?: string
}

export type EvmDepositParseContext = {
  network: string
  asset: string
  tokenContract: string
  decimals: number
  addressesByLowercase: Map<string, UserAddressRow>
  minAmount?: number
}

export type ParsedEvmDeposit = DepositCandidate & {
  blockNumber: bigint | null
  receiverAddress: string
}

export function normalizeEvmAddress(value: string | undefined) {
  return (value ?? '').trim().toLowerCase()
}

export function evmAddressToTopic(address: string) {
  const normalized = normalizeEvmAddress(address)
  if (!/^0x[a-f0-9]{40}$/.test(normalized)) {
    throw new Error('Invalid EVM address.')
  }
  return `0x000000000000000000000000${normalized.slice(2)}`
}

export function evmTopicToAddress(topic: string | undefined) {
  const normalized = normalizeEvmAddress(topic)
  if (!/^0x[a-f0-9]{64}$/.test(normalized)) return ''
  return `0x${normalized.slice(-40)}`
}

export function parseEvmDepositLog(
  log: EvmLogLike,
  context: EvmDepositParseContext,
): ParsedEvmDeposit | null {
  const topics = log.topics ?? []
  if (!log.transactionHash || !log.data || log.data === '0x') return null
  if (normalizeEvmAddress(log.address) !== normalizeEvmAddress(context.tokenContract)) return null
  if (normalizeEvmAddress(topics[0]) !== ERC20_TRANSFER_TOPIC) return null

  const receiverAddress = evmTopicToAddress(topics[2])
  if (!receiverAddress) return null

  const receiver = context.addressesByLowercase.get(receiverAddress)
  if (!receiver) return null

  let rawAmount: bigint
  try {
    rawAmount = BigInt(log.data)
  } catch {
    return null
  }

  if (rawAmount <= BigInt(0)) return null

  const amount = parseTokenUnits(rawAmount, context.decimals)
  if (amount < (context.minAmount ?? 0.001)) return null

  return {
    addressId: receiver.id,
    userId: receiver.user_id,
    network: context.network,
    asset: context.asset,
    txHash: log.transactionHash,
    logIndex: log.logIndex ? parseInt(log.logIndex, 16) : 0,
    amount,
    blockNumber: log.blockNumber ? BigInt(log.blockNumber) : null,
    receiverAddress,
  }
}

export function hasRequiredConfirmations(
  latestBlock: bigint,
  txBlock: bigint | null,
  requiredConfirmations: number,
) {
  if (!txBlock || txBlock <= BigInt(0)) return false
  const confirmations = latestBlock >= txBlock ? latestBlock - txBlock + BigInt(1) : BigInt(0)
  return confirmations >= BigInt(Math.max(1, requiredConfirmations))
}

export function confirmationCount(latestBlock: bigint, txBlock: bigint | null) {
  if (!txBlock || txBlock <= BigInt(0) || latestBlock < txBlock) return 0
  return Number(latestBlock - txBlock + BigInt(1))
}

export function computeBackoffMs(
  attempt: number,
  options: { baseMs?: number; maxMs?: number; jitterRatio?: number } = {},
) {
  const baseMs = options.baseMs ?? 1_000
  const maxMs = options.maxMs ?? 60_000
  const jitterRatio = options.jitterRatio ?? 0.2
  const exponential = Math.min(maxMs, baseMs * 2 ** Math.max(0, attempt))
  const jitter = exponential * jitterRatio
  return Math.round(exponential - jitter + Math.random() * jitter * 2)
}

export class ProcessingSet {
  private readonly keys = new Set<string>()

  begin(key: string) {
    if (this.keys.has(key)) return false
    this.keys.add(key)
    return true
  }

  end(key: string) {
    this.keys.delete(key)
  }

  get size() {
    return this.keys.size
  }
}

export type QueueTaskResult = {
  id: string
  attempts: number
  latencyMs: number
}

export type QueueDeadLetter = QueueTaskResult & {
  error: string
  failedAt: string
}

type QueueTask = {
  id: string
  attempts: number
  run: () => Promise<void>
  queuedAt: number
}

export type ProcessingQueueOptions = {
  concurrency?: number
  maxAttempts?: number
  retryBaseMs?: number
  retryMaxMs?: number
  logger?: Pick<Console, 'warn' | 'error'>
  onComplete?: (result: QueueTaskResult) => void
  onRetry?: (task: { id: string; attempts: number; error: string }) => void
  onDeadLetter?: (deadLetter: QueueDeadLetter) => void
}

export class ProcessingQueue {
  private readonly concurrency: number
  private readonly maxAttempts: number
  private readonly retryBaseMs: number
  private readonly retryMaxMs: number
  private readonly logger: Pick<Console, 'warn' | 'error'>
  private readonly onComplete?: ProcessingQueueOptions['onComplete']
  private readonly onRetry?: ProcessingQueueOptions['onRetry']
  private readonly onDeadLetter?: ProcessingQueueOptions['onDeadLetter']
  private readonly pending: QueueTask[] = []
  private readonly queuedKeys = new Set<string>()
  private readonly runningKeys = new Set<string>()
  private readonly deadLetters: QueueDeadLetter[] = []
  private activeCount = 0
  private completedCount = 0
  private retryCount = 0
  private failedCount = 0
  private totalLatencyMs = 0

  constructor(options: ProcessingQueueOptions = {}) {
    this.concurrency = Math.max(1, options.concurrency ?? 8)
    this.maxAttempts = Math.max(1, options.maxAttempts ?? 5)
    this.retryBaseMs = Math.max(50, options.retryBaseMs ?? 1_000)
    this.retryMaxMs = Math.max(this.retryBaseMs, options.retryMaxMs ?? 60_000)
    this.logger = options.logger ?? console
    this.onComplete = options.onComplete
    this.onRetry = options.onRetry
    this.onDeadLetter = options.onDeadLetter
  }

  enqueue(id: string, run: () => Promise<void>) {
    if (this.queuedKeys.has(id) || this.runningKeys.has(id)) return false
    this.pending.push({ id, run, attempts: 0, queuedAt: Date.now() })
    this.queuedKeys.add(id)
    this.drain()
    return true
  }

  private drain() {
    while (this.activeCount < this.concurrency && this.pending.length > 0) {
      const task = this.pending.shift()
      if (!task) return
      this.queuedKeys.delete(task.id)
      this.runningKeys.add(task.id)
      this.activeCount += 1
      void this.execute(task)
    }
  }

  private async execute(task: QueueTask) {
    task.attempts += 1
    const startedAt = Date.now()

    try {
      await task.run()
      const latencyMs = Date.now() - task.queuedAt
      this.completedCount += 1
      this.totalLatencyMs += latencyMs
      this.onComplete?.({ id: task.id, attempts: task.attempts, latencyMs })
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      if (task.attempts < this.maxAttempts) {
        this.retryCount += 1
        this.onRetry?.({ id: task.id, attempts: task.attempts, error: message })
        const delay = computeBackoffMs(task.attempts - 1, {
          baseMs: this.retryBaseMs,
          maxMs: this.retryMaxMs,
        })
        setTimeout(() => {
          this.pending.push(task)
          this.queuedKeys.add(task.id)
          this.drain()
        }, delay)
      } else {
        this.failedCount += 1
        const deadLetter = {
          id: task.id,
          attempts: task.attempts,
          latencyMs: Date.now() - startedAt,
          error: message,
          failedAt: new Date().toISOString(),
        }
        this.deadLetters.push(deadLetter)
        if (this.deadLetters.length > 500) this.deadLetters.shift()
        this.logger.error('[deposit-monitor] task moved to dead letter queue', deadLetter)
        this.onDeadLetter?.(deadLetter)
      }
    } finally {
      this.runningKeys.delete(task.id)
      this.activeCount = Math.max(0, this.activeCount - 1)
      this.drain()
    }
  }

  getStats() {
    return {
      pending: this.pending.length,
      processing: this.activeCount,
      deadLetter: this.deadLetters.length,
      completed: this.completedCount,
      retries: this.retryCount,
      failed: this.failedCount,
      averageLatencyMs:
        this.completedCount > 0 ? Math.round(this.totalLatencyMs / this.completedCount) : null,
    }
  }

  getDeadLetters() {
    return [...this.deadLetters]
  }
}
