/**
 * Shared chain/RPC configuration for deposit detection and verification.
 *
 * Every chain gets an ordered list of RPC providers: the operator's own
 * endpoints from env first, then public fallbacks that were verified to
 * support eth_getLogs. Each provider carries the largest eth_getLogs block
 * range it accepts so the scanner can pick a provider that fits the range
 * instead of hammering a 10-block-limit endpoint with hundreds of calls.
 *
 * Server-only — never import on the client side.
 */

export type EvmNetwork = 'bep20' | 'erc20' | 'base'
/** Chains scanned with eth_getLogs. Tron exposes an Ethereum-compatible JSON-RPC. */
export type LogChainNetwork = EvmNetwork | 'trc20'

export type EvmProvider = {
  url: string
  /** Largest eth_getLogs block range (inclusive) this provider accepts. */
  maxRange: number
  /** False for endpoints that reject eth_getLogs entirely (receipts only). */
  supportsLogs: boolean
}

export type EvmChainConfig = {
  network: LogChainNetwork
  asset: 'USDT' | 'USDC'
  chainId: number | null
  contract: string
  decimals: number
  confirmations: number
  /** Blocks to look back when a scope has no cursor yet (~1 hour). */
  lookbackBlocks: number
  providers: EvmProvider[]
}

const RPC_TIMEOUT_MS = 8_000

type ChainDefaults = {
  asset: 'USDT' | 'USDC'
  chainId: number
  primaryEnv: string[]
  extraEnv: string
  contractEnv: string
  defaultContract: string
  decimalsEnv: string
  defaultDecimals: number
  confirmationsEnv: string
  defaultConfirmations: number
  lookbackBlocks: number
  publicLogProviders: string[]
  publicReceiptProviders: string[]
}

const CHAIN_DEFAULTS: Record<EvmNetwork, ChainDefaults> = {
  bep20: {
    asset: 'USDT',
    chainId: 56,
    primaryEnv: ['QUICKNODE_BSC_URL', 'BSC_RPC_URL'],
    extraEnv: 'BEP20_RPC_URLS',
    contractEnv: 'BEP20_USDT_CONTRACT',
    defaultContract: '0x55d398326f99059ff775485246999027b3197955',
    decimalsEnv: 'BEP20_USDT_DECIMALS',
    defaultDecimals: 18,
    confirmationsEnv: 'BEP20_REQUIRED_CONFIRMATIONS',
    // BSC has ~0.75s blocks and fast finality; 3 blocks is ~2 seconds.
    defaultConfirmations: 3,
    lookbackBlocks: 4_800,
    publicLogProviders: [
      'https://bsc-rpc.publicnode.com',
      'https://rpc-bsc.48.club',
      'https://0.48.club',
      'https://bsc.rpc.blxrbdn.com',
      'https://bsc.drpc.org',
    ],
    publicReceiptProviders: [
      'https://bsc-dataseed.bnbchain.org',
      'https://bsc-dataseed.binance.org',
    ],
  },
  erc20: {
    asset: 'USDT',
    chainId: 1,
    primaryEnv: ['QUICKNODE_ETH_URL', 'ETH_RPC_URL'],
    extraEnv: 'ERC20_RPC_URLS',
    contractEnv: 'ERC20_USDT_CONTRACT',
    defaultContract: '0xdac17f958d2ee523a2206206994597c13d831ec7',
    decimalsEnv: 'ERC20_USDT_DECIMALS',
    defaultDecimals: 6,
    confirmationsEnv: 'ERC20_REQUIRED_CONFIRMATIONS',
    // Ethereum has 12s blocks; 2 blocks keeps credits under ~25 seconds.
    defaultConfirmations: 2,
    lookbackBlocks: 300,
    publicLogProviders: [
      'https://ethereum-rpc.publicnode.com',
      'https://rpc.mevblocker.io',
      'https://eth.drpc.org',
    ],
    publicReceiptProviders: [],
  },
  base: {
    asset: 'USDC',
    chainId: 8453,
    primaryEnv: ['BASE_RPC_URL'],
    extraEnv: 'BASE_RPC_URLS',
    contractEnv: 'BASE_USDC_CONTRACT',
    defaultContract: '0x833589fcd6edb6e08f4c7c32d4f71b54bda02913',
    decimalsEnv: 'BASE_USDC_DECIMALS',
    defaultDecimals: 6,
    confirmationsEnv: 'BASE_REQUIRED_CONFIRMATIONS',
    // Base has 2s blocks; 3 blocks is ~6 seconds.
    defaultConfirmations: 3,
    lookbackBlocks: 1_800,
    publicLogProviders: [
      'https://base-rpc.publicnode.com',
      'https://mainnet.base.org',
      'https://developer-access-mainnet.base.org',
      'https://base.drpc.org',
    ],
    publicReceiptProviders: [],
  },
}

export const EVM_NETWORKS: EvmNetwork[] = ['bep20', 'erc20', 'base']

function readPositiveInt(name: string, fallback: number) {
  const value = Number(process.env[name])
  return Number.isInteger(value) && value > 0 ? value : fallback
}

function splitUrls(value: string | undefined) {
  return (value ?? '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
}

export function uniqueValues(values: Array<string | undefined>): string[] {
  return Array.from(new Set(values.filter((value): value is string => Boolean(value))))
}

export function describeRpcUrl(url: string) {
  try {
    return new URL(url).host
  } catch {
    return 'configured RPC'
  }
}

/**
 * Known eth_getLogs limits, measured against the live endpoints:
 *  - Alchemy free tier / BlastAPI: 10 blocks
 *  - BlockRazor: 25 blocks
 *  - mainnet.base.org: 500 blocks
 *  - bloXroute: ~1,000 blocks
 *  - PublicNode, TronGrid JSON-RPC: 5,000 blocks of recent history
 *  - 48.club: archive history, kept at 2,000 blocks per call for latency
 *  - dRPC free: up to 10,000 blocks (rate limited, kept as a late fallback)
 *  - NodeReal: up to 49,999 blocks (we use 10,000 per call)
 *  - bsc-dataseed: eth_getLogs disabled ("limit exceeded")
 */
function inferProvider(url: string): Omit<EvmProvider, 'url'> {
  const host = describeRpcUrl(url)
  if (/alchemy\.com$/.test(host) || /blastapi\.io$/.test(host)) return { maxRange: 10, supportsLogs: true }
  if (/blockrazor\.xyz$/.test(host)) return { maxRange: 25, supportsLogs: true }
  if (/(^|\.)base\.org$/.test(host)) return { maxRange: 500, supportsLogs: true }
  if (/blxrbdn\.com$/.test(host)) return { maxRange: 1_000, supportsLogs: true }
  // 48.club serves archive logs (used for gap back-fill) but slows down on wide windows.
  if (/48\.club$/.test(host)) return { maxRange: 2_000, supportsLogs: true }
  if (/publicnode\.com$/.test(host) || /trongrid\.io$/.test(host)) {
    return { maxRange: 5_000, supportsLogs: true }
  }
  if (/drpc\.org$/.test(host)) return { maxRange: 5_000, supportsLogs: true }
  // NodeReal (paid/free key): measured up to 49,999 blocks at ~0.2s per call.
  if (/nodereal\.io$/.test(host)) return { maxRange: 10_000, supportsLogs: true }
  // Helius / QuickNode / Infura style keyed endpoints default below.
  if (/bsc-dataseed/.test(host)) return { maxRange: 0, supportsLogs: false }
  return { maxRange: 2_000, supportsLogs: true }
}

export function getEvmChainConfig(network: EvmNetwork): EvmChainConfig {
  const defaults = CHAIN_DEFAULTS[network]
  const operatorUrls = uniqueValues([
    ...defaults.primaryEnv.map((name) => process.env[name]?.trim()),
    ...splitUrls(process.env[defaults.extraEnv]),
  ])
  const operatorRangeOverride = readPositiveInt(`${network.toUpperCase()}_GET_LOGS_MAX_BLOCK_RANGE`, 0)

  const providers: EvmProvider[] = []
  const seen = new Set<string>()
  const add = (url: string, isOperator: boolean) => {
    if (seen.has(url)) return
    seen.add(url)
    const inferred = inferProvider(url)
    providers.push({
      url,
      supportsLogs: inferred.supportsLogs,
      maxRange: isOperator && operatorRangeOverride ? operatorRangeOverride : inferred.maxRange,
    })
  }

  for (const url of operatorUrls) add(url, true)
  for (const url of defaults.publicLogProviders) add(url, false)
  for (const url of defaults.publicReceiptProviders) add(url, false)

  return {
    network,
    asset: defaults.asset,
    chainId: defaults.chainId,
    contract: (process.env[defaults.contractEnv]?.trim() || defaults.defaultContract).toLowerCase(),
    decimals: readPositiveInt(defaults.decimalsEnv, defaults.defaultDecimals),
    confirmations: readPositiveInt(defaults.confirmationsEnv, defaults.defaultConfirmations),
    lookbackBlocks: readPositiveInt(`${network.toUpperCase()}_SCAN_LOOKBACK_BLOCKS`, defaults.lookbackBlocks),
    providers,
  }
}

const TRON_USDT_CONTRACT_HEX = '0xa614f803b6fd780986a42c78ec9c7f77e6ded13c'

/**
 * Tron USDT through TronGrid / PublicNode JSON-RPC eth_getLogs. Used as a
 * cursor-driven layer next to the TronGrid account-history API, so a Tron
 * deposit is found even when one of the two APIs is down or rate limited.
 */
export function getTronLogChainConfig(): EvmChainConfig {
  const operatorUrls = uniqueValues(splitUrls(process.env.TRC20_RPC_URLS))
  const providers: EvmProvider[] = uniqueValues([
    ...operatorUrls,
    'https://api.trongrid.io/jsonrpc',
    'https://tron-rpc.publicnode.com/jsonrpc',
  ]).map((url) => ({ url, ...inferProvider(url) }))

  return {
    network: 'trc20',
    asset: 'USDT',
    chainId: null,
    contract: TRON_USDT_CONTRACT_HEX,
    decimals: 6,
    // Tron has 3s blocks; 2 blocks keeps credits under ~6 seconds.
    confirmations: readPositiveInt('TRC20_REQUIRED_CONFIRMATIONS', 2),
    lookbackBlocks: readPositiveInt('TRC20_SCAN_LOOKBACK_BLOCKS', 1_200),
    providers,
  }
}

export async function fetchWithTimeout(
  input: RequestInfo | URL,
  init: RequestInit = {},
  timeoutMs = RPC_TIMEOUT_MS,
) {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), timeoutMs)

  try {
    return await fetch(input, {
      ...init,
      signal: controller.signal,
    })
  } finally {
    clearTimeout(timeout)
  }
}

export async function jsonRpc<T>(
  url: string,
  method: string,
  params: unknown[],
  timeoutMs = method === 'eth_getLogs' ? 15_000 : RPC_TIMEOUT_MS,
): Promise<T> {
  const res = await fetchWithTimeout(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
    cache: 'no-store',
  }, timeoutMs)
  if (!res.ok) throw new Error(`RPC HTTP ${res.status}`)
  const data = (await res.json()) as { result?: T; error?: { message?: string } }
  if (data.error) throw new Error(data.error.message ?? 'RPC error')
  return data.result as T
}

/** Try each provider in order and return the first successful result. */
export async function jsonRpcFromAny<T>(
  urls: string[],
  method: string,
  params: unknown[],
): Promise<{ result: T; url: string }> {
  const errors: string[] = []
  for (const url of urls) {
    try {
      return { result: await jsonRpc<T>(url, method, params), url }
    } catch (error) {
      errors.push(`${describeRpcUrl(url)}: ${error instanceof Error ? error.message : String(error)}`)
    }
  }
  throw new Error(errors.join(' | ') || `No RPC provider available for ${method}`)
}

const blockNumberCache = new Map<string, { value: number; at: number; pending?: Promise<number> }>()
const BLOCK_NUMBER_CACHE_MS = 1_500

/**
 * eth_blockNumber with a short per-provider cache and in-flight sharing, so
 * concurrent user polls on one server instance cost one RPC call, not many.
 */
export async function getBlockNumberCached(url: string): Promise<number> {
  const cached = blockNumberCache.get(url)
  if (cached && Date.now() - cached.at < BLOCK_NUMBER_CACHE_MS) return cached.value
  if (cached?.pending) return cached.pending

  const pending = jsonRpc<string>(url, 'eth_blockNumber', []).then((hex) => Number(BigInt(hex)))
  blockNumberCache.set(url, { value: cached?.value ?? 0, at: cached?.at ?? 0, pending })
  try {
    const value = await pending
    blockNumberCache.set(url, { value, at: Date.now() })
    return value
  } catch (error) {
    if (cached) blockNumberCache.set(url, { value: cached.value, at: cached.at })
    else blockNumberCache.delete(url)
    throw error
  }
}
