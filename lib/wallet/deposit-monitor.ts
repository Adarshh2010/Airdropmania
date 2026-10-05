/**
 * Deposit monitor — detects incoming token transfers to user sub-wallets.
 *
 * Every deposit is stored with its on-chain tx_hash under a
 * UNIQUE(lower(tx_hash), network, log_index) constraint — running this scanner
 * concurrently or repeatedly will NEVER double-credit a user.
 *
 * Supported chains:
 *   • BEP20 / ERC20 / Base — eth_getLogs (ERC20 Transfer events) driven by a
 *     persistent per-scope block cursor, so every block is scanned exactly
 *     once and nothing falls out of a fixed lookback window.
 *   • Solana — getSignaturesForAddress (confirmed) with a per-account
 *     `until` cursor, then getTransaction only for new signatures.
 *   • TRC20 — two independent layers: cursor-driven eth_getLogs over Tron's
 *     JSON-RPC (TronGrid / PublicNode) plus the TronGrid account TRC20
 *     history API. Both key deposits by the same tx id, so they dedupe.
 *
 * Two scan modes:
 *   • userId given  → on-demand scan for one user (wallet page polling).
 *   • no userId     → background worker scan; EVM chains are scanned for all
 *                     users at once with batched address filters.
 *
 * Server-only — never import on the client side.
 */

import type { SupabaseClient } from '@supabase/supabase-js'
import bs58 from 'bs58'
import { notifyDepositCreditedFromDatabase } from '../email/transactional'
import {
  EVM_NETWORKS,
  describeRpcUrl,
  fetchWithTimeout,
  getBlockNumberCached,
  getEvmChainConfig,
  getTronLogChainConfig,
  jsonRpc,
  uniqueValues,
  type EvmChainConfig,
  type EvmNetwork,
  type EvmProvider,
} from './chain-rpc'
import { loadCursors, saveCursor, type CursorState, type EvmCursorState } from './deposit-cursors'

export { describeRpcUrl, fetchWithTimeout, uniqueValues } from './chain-rpc'

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type UserAddressRow = {
  id: string
  user_id: string
  network: 'evm' | 'trc20' | 'sol'
  address: string
  derivation_index: number
}

export type DepositCandidate = {
  addressId: string
  userId: string
  network: string
  asset: string
  txHash: string   // Real on-chain tx hash — idempotent key
  logIndex: number // Log index to prevent multiple transfers dropping in same tx
  amount: number
}

export type NetworkScanError = {
  network: string
  address: string
  error: string
}

export type ScanResult = {
  scanned: number
  depositsFound: number
  errors: string[]
  scannedNetworks: string[]
  networkErrors: NetworkScanError[]
}

export type DepositScanNetwork = EvmNetwork | 'trc20' | 'sol'

export const DEPOSIT_SCAN_NETWORKS: DepositScanNetwork[] = ['bep20', 'erc20', 'base', 'trc20', 'sol']

const MIN_DEPOSIT_AMOUNT = 0.001
/** Hard cap on eth_getLogs calls for one range so a slow provider can't stall a scan. */
const MAX_LOG_CALLS_PER_RANGE = 24
const LOG_RANGE_CONCURRENCY = 4
/** Addresses per eth_getLogs topic filter in worker (all-users) mode. */
const ADDRESS_FILTER_BATCH = 100
/** Max blocks of a left-behind gap to back-fill per scan. */
const GAP_BACKFILL_CALLS = 4
const PER_ADDRESS_CONCURRENCY = 6

// ---------------------------------------------------------------------------
// Shared helpers
// ---------------------------------------------------------------------------

/** Divide a bigint raw amount by 10^decimals and return a float */
export function parseTokenUnits(raw: bigint, decimals: number): number {
  if (raw === BigInt(0)) return 0
  let divisor = BigInt(1)
  for (let i = 0; i < decimals; i++) divisor *= BigInt(10)
  const whole = raw / divisor
  const fraction = raw % divisor
  return Number(whole) + Number(fraction) / Number(divisor)
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : String(error)
}

async function mapWithConcurrencyLimit<T, R>(
  items: T[],
  limit: number,
  worker: (item: T, index: number) => Promise<R>,
) {
  const results = new Array<R>(items.length)
  let nextIndex = 0
  const workerCount = Math.min(Math.max(1, limit), items.length)

  await Promise.all(
    Array.from({ length: workerCount }, async () => {
      while (nextIndex < items.length) {
        const index = nextIndex
        nextIndex += 1
        results[index] = await worker(items[index], index)
      }
    }),
  )

  return results
}

function chunk<T>(items: T[], size: number) {
  const out: T[][] = []
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size))
  return out
}

// ---------------------------------------------------------------------------
// TRC20 — TronGrid transaction history API
// ---------------------------------------------------------------------------

const TRON_USDT_CONTRACT = 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t'
const TRONGRID_BASE_URL = 'https://api.trongrid.io'
const TRON_USDT_DECIMALS = 6

type TronTrc20Tx = {
  transaction_id?: string
  token_info?: { symbol?: string; decimals?: number; address?: string }
  to?: string
  from?: string
  type?: string
  value?: string
}

/** Tron base58 address → 0x-prefixed 20-byte hex (the form used in log topics). */
export function tronAddressToEvmHex(address: string) {
  const bytes = bs58.decode(address)
  if (bytes.length !== 25 || bytes[0] !== 0x41) throw new Error('Invalid TRON address')
  return `0x${Buffer.from(bytes.slice(1, 21)).toString('hex')}`
}

/** Tron tx ids are stored without the 0x prefix JSON-RPC adds. */
function normalizeTronTxHash(txHash: string) {
  return txHash.replace(/^0x/i, '').toLowerCase()
}

/**
 * Collapse multiple transfers to the same address in one Tron tx into one
 * candidate (log index 0), so the history API and the JSON-RPC log layer
 * always produce the same idempotency key for a deposit.
 */
function aggregateTronCandidates(candidates: DepositCandidate[]) {
  const byTx = new Map<string, DepositCandidate>()
  for (const candidate of candidates) {
    const txHash = normalizeTronTxHash(candidate.txHash)
    const key = `${candidate.addressId}:${txHash}`
    const existing = byTx.get(key)
    if (existing) {
      existing.amount += candidate.amount
    } else {
      byTx.set(key, { ...candidate, txHash, logIndex: 0 })
    }
  }
  return Array.from(byTx.values())
}

/**
 * Fetch the latest TRC20 USDT transfers *to* walletAddress from TronGrid.
 * Returns up to 50 most recent incoming transfers.
 */
async function fetchTrc20Deposits(walletAddress: string): Promise<DepositCandidate[]> {
  const apiKey = process.env.TRONGRID_API_KEY

  const url =
    `${TRONGRID_BASE_URL}/v1/accounts/${walletAddress}/transactions/trc20` +
    `?contract_address=${TRON_USDT_CONTRACT}&only_to=true&limit=50&order_by=block_timestamp,desc`

  let data: { data?: TronTrc20Tx[]; success?: boolean }
  try {
    const res = await fetchWithTimeout(url, {
      headers: apiKey ? { 'TRON-PRO-API-KEY': apiKey } : undefined,
      cache: 'no-store',
    })
    if (!res.ok) throw new Error(`TronGrid HTTP ${res.status}`)
    data = (await res.json()) as typeof data
  } catch (err) {
    throw new Error(`TronGrid query failed: ${errorMessage(err)}`)
  }

  const candidates: DepositCandidate[] = []

  for (const tx of data.data ?? []) {
    if (!tx.transaction_id) continue
    if (tx.type && tx.type !== 'Transfer') continue
    if (tx.token_info?.address && tx.token_info.address !== TRON_USDT_CONTRACT) continue
    if (tx.to !== walletAddress) continue
    if (!tx.value || tx.value === '0') continue

    const decimals = tx.token_info?.decimals ?? TRON_USDT_DECIMALS
    const amount = parseTokenUnits(BigInt(tx.value), decimals)
    if (amount < MIN_DEPOSIT_AMOUNT) continue

    candidates.push({
      addressId: '',
      userId: '',
      network: 'trc20',
      asset: 'USDT',
      txHash: normalizeTronTxHash(tx.transaction_id),
      logIndex: 0,
      amount,
    })
  }

  return aggregateTronCandidates(candidates)
}

// ---------------------------------------------------------------------------
// EVM — cursor-driven eth_getLogs (BEP20 / ERC20 / Base)
// ---------------------------------------------------------------------------

export const ERC20_TRANSFER_TOPIC =
  '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef'

type EthLog = {
  address?: string
  blockNumber?: string
  transactionHash?: string
  topics?: string[]
  data?: string
  logIndex?: string
  removed?: boolean
}

export function buildEvmBlockRanges(from: number, to: number, maxRange: number) {
  const ranges: Array<{ from: number; to: number }> = []
  const safeMaxRange = Math.max(1, Math.floor(maxRange))

  for (let start = from; start <= to; start += safeMaxRange) {
    ranges.push({
      from: start,
      to: Math.min(start + safeMaxRange - 1, to),
    })
  }

  return ranges
}

function isRangeLimitError(message: string) {
  return /range|limit|too many|exceed|10000 results|block range|query returned more/i.test(message)
}

function padAddressTopic(address: string) {
  return `0x000000000000000000000000${address.replace(/^0x/i, '').toLowerCase()}`
}

/**
 * Pick the providers that can serve `blocks` within the call budget: ones
 * whose range covers it keep their configured order (operator first), the
 * rest are tried widest-range first.
 */
function rankProvidersForRange(providers: EvmProvider[], blocks: number) {
  const usable = providers.filter(
    (provider) => provider.supportsLogs && provider.maxRange * MAX_LOG_CALLS_PER_RANGE >= blocks,
  )
  const fits = usable.filter((provider) => provider.maxRange >= blocks)
  const rest = usable
    .filter((provider) => provider.maxRange < blocks)
    .sort((a, b) => b.maxRange - a.maxRange)
  return [...fits, ...rest]
}

async function getLogsSplitting(
  url: string,
  filter: { from: number; to: number; contract: string; topics: string[] },
  depth = 0,
): Promise<EthLog[]> {
  try {
    return await jsonRpc<EthLog[]>(url, 'eth_getLogs', [
      {
        fromBlock: `0x${filter.from.toString(16)}`,
        toBlock: `0x${filter.to.toString(16)}`,
        address: filter.contract,
        topics: [ERC20_TRANSFER_TOPIC, null, filter.topics.length === 1 ? filter.topics[0] : filter.topics],
      },
    ]) ?? []
  } catch (error) {
    const message = errorMessage(error)
    // Provider tightened its range limit: halve and retry a few levels deep.
    if (filter.to > filter.from && depth < 4 && isRangeLimitError(message) && !/HTTP\s+429/.test(message)) {
      const mid = Math.floor((filter.from + filter.to) / 2)
      const [left, right] = await Promise.all([
        getLogsSplitting(url, { ...filter, to: mid }, depth + 1),
        getLogsSplitting(url, { ...filter, from: mid + 1 }, depth + 1),
      ])
      return [...left, ...right]
    }
    throw error
  }
}

/** Fetch Transfer logs to any of `addresses` in [from, to] with provider failover. */
async function fetchTransferLogs(
  chain: EvmChainConfig,
  from: number,
  to: number,
  addresses: string[],
): Promise<EthLog[]> {
  const blocks = to - from + 1
  const providers = rankProvidersForRange(chain.providers, blocks)
  if (!providers.length) {
    throw new Error(`No ${chain.network} RPC provider can serve a ${blocks}-block eth_getLogs range`)
  }

  const topicBatches = chunk(uniqueValues(addresses.map(padAddressTopic)), ADDRESS_FILTER_BATCH)
  const errors: string[] = []

  for (const provider of providers) {
    try {
      // A lagging node can answer eth_getLogs for blocks it has not imported
      // yet with an empty list. Never trust a provider that is behind `to`.
      const providerHead = await getBlockNumberCached(provider.url)
      if (providerHead < to) throw new Error(`provider behind (${providerHead} < ${to})`)

      const ranges = buildEvmBlockRanges(from, to, provider.maxRange)
      const jobs = ranges.flatMap((range) => topicBatches.map((topics) => ({ range, topics })))
      const results = await mapWithConcurrencyLimit(jobs, LOG_RANGE_CONCURRENCY, (job) =>
        getLogsSplitting(provider.url, {
          from: job.range.from,
          to: job.range.to,
          contract: chain.contract,
          topics: job.topics,
        }),
      )
      return results.flat()
    } catch (error) {
      errors.push(`${describeRpcUrl(provider.url)}: ${errorMessage(error)}`)
    }
  }

  throw new Error(errors.join(' | '))
}

async function getLatestBlock(chain: EvmChainConfig) {
  const errors: string[] = []
  for (const provider of chain.providers) {
    try {
      return await getBlockNumberCached(provider.url)
    } catch (error) {
      errors.push(`${describeRpcUrl(provider.url)}: ${errorMessage(error)}`)
    }
  }
  throw new Error(`Block number query failed: ${errors.join(' | ')}`)
}

function logsToCandidates(
  chain: EvmChainConfig,
  logs: EthLog[],
  rowsByAddress: Map<string, UserAddressRow[]>,
) {
  const candidates: DepositCandidate[] = []
  const seen = new Set<string>()

  for (const log of logs) {
    if (log.removed) continue
    if (!log.transactionHash || !log.data || log.data === '0x') continue
    if (log.address && log.address.toLowerCase() !== chain.contract) continue

    const toTopic = log.topics?.[2]
    if (!toTopic) continue
    const toAddress = `0x${toTopic.slice(-40)}`.toLowerCase()
    const rows = rowsByAddress.get(toAddress)
    if (!rows?.length) continue

    let raw: bigint
    try {
      raw = BigInt(log.data)
    } catch {
      continue
    }
    if (raw === BigInt(0)) continue

    const amount = parseTokenUnits(raw, chain.decimals)
    if (amount < MIN_DEPOSIT_AMOUNT) continue

    const logIndex = typeof log.logIndex === 'string' ? parseInt(log.logIndex, 16) : 0
    const key = `${log.transactionHash.toLowerCase()}:${logIndex}`
    if (seen.has(key)) continue
    seen.add(key)

    const row = rows[0]
    candidates.push({
      addressId: row.id,
      userId: row.user_id,
      network: chain.network,
      asset: chain.asset,
      txHash: log.transactionHash,
      logIndex,
      amount,
    })
  }

  return candidates
}

/**
 * Scan one EVM chain for `rows` from the stored cursor to the confirmed tip.
 *
 * The head (newest blocks) is always scanned first so fresh deposits credit
 * within one poll. If the cursor is older than the lookback window, the
 * skipped range is remembered as a gap and back-filled newest-first on later
 * scans instead of being dropped.
 */
function indexRowsByAddress(chain: EvmChainConfig, rows: UserAddressRow[]) {
  const rowsByAddress = new Map<string, UserAddressRow[]>()
  for (const row of rows) {
    let key: string
    try {
      key = chain.network === 'trc20' ? tronAddressToEvmHex(row.address) : row.address.toLowerCase()
    } catch {
      continue
    }
    rowsByAddress.set(key, [...(rowsByAddress.get(key) ?? []), row])
  }
  if (!rowsByAddress.size) throw new Error('No valid deposit addresses to scan')
  return rowsByAddress
}

async function scanEvmChain(
  chain: EvmChainConfig,
  rows: UserAddressRow[],
  cursor: EvmCursorState | undefined,
): Promise<{ candidates: DepositCandidate[]; state: EvmCursorState }> {
  const rowsByAddress = indexRowsByAddress(chain, rows)
  const addresses = Array.from(rowsByAddress.keys())

  const latest = await getLatestBlock(chain)
  const safeTip = latest - (chain.confirmations - 1)
  const state: EvmCursorState = { ...(cursor ?? {}) }

  const start =
    typeof state.lastBlock === 'number' && state.lastBlock > 0
      ? state.lastBlock + 1
      : safeTip - chain.lookbackBlocks + 1

  const candidates: DepositCandidate[] = []

  // Optional one-time history back-fill for scopes without a cursor
  // (DEPOSIT_BACKFILL_HOURS). Off by default so deposits that were already
  // settled by hand are never re-credited without an operator deciding so.
  if (typeof state.lastBlock !== 'number') {
    const backfillHours = Number(process.env.DEPOSIT_BACKFILL_HOURS)
    if (Number.isFinite(backfillHours) && backfillHours > 0) {
      const backfillBlocks = Math.floor(backfillHours * chain.lookbackBlocks)
      if (backfillBlocks > chain.lookbackBlocks) {
        state.gapFrom = Math.max(0, safeTip - backfillBlocks + 1)
        state.gapTo = start - 1
      }
    }
  }

  if (start <= safeTip) {
    const headFrom = Math.max(start, safeTip - chain.lookbackBlocks + 1)
    if (headFrom > start) {
      state.gapFrom = Math.min(state.gapFrom ?? start, start)
      state.gapTo = Math.max(state.gapTo ?? headFrom - 1, headFrom - 1)
    }

    const headLogs = await fetchTransferLogs(chain, headFrom, safeTip, addresses)
    candidates.push(...logsToCandidates(chain, headLogs, rowsByAddress))
    state.lastBlock = safeTip
  }

  return {
    candidates: chain.network === 'trc20' ? aggregateTronCandidates(candidates) : candidates,
    state,
  }
}

/** Back-fill the newest slice of a left-behind gap (runs after the head is credited). */
async function fillEvmGap(
  chain: EvmChainConfig,
  rows: UserAddressRow[],
  cursor: EvmCursorState,
  gapCalls: number,
): Promise<{ candidates: DepositCandidate[]; state: EvmCursorState; gapError: string | null }> {
  const rowsByAddress = indexRowsByAddress(chain, rows)
  const addresses = Array.from(rowsByAddress.keys())
  const state: EvmCursorState = { ...cursor }
  const candidates: DepositCandidate[] = []
  let gapError: string | null = null
  if (typeof state.gapFrom === 'number' && typeof state.gapTo === 'number' && state.gapTo >= state.gapFrom) {
    const widest = Math.max(1, ...chain.providers.filter((p) => p.supportsLogs).map((p) => p.maxRange))
    const budget = widest * gapCalls
    const fillFrom = Math.max(state.gapFrom, state.gapTo - budget + 1)
    try {
      const gapLogs = await fetchTransferLogs(chain, fillFrom, state.gapTo, addresses)
      candidates.push(...logsToCandidates(chain, gapLogs, rowsByAddress))
      state.gapTo = fillFrom - 1
    } catch (error) {
      gapError = `gap ${fillFrom}-${state.gapTo}: ${errorMessage(error)}`
    }
  }
  if (typeof state.gapFrom === 'number' && typeof state.gapTo === 'number' && state.gapTo < state.gapFrom) {
    delete state.gapFrom
    delete state.gapTo
  }

  return {
    candidates: chain.network === 'trc20' ? aggregateTronCandidates(candidates) : candidates,
    state,
    gapError,
  }
}

// ---------------------------------------------------------------------------
// Solana — getSignaturesForAddress + getTransaction
// ---------------------------------------------------------------------------

const SOLANA_USDT_MINT =
  process.env.SOLANA_USDT_MINT || 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB'
// Order matters: PublicNode returns empty signature history for some active
// addresses, so it is only used after the official RPC.
const SOLANA_FALLBACK_RPC_URLS = [
  'https://api.mainnet-beta.solana.com',
  'https://solana-rpc.publicnode.com',
]
const SOLANA_SIGNATURE_LIMIT = 25
const SOLANA_TOKEN_ACCOUNT_CACHE_MS = 10 * 60_000

type SolSignatureInfo = {
  signature?: string
  err?: unknown
}

type SolanaTokenBalance = {
  accountIndex: number
  mint?: string
  owner?: string
  uiTokenAmount?: {
    amount?: string
    decimals?: number
  }
}

type SolanaAccountKey = string | { pubkey?: string }

type SolParsedTx = {
  transaction?: {
    message?: {
      accountKeys?: SolanaAccountKey[]
    }
  }
  meta?: {
    err?: unknown
    preTokenBalances?: SolanaTokenBalance[]
    postTokenBalances?: SolanaTokenBalance[]
  }
}

const solanaTokenAccountCache = new Map<string, { accounts: string[]; expiresAt: number }>()

export function getSolanaRpcUrls() {
  const heliusKey = process.env.HELIUS_API_KEY?.trim()
  return uniqueValues([
    process.env.SOLANA_RPC_URL,
    ...(process.env.SOLANA_RPC_URLS ?? '').split(',').map((url) => url.trim()),
    heliusKey ? `https://mainnet.helius-rpc.com/?api-key=${heliusKey}` : undefined,
    process.env.NEXT_PUBLIC_SOLANA_RPC_URL,
    ...SOLANA_FALLBACK_RPC_URLS,
  ])
}

async function solanaRpcFromAny<T>(rpcUrls: string[], method: string, params: unknown[]): Promise<T> {
  const errors: string[] = []
  for (const rpcUrl of rpcUrls) {
    try {
      return await jsonRpc<T>(rpcUrl, method, params)
    } catch (error) {
      errors.push(`${describeRpcUrl(rpcUrl)}: ${errorMessage(error)}`)
    }
  }
  throw new Error(errors.join(' | ') || 'Solana RPC unavailable')
}

function solanaTokenAmount(balance: SolanaTokenBalance | undefined) {
  if (!balance?.uiTokenAmount?.amount) return BigInt(0)
  return BigInt(balance.uiTokenAmount.amount)
}

function solanaAccountPubkey(accountKey: SolanaAccountKey | undefined) {
  if (!accountKey) return ''
  if (typeof accountKey === 'string') return accountKey
  return accountKey.pubkey ?? ''
}

async function getSolanaAssociatedTokenAccount(ownerAddress: string, mintAddress: string) {
  const [{ PublicKey }, { getAssociatedTokenAddress }] = await Promise.all([
    import('@solana/web3.js'),
    import('@solana/spl-token'),
  ])

  return (await getAssociatedTokenAddress(new PublicKey(mintAddress), new PublicKey(ownerAddress))).toBase58()
}

async function getSolanaTokenAccounts(ownerAddress: string, rpcUrls: string[]) {
  const cached = solanaTokenAccountCache.get(ownerAddress)
  if (cached && cached.expiresAt > Date.now()) return cached.accounts

  const ata = await getSolanaAssociatedTokenAccount(ownerAddress, SOLANA_USDT_MINT)
  let owned: string[] = []
  try {
    const result = await solanaRpcFromAny<{ value?: Array<{ pubkey?: string }> }>(
      rpcUrls,
      'getTokenAccountsByOwner',
      [ownerAddress, { mint: SOLANA_USDT_MINT }, { encoding: 'jsonParsed', commitment: 'confirmed' }],
    )
    owned = (result.value ?? []).map((item) => item.pubkey).filter((key): key is string => Boolean(key))
  } catch {
    // The derived ATA covers standard transfers; public RPCs sometimes rate-limit this call.
  }

  const accounts = uniqueValues([ata, ...owned])
  solanaTokenAccountCache.set(ownerAddress, { accounts, expiresAt: Date.now() + SOLANA_TOKEN_ACCOUNT_CACHE_MS })
  return accounts
}

function parseSolanaDeposit(
  parsed: SolParsedTx,
  walletAddress: string,
  tokenAccounts: Set<string>,
) {
  if (parsed.meta?.err) return null

  const preBalances = new Map<number, SolanaTokenBalance>()
  for (const balance of parsed.meta?.preTokenBalances ?? []) {
    preBalances.set(balance.accountIndex, balance)
  }

  const accountKeys = parsed.transaction?.message?.accountKeys ?? []
  let amountRaw = BigInt(0)
  let decimals = parseInt(process.env.SOLANA_USDT_DECIMALS ?? '6', 10)

  for (const postBalance of parsed.meta?.postTokenBalances ?? []) {
    if (postBalance.mint !== SOLANA_USDT_MINT) continue

    const tokenAccount = solanaAccountPubkey(accountKeys[postBalance.accountIndex])
    const ours = postBalance.owner === walletAddress || tokenAccounts.has(tokenAccount)
    if (!ours) continue

    const preBalance = preBalances.get(postBalance.accountIndex)
    const preAmount = preBalance?.mint === SOLANA_USDT_MINT ? solanaTokenAmount(preBalance) : BigInt(0)
    const delta = solanaTokenAmount(postBalance) - preAmount
    if (delta <= BigInt(0)) continue

    amountRaw += delta
    decimals = postBalance.uiTokenAmount?.decimals ?? decimals
  }

  if (amountRaw <= BigInt(0)) return null
  const amount = parseTokenUnits(amountRaw, decimals)
  return amount >= MIN_DEPOSIT_AMOUNT ? amount : null
}

/**
 * Fetch new USDT SPL transfers to walletAddress. Only signatures newer than
 * the stored per-account cursor are fetched, at `confirmed` commitment
 * (~1s) instead of the RPC default `finalized` (~13s).
 */
async function fetchSolanaDeposits(
  adminSupabase: SupabaseClient,
  walletAddress: string,
  cursor: CursorState | undefined,
): Promise<{ candidates: DepositCandidate[]; state: CursorState }> {
  const rpcUrls = getSolanaRpcUrls()
  const tokenAccounts = await getSolanaTokenAccounts(walletAddress, rpcUrls)
  const scanAccounts = uniqueValues([...tokenAccounts, walletAddress])
  const until = { ...(cursor?.until ?? {}) }

  const newestByAccount = new Map<string, string>()
  const signatures = new Set<string>()

  // Public Solana RPCs differ in how much history they index (PublicNode
  // returns an empty list for addresses that do have transfers), so ask every
  // provider in parallel and merge. The scan only fails if all of them fail.
  for (const account of scanAccounts) {
    const options: Record<string, unknown> = { limit: SOLANA_SIGNATURE_LIMIT, commitment: 'confirmed' }
    if (until[account]) options.until = until[account]

    const settled = await Promise.allSettled(
      rpcUrls.map((url) => jsonRpc<SolSignatureInfo[]>(url, 'getSignaturesForAddress', [account, options])),
    )
    const lists = settled
      .filter((item): item is PromiseFulfilledResult<SolSignatureInfo[]> => item.status === 'fulfilled')
      .map((item) => item.value ?? [])
    if (!lists.length) {
      const reasons = settled.map((item) => (item.status === 'rejected' ? errorMessage(item.reason) : '')).filter(Boolean)
      throw new Error(`Solana signature query failed: ${reasons.join(' | ')}`)
    }

    const longest = lists.reduce((best, list) => (list.length > best.length ? list : best), lists[0])
    if (longest[0]?.signature) newestByAccount.set(account, longest[0].signature)
    for (const list of lists) {
      for (const item of list) {
        if (item.signature && !item.err) signatures.add(item.signature)
      }
    }
  }

  // Skip signatures that were already credited.
  let pending = Array.from(signatures)
  if (pending.length) {
    const { data } = await adminSupabase
      .from('detected_deposits')
      .select('tx_hash')
      .eq('network', 'sol')
      .in('tx_hash', pending)
    const known = new Set(((data ?? []) as Array<{ tx_hash: string }>).map((row) => row.tx_hash))
    pending = pending.filter((signature) => !known.has(signature))
  }

  const tokenAccountSet = new Set(tokenAccounts)
  const candidates: DepositCandidate[] = []
  let failures = 0

  await mapWithConcurrencyLimit(pending, 6, async (signature) => {
    try {
      let parsed: SolParsedTx | null = null
      for (const url of rpcUrls) {
        try {
          parsed = await jsonRpc<SolParsedTx | null>(url, 'getTransaction', [
            signature,
            { encoding: 'jsonParsed', commitment: 'confirmed', maxSupportedTransactionVersion: 0 },
          ])
        } catch {
          parsed = null
        }
        if (parsed) break
      }
      if (!parsed) {
        failures += 1
        return
      }
      const amount = parseSolanaDeposit(parsed, walletAddress, tokenAccountSet)
      if (amount === null) return
      candidates.push({
        addressId: '',
        userId: '',
        network: 'sol',
        asset: 'USDT',
        txHash: signature,
        logIndex: 0,
        amount,
      })
    } catch {
      failures += 1
    }
  })

  // Only move the cursor forward when every new signature was processed.
  if (failures === 0) {
    for (const [account, signature] of newestByAccount) until[account] = signature
  }

  return { candidates, state: { until } }
}

// ---------------------------------------------------------------------------
// Credit helper — idempotent via UNIQUE(tx_hash, network, log_index)
// ---------------------------------------------------------------------------

export async function creditDeposit(
  adminSupabase: SupabaseClient,
  deposit: DepositCandidate,
): Promise<boolean> {
  const attempts = [
    {
      name: 'with_log_index',
      args: {
        input_address_id: deposit.addressId,
        input_user_id: deposit.userId,
        input_network: deposit.network,
        input_asset: deposit.asset,
        input_tx_hash: deposit.txHash,
        input_amount: deposit.amount,
        input_log_index: Number.isFinite(deposit.logIndex) ? deposit.logIndex : 0,
      },
    },
    {
      name: 'legacy',
      args: {
        input_address_id: deposit.addressId,
        input_user_id: deposit.userId,
        input_network: deposit.network,
        input_asset: deposit.asset,
        input_tx_hash: deposit.txHash,
        input_amount: deposit.amount,
      },
    },
  ]

  let lastError: Error | null = null

  for (const attempt of attempts) {
    const { data: credited, error } = await adminSupabase.rpc(
      'credit_detected_deposit',
      attempt.args,
    )

    if (!error) {
      return Boolean(credited)
    }

    const message = error.message.toLowerCase()
    const isSignatureMismatch = /function.*does not exist|wrong number of arguments|unknown argument|unexpected.*input_log_index|no overload|attribute.*not found|could not find the function/i.test(message)

    lastError = new Error(error.message)

    if (attempt.name === 'with_log_index' && isSignatureMismatch) {
      continue
    }

    throw new Error(`credit_detected_deposit RPC failed: ${error.message}`)
  }

  throw new Error(
    `credit_detected_deposit RPC failed after trying fallback signatures: ${lastError?.message ?? 'unknown error'}`,
  )
}

/**
 * True when this tx hash is already in the user's ledger from something
 * other than the scanner (e.g. an operator credited it by hand while
 * auto-detection was down). Scanner-made rows are deduplicated by the
 * credit RPC itself, so they are not considered here.
 */
async function settledOutsideScanner(adminSupabase: SupabaseClient, candidate: DepositCandidate) {
  const { data, error } = await adminSupabase
    .from('wallet_transactions')
    .select('id, metadata')
    .eq('user_id', candidate.userId)
    .ilike('tx_hash', candidate.txHash)
    .limit(5)

  if (error) throw new Error(`ledger check failed: ${error.message}`)

  const manual = ((data ?? []) as Array<{ metadata: Record<string, unknown> | null }>).some(
    (row) => row.metadata?.source !== 'blockchain_scan',
  )
  if (manual) {
    console.warn('[deposit-monitor] tx already settled outside the scanner; skipping', {
      network: candidate.network,
      tx: candidate.txHash.slice(0, 16),
    })
  }
  return manual
}

// ---------------------------------------------------------------------------
// Main export — scanForDeposits
// ---------------------------------------------------------------------------

export type ScanOptions = {
  addressNetworks?: Array<UserAddressRow['network']>
  /** Limit the scan to these deposit networks (e.g. only the one on screen). */
  networks?: DepositScanNetwork[]
}

/**
 * Scan active user deposit addresses for new incoming deposits and credit
 * them to the user's internal wallet balance.
 *
 * Safe to call on demand and concurrently — idempotent via real tx hashes.
 *
 * @param adminSupabase  Service-role Supabase client (bypasses RLS)
 * @param userId         Optional — scan a single user (wallet page polling)
 * @param _scanDepth     Deprecated — scans are cursor-driven now
 */
export async function scanForDeposits(
  adminSupabase: SupabaseClient,
  userId?: string,
  _scanDepth?: number,
  options?: ScanOptions,
): Promise<ScanResult> {
  const errors: string[] = []
  const networkErrors: NetworkScanError[] = []
  const scannedNetworks = new Set<string>()
  let depositsFound = 0

  const wanted = new Set<DepositScanNetwork>(options?.networks?.length ? options.networks : DEPOSIT_SCAN_NETWORKS)
  const addressNetworks = new Set<UserAddressRow['network']>()
  if (EVM_NETWORKS.some((network) => wanted.has(network))) addressNetworks.add('evm')
  if (wanted.has('trc20')) addressNetworks.add('trc20')
  if (wanted.has('sol')) addressNetworks.add('sol')
  const queryNetworks = options?.addressNetworks?.length
    ? Array.from(addressNetworks).filter((network) => options.addressNetworks?.includes(network))
    : Array.from(addressNetworks)

  let query = adminSupabase
    .from('user_deposit_addresses')
    .select('id, user_id, network, address, derivation_index')
    .eq('is_active', true)
    .not('address', 'like', 'pending_%')
    .in('network', queryNetworks)

  if (userId) query = query.eq('user_id', userId)

  const { data: addresses, error: fetchError } = await query

  if (fetchError) {
    return {
      scanned: 0,
      depositsFound: 0,
      errors: [fetchError.message],
      scannedNetworks: [],
      networkErrors: [],
    }
  }

  const rows = (addresses ?? []) as UserAddressRow[]
  const evmRows = rows.filter((row) => row.network === 'evm')
  const tronRows = rows.filter((row) => row.network === 'trc20')
  const solRows = rows.filter((row) => row.network === 'sol')

  const recordError = (network: string, address: string, error: string) => {
    errors.push(`Scan error [${network}] ${address.slice(0, 8)}: ${error}`)
    networkErrors.push({ network, address, error })
  }

  const creditAll = async (candidates: DepositCandidate[], address: string) => {
    let failed = 0
    for (const candidate of candidates) {
      try {
        if (await settledOutsideScanner(adminSupabase, candidate)) continue
        const credited = await creditDeposit(adminSupabase, candidate)
        if (!credited) continue
        depositsFound += 1
        console.info('[deposit-monitor] deposit credited', {
          network: candidate.network,
          tx: candidate.txHash.slice(0, 16),
          logIndex: candidate.logIndex,
          amount: candidate.amount,
        })
        void notifyDepositCreditedFromDatabase(adminSupabase, {
          userId: candidate.userId,
          amount: candidate.amount,
          asset: candidate.asset,
          network: candidate.network,
          txHash: candidate.txHash,
          creditedAt: new Date().toISOString(),
        })
      } catch (err) {
        failed += 1
        const error = errorMessage(err)
        errors.push(`Credit error [${candidate.network}] tx=${candidate.txHash.slice(0, 16)}: ${error}`)
        networkErrors.push({ network: candidate.network, address, error })
      }
    }
    return failed
  }

  // EVM: one scope per user address in on-demand mode, one global scope per
  // chain in worker mode (all addresses in batched topic filters).
  type EvmJob = { chain: EvmChainConfig; rows: UserAddressRow[]; scope: string }
  const evmJobs: EvmJob[] = []
  for (const network of EVM_NETWORKS) {
    if (!wanted.has(network) || !evmRows.length) continue
    const chain = getEvmChainConfig(network)
    if (userId) {
      for (const row of evmRows) evmJobs.push({ chain, rows: [row], scope: `addr:${row.id}:${network}` })
    } else {
      evmJobs.push({ chain, rows: evmRows, scope: `global:${network}` })
    }
  }

  if (wanted.has('trc20') && tronRows.length) {
    const chain = getTronLogChainConfig()
    if (userId) {
      for (const row of tronRows) evmJobs.push({ chain, rows: [row], scope: `addr:${row.id}:trc20` })
    } else {
      evmJobs.push({ chain, rows: tronRows, scope: 'global:trc20' })
    }
  }

  const solScopes = wanted.has('sol') ? solRows.map((row) => `addr:${row.id}:sol`) : []
  const cursors = await loadCursors(adminSupabase, [...evmJobs.map((job) => job.scope), ...solScopes])

  const evmTasks = evmJobs.map(async (job) => {
    scannedNetworks.add(job.chain.network)
    const label = job.rows.length === 1 ? job.rows[0].address : `${job.rows.length} addresses`
    try {
      const head = await scanEvmChain(job.chain, job.rows, cursors.get(job.scope))
      const failed = await creditAll(head.candidates, label)
      // If any credit failed, keep the old cursor so the same blocks are
      // re-read next time (crediting is idempotent, so nothing doubles).
      if (failed > 0) return
      await saveCursor(adminSupabase, job.scope, head.state)

      if (typeof head.state.gapFrom === 'number') {
        const gap = await fillEvmGap(
          job.chain,
          job.rows,
          head.state,
          userId ? GAP_BACKFILL_CALLS : GAP_BACKFILL_CALLS * 4,
        )
        const gapFailed = await creditAll(gap.candidates, label)
        if (gapFailed === 0) await saveCursor(adminSupabase, job.scope, gap.state)
        if (gap.gapError) {
          console.warn('[deposit-monitor] gap back-fill pending', {
            network: job.chain.network,
            scope: job.scope,
            error: gap.gapError,
          })
        }
      }
    } catch (err) {
      recordError(job.chain.network, label, errorMessage(err))
    }
  })

  // TronGrid history runs on every scan alongside the JSON-RPC log layer, so
  // either one alone is enough to catch a Tron deposit.
  const tronTask = wanted.has('trc20')
    ? mapWithConcurrencyLimit(tronRows, PER_ADDRESS_CONCURRENCY, async (row) => {
        scannedNetworks.add('trc20')
        try {
          const candidates = await fetchTrc20Deposits(row.address)
          for (const candidate of candidates) {
            candidate.addressId = row.id
            candidate.userId = row.user_id
          }
          await creditAll(candidates, row.address)
        } catch (err) {
          recordError('trc20', row.address, errorMessage(err))
        }
      })
    : Promise.resolve([])

  const solTask = wanted.has('sol')
    ? mapWithConcurrencyLimit(solRows, PER_ADDRESS_CONCURRENCY, async (row) => {
        scannedNetworks.add('sol')
        const scope = `addr:${row.id}:sol`
        try {
          const result = await fetchSolanaDeposits(adminSupabase, row.address, cursors.get(scope))
          for (const candidate of result.candidates) {
            candidate.addressId = row.id
            candidate.userId = row.user_id
          }
          const failed = await creditAll(result.candidates, row.address)
          if (failed === 0) await saveCursor(adminSupabase, scope, result.state)
        } catch (err) {
          recordError('sol', row.address, errorMessage(err))
        }
      })
    : Promise.resolve([])

  await Promise.all([...evmTasks, tronTask, solTask])

  return {
    scanned: rows.length,
    depositsFound,
    errors,
    scannedNetworks: Array.from(scannedNetworks),
    networkErrors,
  }
}
