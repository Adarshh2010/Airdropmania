import type {
  DepositRequestRow,
  OrderRow,
  PaymentSnapshot,
  WalletBalanceRow,
  WalletTransactionRow,
} from '@/lib/db/types'

export type WalletOverview = {
  balance: number
  transactions: WalletTransactionRow[]
  deposits: DepositRequestRow[]
}

export type WalletDepositNetwork = 'trc20' | 'bep20' | 'erc20' | 'sol' | 'base'

export const WALLET_ASSET = 'USDT' as const
const WALLET_OVERVIEW_CACHE_MS = 15_000

export const WALLET_DEPOSIT_ASSET_LABELS: Record<WalletDepositNetwork, string> = {
  trc20: 'USDT',
  bep20: 'USDT',
  erc20: 'USDT',
  sol: 'USDT',
  base: 'USDC',
}

export const WALLET_DEPOSIT_NETWORK_LABELS: Record<WalletDepositNetwork, string> = {
  trc20: 'TRC20',
  bep20: 'BEP20',
  erc20: 'ERC20',
  sol: 'Solana',
  base: 'Base',
}

let walletOverviewCache:
  | {
      expiresAt: number
      data: WalletOverview
    }
  | null = null

export function normalizeWalletNetwork(value: string): WalletDepositNetwork {
  const network = value.trim().toLowerCase()
  if (
    network !== 'trc20' &&
    network !== 'bep20' &&
    network !== 'erc20' &&
    network !== 'sol' &&
    network !== 'base'
  ) {
    throw new Error('Unsupported network')
  }
  return network
}

export function normalizeWalletTxHash(value: string, network?: WalletDepositNetwork) {
  let txHash = value.trim()
  if (network === 'bep20' || network === 'erc20' || network === 'base') {
    if (!txHash.startsWith('0x')) {
      txHash = `0x${txHash}`
    }
    txHash = txHash.toLowerCase()
  } else if (txHash.startsWith('0x')) {
    txHash = txHash.toLowerCase()
  }
  
  if (txHash.length < 64) throw new Error('Invalid TX hash')
  if (txHash.length > 128) {
    throw new Error('Invalid TX hash')
  }
  if (!/^[A-Za-z0-9]+$/.test(txHash)) {
    throw new Error('Invalid TX hash')
  }
  return txHash
}

let walletOverviewInflight: Promise<WalletOverview> | null = null
let lastWalletOverview: WalletOverview | null = null

/**
 * Last wallet overview this tab loaded, even if stale. Pages render it
 * instantly on navigation, then refresh in the background.
 */
export function peekWalletOverview(): WalletOverview | null {
  return lastWalletOverview
}

export async function fetchWalletOverview(options?: { force?: boolean }): Promise<WalletOverview> {
  if (
    !options?.force &&
    walletOverviewCache &&
    walletOverviewCache.expiresAt > Date.now()
  ) {
    return walletOverviewCache.data
  }

  // Pages, the layout and the checkout often ask at the same moment; share
  // one request instead of stacking duplicates.
  if (walletOverviewInflight) return walletOverviewInflight
  walletOverviewInflight = loadWalletOverview().finally(() => {
    walletOverviewInflight = null
  })
  return walletOverviewInflight
}

async function loadWalletOverview(): Promise<WalletOverview> {
  const response = await fetch('/api/wallet/overview', {
    method: 'GET',
    credentials: 'include',
    cache: 'no-store',
  })

  const data = (await response.json().catch(() => null)) as
    | (WalletOverview & { error?: string })
    | null

  if (!response.ok) {
    throw new Error(data?.error ?? 'Could not load wallet balance.')
  }

  const overview = {
    balance: Number(data?.balance ?? 0),
    transactions: data?.transactions ?? [],
    deposits: data?.deposits ?? [],
  }

  walletOverviewCache = {
    data: overview,
    expiresAt: Date.now() + WALLET_OVERVIEW_CACHE_MS,
  }
  lastWalletOverview = overview

  return overview
}

export type UserDepositAddress = {
  network: WalletDepositNetwork
  address: string
  asset: string
}

export type UserDepositAddresses = Record<WalletDepositNetwork, UserDepositAddress>

let userAddressCache: {
  expiresAt: number
  data: UserDepositAddresses
} | null = null

const USER_ADDRESS_CACHE_MS = 60_000 * 5 // 5 minutes — addresses rarely change

/**
 * Fetch the current user's unique HD-derived deposit addresses.
 * Returns one address per network. EVM address is shared across BEP20/ERC20/Base.
 */
export async function fetchUserDepositAddresses(options?: { force?: boolean }): Promise<UserDepositAddresses | null> {
  if (
    !options?.force &&
    userAddressCache &&
    userAddressCache.expiresAt > Date.now()
  ) {
    return userAddressCache.data
  }

  const response = await fetch('/api/wallet/user-addresses', {
    method: 'GET',
    credentials: 'include',
    cache: 'no-store',
  })

  const data = (await response.json().catch(() => null)) as
    | { addresses?: UserDepositAddresses; error?: string }
    | null

  if (!response.ok || !data?.addresses) {
    return null
  }

  userAddressCache = {
    data: data.addresses,
    expiresAt: Date.now() + USER_ADDRESS_CACHE_MS,
  }

  return data.addresses
}

export function clearUserAddressCache() {
  userAddressCache = null
}

export async function submitWalletDeposit(input: {
  network: WalletDepositNetwork
  txHash: string
  accessToken?: string | null
}) {
  const { accessToken, ...payload } = input
  const headers: HeadersInit = { 'Content-Type': 'application/json' }

  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`
  }

  const response = await fetch('/api/wallet/deposits', {
    method: 'POST',
    headers,
    credentials: 'include',
    body: JSON.stringify(payload),
  })

  const data = (await response.json().catch(() => null)) as
    | { deposit?: DepositRequestRow; balance?: number; error?: string }
    | null

  if (!response.ok || !data?.deposit) {
    // Gateway timeouts, rate limits and empty bodies are transient: surface
    // them as pending so the caller keeps polling instead of giving up.
    if (response.status === 429 || response.status >= 500 || !data?.error) {
      throw new Error('Transaction is pending confirmation.')
    }
    throw new Error(data.error)
  }

  return {
    deposit: data.deposit,
    balance: Number(data.balance ?? 0),
  }
}

export async function createWalletOrder(input: {
  usdtAmount: number
  inrAmount: number
  rate: number
  paymentMode: string
  paymentSnapshot: PaymentSnapshot
}) {
  const response = await fetch('/api/wallet/orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify(input),
  })

  const data = (await response.json().catch(() => null)) as
    | { order?: OrderRow; balance?: number; error?: string }
    | null

  if (!response.ok || !data?.order) {
    throw new Error(
      data?.error ?? 'Withdrawal could not be completed. Please retry or contact support.',
    )
  }

  return {
    order: data.order,
    balance: Number(data.balance ?? 0),
  }
}

export function clearWalletOverviewCache() {
  walletOverviewCache = null
}

/** Drop everything cached for this user (call on sign-out). */
export function forgetWalletOverview() {
  walletOverviewCache = null
  lastWalletOverview = null
}

export type RefreshResult = {
  scanned: number
  depositsFound: number
  balance: number
  scanDurationMs?: number
  errors: string[]
  scannedNetworks: string[]
  networkErrors: Array<{
    network: string
    address: string
    error: string
  }>
}

/** Fired on window after every completed deposit scan, wherever it started. */
export const WALLET_SCAN_EVENT = 'amotcx:wallet-scan'

const scanInflight = new Map<string, Promise<RefreshResult>>()
const lastScanAt = new Map<string, number>()
const lastScanResult = new Map<string, RefreshResult>()

/** Milliseconds since the last completed all-network deposit scan (Infinity if none yet). */
export function msSinceLastDepositScan() {
  const at = lastScanAt.get('all')
  return at ? Date.now() - at : Number.POSITIVE_INFINITY
}

/**
 * Ask the server to check the chain for new deposits to this user's
 * addresses. Concurrent calls share one request, and `minIntervalMs` reuses
 * a recent result instead of calling again, so the layout poller, the wallet
 * page and the refresh button never stack up duplicate scans.
 */
export async function refreshWalletBalances(options?: {
  networks?: WalletDepositNetwork[]
  minIntervalMs?: number
}): Promise<RefreshResult> {
  const networks = Array.from(new Set(options?.networks ?? [])).sort()
  const key = networks.length ? networks.join(',') : 'all'

  const inflight = scanInflight.get(key) ?? (key !== 'all' ? scanInflight.get('all') : undefined)
  if (inflight) return inflight

  const minInterval = options?.minIntervalMs ?? 0
  const previous = lastScanResult.get(key)
  const previousAt = lastScanAt.get(key) ?? 0
  if (previous && minInterval > 0 && Date.now() - previousAt < minInterval) return previous

  const request = (async () => {
    clearWalletOverviewCache()
    const response = await fetch('/api/wallet/refresh-balances', {
      method: 'POST',
      credentials: 'include',
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ networks }),
    })
    const data = (await response.json().catch(() => null)) as RefreshResult & { error?: string } | null
    if (!response.ok) {
      throw new Error(data?.error ?? 'Failed to refresh balances.')
    }
    const result: RefreshResult = {
      scanned: data?.scanned ?? 0,
      depositsFound: data?.depositsFound ?? 0,
      balance: data?.balance ?? 0,
      scanDurationMs: data?.scanDurationMs,
      errors: data?.errors ?? [],
      scannedNetworks: data?.scannedNetworks ?? [],
      networkErrors: data?.networkErrors ?? [],
    }
    lastScanAt.set(key, Date.now())
    lastScanResult.set(key, result)
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent<RefreshResult>(WALLET_SCAN_EVENT, { detail: result }))
    }
    return result
  })()

  scanInflight.set(key, request)
  try {
    return await request
  } finally {
    scanInflight.delete(key)
  }
}

export function formatWalletUsdt(amount: number) {
  return amount.toLocaleString('en-IN', {
    maximumFractionDigits: 4,
    minimumFractionDigits: 2,
  })
}

export function formatWalletDollarBalance(amount: number) {
  return `$${amount.toLocaleString('en-US', {
    maximumFractionDigits: 2,
    minimumFractionDigits: 2,
  })}`
}

export function walletDepositAssetLabel(network: WalletDepositNetwork | string | null | undefined) {
  return WALLET_DEPOSIT_ASSET_LABELS[network as WalletDepositNetwork] ?? 'USDT'
}

export function walletDepositNetworkLabel(network: WalletDepositNetwork | string | null | undefined) {
  return WALLET_DEPOSIT_NETWORK_LABELS[network as WalletDepositNetwork] ?? String(network ?? '').toUpperCase()
}

export function walletDepositRouteLabel(network: WalletDepositNetwork | string | null | undefined) {
  const label = walletDepositNetworkLabel(network)
  const asset = walletDepositAssetLabel(network)
  return label ? `${label} ${asset}` : asset
}

export function walletTransactionLabel(type: WalletTransactionRow['transaction_type']) {
  if (type === 'deposit') return 'Deposit'
  if (type === 'order_debit') return 'Order'
  if (type === 'order_refund') return 'Refund'
  return 'Adjustment'
}

export type WalletAdminBalanceRow = WalletBalanceRow & {
  profiles?: {
    email: string | null
    full_name: string | null
    phone: string | null
  } | null
}

export type WalletAdminDepositRow = DepositRequestRow & {
  profiles?: {
    email: string | null
    full_name: string | null
  } | null
}
