export type TelegramEventKind =
  | 'deposit_confirmed'
  | 'large_deposit'
  | 'order_created'
  | 'order_cancelled'
  | 'order_completed'
  | 'wallet_connected'
  | 'withdrawal_requested'
  | 'withdrawal_approved'
  | 'withdrawal_completed'
  | 'sweep_completed'
  | 'worker_offline'
  | 'rpc_disconnected'
  | 'websocket_disconnected'
  | 'fallback_activated'
  | 'recovery_scan_started'
  | 'recovery_scan_completed'
  | 'admin_login'
  | 'failed_admin_login'

export type TemplateValue = string | number | boolean | Date | null | undefined

export function escapeHtml(value: TemplateValue) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

export function shortHash(value: TemplateValue, head = 8, tail = 6) {
  const text = String(value ?? '')
  if (text.length <= head + tail + 3) return text
  return `${text.slice(0, head)}...${text.slice(-tail)}`
}

export function formatAmount(value: TemplateValue, asset = '') {
  const numeric = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(numeric)) return escapeHtml(value)
  const formatted = new Intl.NumberFormat('en-US', {
    maximumFractionDigits: 8,
  }).format(numeric)
  return `${formatted}${asset ? ` ${escapeHtml(asset)}` : ''}`
}

export function formatInr(value: TemplateValue) {
  const numeric = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(numeric)) return escapeHtml(value)
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(numeric)
}

export function formatUsd(value: TemplateValue) {
  const numeric = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(numeric)) return escapeHtml(value)
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 2,
  }).format(numeric)
}

export function formatUtc(value: TemplateValue = new Date().toISOString()) {
  const date = value instanceof Date ? value : new Date(String(value ?? ''))
  if (!Number.isFinite(date.getTime())) return escapeHtml(value)
  return date.toISOString().replace('T', ' ').replace(/\.\d{3}Z$/, ' UTC')
}

export function kv(label: string, value: TemplateValue) {
  if (value === undefined || value === null || value === '') return ''
  return `<b>${escapeHtml(label)}:</b>\n${escapeHtml(value)}`
}

export function lines(parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join('\n\n')
}

export type DepositTemplateInput = {
  amount: number | string
  asset?: string
  network: string
  user?: string | null
  wallet?: string | null
  txHash?: string | null
  status?: string | null
  confirmedAt?: string | null
  large?: boolean
}

export function depositTemplate(input: DepositTemplateInput) {
  return lines([
    input.large ? '<b>🚨 LARGE DEPOSIT ALERT</b>' : '<b>🟢 New Deposit</b>',
    kv('Amount', formatAmount(input.amount, input.asset ?? 'USDT')),
    kv('Network', input.network),
    kv('User', input.user),
    kv('Wallet', input.wallet ? shortHash(input.wallet) : null),
    kv('Tx', input.txHash ? shortHash(input.txHash) : null),
    kv('Status', input.status ?? 'Confirmed'),
    kv('Time', formatUtc(input.confirmedAt ?? new Date().toISOString())),
  ])
}

export function depositBatchTemplate(input: {
  count: number
  totalAmount: number
  asset?: string
  networks: string[]
  largeCount?: number
}) {
  return lines([
    '<b>🟢 Deposit Batch</b>',
    kv('Deposits', input.count),
    kv('Total', formatAmount(input.totalAmount, input.asset ?? 'USDT')),
    kv('Networks', input.networks.join(', ')),
    input.largeCount ? kv('Large deposits', input.largeCount) : null,
    kv('Time', formatUtc()),
  ])
}

export function orderTemplate(input: {
  title: string
  orderId?: string | null
  amount?: number | string | null
  inrAmount?: number | string | null
  network?: string | null
  rate?: number | string | null
  user?: string | null
  status?: string | null
  createdAt?: string | null
}) {
  return lines([
    `<b>${escapeHtml(input.title)}</b>`,
    kv('Amount', input.amount === undefined || input.amount === null ? null : formatAmount(input.amount, 'USDT')),
    kv('INR', input.inrAmount === undefined || input.inrAmount === null ? null : formatInr(input.inrAmount)),
    kv('Network', input.network),
    kv('Rate', input.rate),
    kv('Order ID', input.orderId ? `#${input.orderId}` : null),
    kv('User', input.user),
    kv('Status', input.status),
    kv('Time', formatUtc(input.createdAt ?? new Date().toISOString())),
  ])
}

export function walletTemplate(input: {
  user?: string | null
  wallet?: string | null
  chain?: string | null
  address?: string | null
  connectedAt?: string | null
}) {
  return lines([
    '<b>🔗 Wallet Connected</b>',
    kv('User', input.user),
    kv('Wallet', input.wallet),
    kv('Chain', input.chain),
    kv('Address', input.address ? shortHash(input.address) : null),
    kv('Time', formatUtc(input.connectedAt ?? new Date().toISOString())),
  ])
}

export function withdrawalTemplate(input: {
  title: string
  amount?: number | string | null
  wallet?: string | null
  chain?: string | null
  user?: string | null
  txHash?: string | null
  status?: string | null
  at?: string | null
}) {
  return lines([
    `<b>${escapeHtml(input.title)}</b>`,
    kv('Amount', input.amount === undefined || input.amount === null ? null : formatAmount(input.amount, 'USDT')),
    kv('Wallet', input.wallet ? shortHash(input.wallet) : null),
    kv('Chain', input.chain),
    kv('User', input.user),
    kv('Tx', input.txHash ? shortHash(input.txHash) : null),
    kv('Status', input.status),
    kv('Time', formatUtc(input.at ?? new Date().toISOString())),
  ])
}

export function sweepTemplate(input: {
  wallet?: string | null
  treasury?: string | null
  amount?: number | string | null
  gasUsed?: number | string | null
  network?: string | null
  txHash?: string | null
  at?: string | null
}) {
  return lines([
    '<b>Sweep Completed</b>',
    kv('Wallet', input.wallet ? shortHash(input.wallet) : null),
    kv('Treasury', input.treasury ? shortHash(input.treasury) : null),
    kv('Amount', input.amount === undefined || input.amount === null ? null : formatAmount(input.amount, 'USDT')),
    kv('Network', input.network),
    kv('Gas Used', input.gasUsed),
    kv('Tx', input.txHash ? shortHash(input.txHash) : null),
    kv('Time', formatUtc(input.at ?? new Date().toISOString())),
  ])
}

export function alertTemplate(title: string, fields: Record<string, TemplateValue> = {}) {
  return lines([
    `<b>${escapeHtml(title)}</b>`,
    ...Object.entries(fields).map(([label, value]) => kv(label, value)),
    kv('Time', formatUtc()),
  ])
}

export function commandHelpTemplate() {
  return [
    '<b>AMOTCX Operations Bot</b>',
    '',
    '/status - System status',
    '/balance - Wallet and balance overview',
    '/wallets - Wallet inventory',
    '/orders - Order counts',
    '/users - User counts',
    '/deposits - Deposit volume',
    '/withdrawals - Withdrawal counts',
    '/revenue - Revenue and volume',
    '/health - Worker, RPC, DB, queue health',
    '/version - Build and deployment version',
    '/stats - Operations dashboard',
  ].join('\n')
}
