import {
  alertTemplate,
  depositBatchTemplate,
  depositTemplate,
  orderTemplate,
  sweepTemplate,
  walletTemplate,
  withdrawalTemplate,
  type DepositTemplateInput,
} from './templates'
import { sendTelegramMessageToAdmins } from './client'

type Logger = Pick<Console, 'info' | 'warn' | 'error'>

type QueuedNotification = {
  id: string
  text: string
  attempt: number
  disableNotification?: boolean
}

type DepositBufferItem = DepositTemplateInput & {
  numericAmount: number
}

const MAX_ATTEMPTS = readPositiveInt('TELEGRAM_NOTIFY_MAX_ATTEMPTS', 4)
const RETRY_BASE_MS = readPositiveInt('TELEGRAM_NOTIFY_RETRY_BASE_MS', 1_000)
const BATCH_WINDOW_MS = readPositiveInt('TELEGRAM_NOTIFY_BATCH_WINDOW_MS', 3_000)
const LARGE_DEPOSIT_THRESHOLD = readPositiveNumber('TELEGRAM_LARGE_DEPOSIT_THRESHOLD', 10_000)

const queue: QueuedNotification[] = []
const depositBuffer: DepositBufferItem[] = []
let processing = false
let depositFlushTimer: ReturnType<typeof setTimeout> | null = null
let logger: Logger = console

function readPositiveInt(name: string, fallback: number) {
  const value = Number.parseInt(process.env[name] ?? '', 10)
  return Number.isFinite(value) && value > 0 ? value : fallback
}

function readPositiveNumber(name: string, fallback: number) {
  const value = Number(process.env[name] ?? '')
  return Number.isFinite(value) && value > 0 ? value : fallback
}

function notificationId() {
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`
}

function backoffMs(attempt: number) {
  return Math.min(30_000, RETRY_BASE_MS * 2 ** Math.max(0, attempt - 1))
}

export function setTelegramNotificationLogger(nextLogger: Logger) {
  logger = nextLogger
}

export function getTelegramNotificationQueueSize() {
  return queue.length + depositBuffer.length + (processing ? 1 : 0)
}

export function notify(text: string, options: { disableNotification?: boolean } = {}) {
  queue.push({
    id: notificationId(),
    text,
    attempt: 0,
    disableNotification: options.disableNotification,
  })
  void drainQueue()
}

async function drainQueue() {
  if (processing) return
  processing = true

  try {
    while (queue.length) {
      const item = queue.shift()
      if (!item) continue
      const results = await sendTelegramMessageToAdmins(item.text, {
        disableNotification: item.disableNotification,
      })
      const failed = results.filter((result) => !result.ok && !result.skipped)
      const skipped = results.every((result) => result.skipped)

      if (!failed.length) {
        logger.info('[telegram] sent', { id: item.id, skipped })
        continue
      }

      item.attempt += 1
      if (item.attempt >= MAX_ATTEMPTS) {
        logger.error('[telegram] failed', {
          id: item.id,
          attempts: item.attempt,
          errors: failed.map((result) => result.error).filter(Boolean),
        })
        continue
      }

      logger.warn('[telegram] retried', {
        id: item.id,
        attempt: item.attempt,
        errors: failed.map((result) => result.error).filter(Boolean),
      })
      await new Promise((resolve) => setTimeout(resolve, backoffMs(item.attempt)))
      queue.unshift(item)
    }
  } finally {
    processing = false
  }
}

function scheduleDepositFlush() {
  if (depositFlushTimer) return
  depositFlushTimer = setTimeout(() => {
    depositFlushTimer = null
    flushDepositBuffer()
  }, BATCH_WINDOW_MS)
}

export function flushDepositBuffer() {
  if (!depositBuffer.length) return
  const items = depositBuffer.splice(0, depositBuffer.length)

  if (items.length === 1) {
    const [item] = items
    notify(depositTemplate({ ...item, large: item.large ?? item.numericAmount >= LARGE_DEPOSIT_THRESHOLD }))
    return
  }

  const totalAmount = items.reduce((sum, item) => sum + item.numericAmount, 0)
  notify(
    depositBatchTemplate({
      count: items.length,
      totalAmount,
      asset: items[0]?.asset ?? 'USDT',
      networks: Array.from(new Set(items.map((item) => item.network).filter(Boolean))),
      largeCount: items.filter((item) => item.numericAmount >= LARGE_DEPOSIT_THRESHOLD).length,
    }),
  )
}

export function notifyDeposit(input: DepositTemplateInput) {
  const numericAmount = Number(input.amount)
  depositBuffer.push({
    ...input,
    numericAmount: Number.isFinite(numericAmount) ? numericAmount : 0,
    large: input.large ?? (Number.isFinite(numericAmount) && numericAmount >= LARGE_DEPOSIT_THRESHOLD),
  })
  scheduleDepositFlush()
}

export function notifyOrder(input: Parameters<typeof orderTemplate>[0]) {
  notify(orderTemplate(input))
}

export function notifyWallet(input: Parameters<typeof walletTemplate>[0]) {
  notify(walletTemplate(input))
}

export function notifyWithdrawal(input: Parameters<typeof withdrawalTemplate>[0]) {
  notify(withdrawalTemplate(input))
}

export function notifySweep(input: Parameters<typeof sweepTemplate>[0]) {
  notify(sweepTemplate(input))
}

export function notifyHealthAlert(title: string, fields: Record<string, string | number | boolean | null | undefined> = {}) {
  notify(alertTemplate(title, fields))
}
