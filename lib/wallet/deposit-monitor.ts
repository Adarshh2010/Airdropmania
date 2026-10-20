/**
 * Deposit monitor — detects incoming token transfers to user sub-wallets.
 *
 * Uses REAL blockchain transaction APIs to fetch actual transaction hashes.
 * Every deposit is stored with its on-chain tx_hash under a UNIQUE(tx_hash, network)
 * constraint — running this scanner concurrently or repeatedly will NEVER
 * double-credit a user.
 *
 * Supported chains:
 *   • TRC20  — TronGrid /v1/accounts/{addr}/transactions/trc20
 *   • BEP20  — QuickNode BSC eth_getLogs (ERC20 Transfer events)
 *   • ERC20  — QuickNode ETH eth_getLogs (ERC20 Transfer events)
 *   • Base   — Base RPC   eth_getLogs (ERC20 Transfer events)
 *   • Solana — Solana RPC getSignaturesForAddress + getParsedTransaction
 *
 * Server-only — never import on the client side.
 */

import type { SupabaseClient } from '@supabase/supabase-js'
import { notifyDepositCreditedFromDatabase } from '../email/transactional'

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

const RPC_TIMEOUT_MS = 8_000
const EVM_DEFAULT_LOGS_MAX_BLOCK_RANGE = 10
const EVM_DEFAULT_LOGS_RANGE_CONCURRENCY = 4
const EVM_MIN_ADAPTIVE_LOGS_BLOCK_RANGE = 10
const EVM_CHAIN_LOGS_MAX_BLOCK_RANGE_DEFAULTS: Record<string, number> = {
  base: 1000,
  bep20: 10,
}
const EVM_CHAIN_LOGS_RANGE_CONCURRENCY_DEFAULTS: Record<string, number> = {
  bep20: 3,
}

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

// ---------------------------------------------------------------------------
// TRC20 — TronGrid transaction history API
// ---------------------------------------------------------------------------

const TRON_USDT_CONTRACT = 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t'
const TRONGRID_BASE_URL = 'https://api.trongrid.io'
const TRON_USDT_DECIMALS = 6

type TronTrc20Tx = {
  transaction_id?: string
  token_info?: { symbol?: string; decimals?: number }
  to?: string
  from?: string
  type?: string
  value?: string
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
    throw new Error(`TronGrid query failed: ${err instanceof Error ? err.message : String(err)}`)
  }

  const txList = data.data ?? []
  const candidates: DepositCandidate[] = []

  for (const tx of txList) {
    if (!tx.transaction_id) continue
    // Only incoming USDT transfers
    if (tx.to?.toLowerCase() !== walletAddress.toLowerCase()) continue
    if (!tx.value || tx.value === '0') continue

    const decimals = tx.token_info?.decimals ?? TRON_USDT_DECIMALS
    const amount = parseTokenUnits(BigInt(tx.value), decimals)
    if (amount < 0.001) continue

    candidates.push({
      addressId: '',   // filled by caller
      userId: '',      // filled by caller
      network: 'trc20',
      asset: 'USDT',
      txHash: tx.transaction_id,
      logIndex: 0,
      amount,
    })
  }

  return candidates
}

// ---------------------------------------------------------------------------
// EVM — eth_getLogs (BEP20 / ERC20 / Base)
// ---------------------------------------------------------------------------

export const ERC20_TRANSFER_TOPIC =
  '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef'

// Chain config — all values come from env vars already set in Vercel
export const EVM_CHAIN_CONFIGS: Array<{
  key: string
  network: string
  asset: string
  rpcUrlEnv: string
  fallbackRpcUrls: string[]
  contractEnv: string
  defaultContract: string
  decimalsEnv: string
  defaultDecimals: number
  chunkSize: number
  fallbackChunkSize: number
  fallbackScanDepth: number
}> = [
  {
    key: 'bep20',
    network: 'bep20',
    asset: 'USDT',
    rpcUrlEnv: 'QUICKNODE_BSC_URL',
    fallbackRpcUrls: [
      'https://bsc-mainnet.public.blastapi.io',
    ],
    contractEnv: 'BEP20_USDT_CONTRACT',
    defaultContract: '0x55d398326f99059ff775485246999027b3197955',
    decimalsEnv: 'BEP20_USDT_DECIMALS',
    defaultDecimals: 18,
    chunkSize: 1000,
    fallbackChunkSize: 100,
    fallbackScanDepth: 300,
  },
  {
    key: 'erc20',
    network: 'erc20',
    asset: 'USDT',
    rpcUrlEnv: 'QUICKNODE_ETH_URL',
    fallbackRpcUrls: [
      'https://eth.llamarpc.com',
      'https://rpc.flashbots.net',
      'https://ethereum-rpc.publicnode.com',
    ],
    contractEnv: 'ERC20_USDT_CONTRACT',
    defaultContract: '0xdAC17F958D2ee523a2206206994597C13D831ec7',
    decimalsEnv: 'ERC20_USDT_DECIMALS',
    defaultDecimals: 6,
    chunkSize: 100,
    fallbackChunkSize: 100,
    fallbackScanDepth: 300,
  },
  {
    key: 'base',
    network: 'base',
    asset: 'USDC',
    rpcUrlEnv: 'BASE_RPC_URL',
    fallbackRpcUrls: [
      'https://mainnet.base.org',
    ],
    contractEnv: 'BASE_USDC_CONTRACT',
    defaultContract: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913',
    decimalsEnv: 'BASE_USDC_DECIMALS',
    defaultDecimals: 6,
    chunkSize: 1000,
    fallbackChunkSize: 1000,
    fallbackScanDepth: 1000,
  },
]

type EthLog = {
  transactionHash?: string
  topics?: string[]
  data?: string
  logIndex?: string
}

type EthRpcResponse = {
  result?: EthLog[] | string
  error?: { message?: string }
}

export async function evmRpc<T>(url: string, method: string, params: unknown[]): Promise<T> {
  const res = await fetchWithTimeout(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
    cache: 'no-store',
  })
  if (!res.ok) throw new Error(`EVM RPC HTTP ${res.status}`)
  const data = (await res.json()) as EthRpcResponse
  if (data.error) throw new Error(data.error.message ?? 'EVM RPC error')
  return data.result as T
}

function readPositiveIntegerEnv(name: string, fallback: number) {
  const value = Number(process.env[name])
  return Number.isInteger(value) && value > 0 ? value : fallback
}

function getEvmLogsMaxBlockRange(network: string) {
  const networkDefault =
    EVM_CHAIN_LOGS_MAX_BLOCK_RANGE_DEFAULTS[network] ??
    readPositiveIntegerEnv('EVM_GET_LOGS_MAX_BLOCK_RANGE', EVM_DEFAULT_LOGS_MAX_BLOCK_RANGE)

  return readPositiveIntegerEnv(
    `${network.toUpperCase()}_GET_LOGS_MAX_BLOCK_RANGE`,
    networkDefault,
  )
}

function getEvmLogsRangeConcurrency(network: string) {
  const networkDefault =
    EVM_CHAIN_LOGS_RANGE_CONCURRENCY_DEFAULTS[network] ??
    readPositiveIntegerEnv('EVM_GET_LOGS_RANGE_CONCURRENCY', EVM_DEFAULT_LOGS_RANGE_CONCURRENCY)

  return readPositiveIntegerEnv(
    `${network.toUpperCase()}_GET_LOGS_RANGE_CONCURRENCY`,
    networkDefault,
  )
}

function isBep20(network: string) {
  return network === 'bep20'
}

function isRateLimitError(message: string) {
  return /HTTP\s+429|rate limit|too many requests/i.test(message)
}

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function logBep20(message: string, details: Record<string, unknown> = {}) {
  console.info(`[wallet:bep20] ${message}`, details)
}

function warnBep20(message: string, details: Record<string, unknown> = {}) {
  console.warn(`[wallet:bep20] ${message}`, details)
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

async function fetchEvmLogsAdaptive(
  rpcUrl: string,
  params: {
    from: number
    to: number
    tokenContract: string
    paddedAddress: string
  },
): Promise<EthLog[]> {
  const fromHex = `0x${params.from.toString(16)}`
  const toHex = `0x${params.to.toString(16)}`

  try {
    return await evmRpc<EthLog[]>(rpcUrl, 'eth_getLogs', [
      {
        fromBlock: fromHex,
        toBlock: toHex,
        address: params.tokenContract,
        topics: [
          ERC20_TRANSFER_TOPIC,
          null,
          params.paddedAddress,
        ],
      },
    ])
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    const rangeSize = params.to - params.from + 1
    const canSplit =
      rangeSize > EVM_MIN_ADAPTIVE_LOGS_BLOCK_RANGE &&
      !/HTTP\s+(401|403|429|5\d\d)/i.test(message) &&
      !/unauthorized|forbidden|rate limit|too many/i.test(message)

    if (!canSplit) throw error

    const mid = Math.floor((params.from + params.to) / 2)
    const [left, right] = await Promise.all([
      fetchEvmLogsAdaptive(rpcUrl, {
        ...params,
        to: mid,
      }),
      fetchEvmLogsAdaptive(rpcUrl, {
        ...params,
        from: mid + 1,
      }),
    ])

    return [...left, ...right]
  }
}

async function fetchEvmLogsInSafeRanges(
  rpcUrl: string,
  params: {
    network: string
    from: number
    to: number
    tokenContract: string
    paddedAddress: string
    maxBlockRange: number
    concurrency: number
  },
) {
  const ranges = buildEvmBlockRanges(params.from, params.to, params.maxBlockRange)
  const shouldLogBep20 = isBep20(params.network)

  if (shouldLogBep20) {
    logBep20('scan chunk split', {
      rpc: describeRpcUrl(rpcUrl),
      from: params.from,
      to: params.to,
      rangeCount: ranges.length,
      maxBlockRange: params.maxBlockRange,
      concurrency: params.concurrency,
    })
  }

  // Providers such as Alchemy, BlastAPI, and PublicNode can reject large
  // eth_getLogs windows with HTTP 400. Split before sending the request so
  // the first attempt is already provider-safe; fetchEvmLogsAdaptive only
  // handles unexpected provider-specific tightening below this configured cap.
  const logsByRange = await mapWithConcurrencyLimit(
    ranges,
    params.concurrency,
    async (range, index) => {
      let retryCount = 0

      try {
        while (true) {
          try {
            const logs = await fetchEvmLogsAdaptive(rpcUrl, {
              from: range.from,
              to: range.to,
              tokenContract: params.tokenContract,
              paddedAddress: params.paddedAddress,
            })

            if (shouldLogBep20) {
              logBep20('eth_getLogs range complete', {
                rpc: describeRpcUrl(rpcUrl),
                rangeIndex: index + 1,
                rangeCount: ranges.length,
                from: range.from,
                to: range.to,
                logsReturned: logs.length,
                retryCount,
              })
            }

            return logs
          } catch (error) {
            const message = error instanceof Error ? error.message : String(error)
            const canRetryBep20 = shouldLogBep20 && isRateLimitError(message) && retryCount < 2

            if (!canRetryBep20) throw error

            retryCount += 1
            warnBep20('eth_getLogs rate limited; retrying', {
              rpc: describeRpcUrl(rpcUrl),
              from: range.from,
              to: range.to,
              retryCount,
              error: message,
            })
            await delay(750 * retryCount)
          }
        }
      } catch (error) {
        if (shouldLogBep20) {
          warnBep20('eth_getLogs range failed', {
            rpc: describeRpcUrl(rpcUrl),
            from: range.from,
            to: range.to,
            retryCount,
            error: error instanceof Error ? error.message : String(error),
            rateLimited: isRateLimitError(error instanceof Error ? error.message : String(error)),
          })
        }

        throw new Error(
          `eth_getLogs failed (${range.from} to ${range.to}): ${
            error instanceof Error ? error.message : String(error)
          }`,
        )
      }
    },
  )

  return logsByRange.flat()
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
 * Fetch ERC-20 Transfer events TO walletAddress for a given contract.
 *
 * Scans the last scanDepth blocks, then splits eth_getLogs requests into
 * provider-safe block windows before sending RPC calls.
 * The UNIQUE(tx_hash, network) constraint in detected_deposits prevents
 * double-crediting, so scanning the same range repeatedly is safe.
 */
async function fetchEvmDeposits(
  rpcUrl: string,
  tokenContract: string,
  walletAddress: string,
  decimals: number,
  network: string,
  asset: string,
  scanDepth: number = 5000,
  chunkSize: number = 1000,
): Promise<DepositCandidate[]> {
  if (!rpcUrl) throw new Error('RPC URL not configured')

  // Get latest block number
  let latestHex: string
  try {
    latestHex = await evmRpc<string>(rpcUrl, 'eth_blockNumber', [])
  } catch (err) {
    throw new Error(`Block number query failed: ${err instanceof Error ? err.message : String(err)}`)
  }
  const latest = Number(BigInt(latestHex))

  // Scan last scanDepth blocks
  const SCAN_DEPTH = scanDepth
  const MAX_LOGS_BLOCK_RANGE = getEvmLogsMaxBlockRange(network)
  const LOGS_RANGE_CONCURRENCY = getEvmLogsRangeConcurrency(network)
  const CHUNK_SIZE = Math.max(1, Math.floor(chunkSize))
  const scanFrom = Math.max(0, latest - SCAN_DEPTH)
  const shouldLogBep20 = isBep20(network)

  // Pad wallet address to 32-byte topic
  const paddedAddr = `0x000000000000000000000000${walletAddress.replace('0x', '').toLowerCase()}`

  const candidates: DepositCandidate[] = []

  if (shouldLogBep20) {
    logBep20('scan started', {
      rpc: describeRpcUrl(rpcUrl),
      currentBlock: latest,
      scanFrom,
      scanTo: latest,
      scanDepth: SCAN_DEPTH,
      chunkSize: CHUNK_SIZE,
      maxBlockRange: MAX_LOGS_BLOCK_RANGE,
      concurrency: LOGS_RANGE_CONCURRENCY,
      tokenContract,
      wallet: `${walletAddress.slice(0, 8)}...${walletAddress.slice(-6)}`,
    })
  }

  // Scan in provider-safe chunks from oldest to newest. This preserves the
  // existing latest-scanDepth window while avoiding oversized eth_getLogs
  // ranges that common RPC providers reject with HTTP 400.
  for (let from = scanFrom; from <= latest; from += CHUNK_SIZE) {
    const to = Math.min(from + CHUNK_SIZE - 1, latest)
    let logs: EthLog[]
    try {
      logs = await fetchEvmLogsInSafeRanges(rpcUrl, {
        network,
        from,
        to,
        tokenContract,
        paddedAddress: paddedAddr,
        maxBlockRange: MAX_LOGS_BLOCK_RANGE,
        concurrency: LOGS_RANGE_CONCURRENCY,
      })
    } catch (err) {
      if (shouldLogBep20) {
        warnBep20('block range query failed', {
          rpc: describeRpcUrl(rpcUrl),
          from,
          to,
          currentBlock: latest,
          error: err instanceof Error ? err.message : String(err),
          rateLimited: isRateLimitError(err instanceof Error ? err.message : String(err)),
        })
      }
      throw new Error(`Block range query failed (${from} to ${to}): ${err instanceof Error ? err.message : String(err)}`)
    }

    if (shouldLogBep20) {
      logBep20('chunk scanned', {
        rpc: describeRpcUrl(rpcUrl),
        from,
        to,
        logsReturned: logs.length,
      })
    }

    for (const log of logs ?? []) {
      if (!log.transactionHash) continue
      if (!log.data || log.data === '0x') continue

      let raw: bigint
      try {
        raw = BigInt(log.data)
      } catch {
        continue
      }
      if (raw === BigInt(0)) continue

      const amount = parseTokenUnits(raw, decimals)
      if (amount < 0.001) continue

      if (shouldLogBep20) {
        logBep20('matching transfer found', {
          tx: log.transactionHash.slice(0, 16),
          logIndex: log.logIndex,
          amount,
        })
      }

      candidates.push({
        addressId: '',
        userId: '',
        network,
        asset,
        txHash: log.transactionHash,
        logIndex: ('logIndex' in log && typeof log.logIndex === 'string') ? parseInt(log.logIndex, 16) : 0,
        amount,
      })
    }
  }

  if (shouldLogBep20) {
    logBep20('scan completed', {
      rpc: describeRpcUrl(rpcUrl),
      currentBlock: latest,
      scanFrom,
      scanTo: latest,
      candidates: candidates.length,
    })
  }

  return candidates
}

async function fetchEvmDepositsWithFallbacks(
  rpcUrls: string[],
  tokenContract: string,
  walletAddress: string,
  decimals: number,
  network: string,
  asset: string,
  scanDepth: number | undefined,
  primaryChunkSize: number,
  fallbackChunkSize: number,
  fallbackScanDepth: number,
): Promise<DepositCandidate[]> {
  const providerErrors: string[] = []
  let emptySuccess = false

  for (let i = 0; i < rpcUrls.length; i += 1) {
    const rpcUrl = rpcUrls[i]
    const isPrimary = i === 0
    const effectiveScanDepth = Math.max(scanDepth ?? fallbackScanDepth, fallbackScanDepth)
    const effectiveChunkSize = isPrimary ? primaryChunkSize : fallbackChunkSize

    try {
      if (isBep20(network)) {
        logBep20('trying RPC provider', {
          rpc: describeRpcUrl(rpcUrl),
          providerIndex: i + 1,
          providerCount: rpcUrls.length,
          primary: isPrimary,
          scanDepth: effectiveScanDepth,
          chunkSize: effectiveChunkSize,
        })
      }

      const candidates = await fetchEvmDeposits(
        rpcUrl,
        tokenContract,
        walletAddress,
        decimals,
        network,
        asset,
        effectiveScanDepth,
        effectiveChunkSize,
      )
      if (candidates.length > 0) return candidates
      emptySuccess = true
    } catch (err) {
      if (isBep20(network)) {
        warnBep20('RPC provider failed', {
          rpc: describeRpcUrl(rpcUrl),
          providerIndex: i + 1,
          error: err instanceof Error ? err.message : String(err),
          rateLimited: isRateLimitError(err instanceof Error ? err.message : String(err)),
        })
      }

      providerErrors.push(
        `${describeRpcUrl(rpcUrl)}: ${err instanceof Error ? err.message : String(err)}`,
      )
    }
  }

  if (emptySuccess) return []
  throw new Error(providerErrors.join(' | ') || 'No EVM RPC providers available')
}

// ---------------------------------------------------------------------------
// Solana — getSignaturesForAddress + getParsedTransaction
// ---------------------------------------------------------------------------

const SOLANA_USDT_MINT =
  process.env.SOLANA_USDT_MINT || 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB'
const SOLANA_FALLBACK_RPC_URLS = [
  'https://solana-rpc.publicnode.com',
  'https://api.mainnet-beta.solana.com',
]

type SolSignatureInfo = {
  signature?: string
  err?: unknown
}

type SolSignatureRecord = SolSignatureInfo & {
  rpcUrl: string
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

type SolanaAccountKey =
  | string
  | {
      pubkey?: string
    }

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

type SolRpcResponse<T> = {
  result?: T
  error?: { message?: string }
}

type SolTokenAccountsByOwnerResult = {
  value?: Array<{
    pubkey?: string
  }>
}

type SolTokenAccountInfo = {
  value?: {
    data?: {
      parsed?: {
        info?: {
          mint?: string
          owner?: string
        }
      }
    }
  } | null
}

async function solanaRpc<T>(rpcUrl: string, method: string, params: unknown[]): Promise<T> {
  const res = await fetchWithTimeout(rpcUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
    cache: 'no-store',
  })
  if (!res.ok) throw new Error(`Solana RPC HTTP ${res.status}`)
  const data = (await res.json()) as SolRpcResponse<T>
  if (data.error) throw new Error(data.error.message ?? 'Solana RPC error')
  return data.result as T
}

function getSolanaRpcUrls() {
  return uniqueValues([
    process.env.SOLANA_RPC_URL,
    process.env.NEXT_PUBLIC_SOLANA_RPC_URL,
    ...SOLANA_FALLBACK_RPC_URLS,
  ])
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

  const owner = new PublicKey(ownerAddress)
  const mint = new PublicKey(mintAddress)
  return (await getAssociatedTokenAddress(mint, owner)).toBase58()
}

async function solanaRpcFromAny<T>(
  rpcUrls: string[],
  method: string,
  params: unknown[],
): Promise<T> {
  const errors: string[] = []

  for (const rpcUrl of rpcUrls) {
    try {
      return await solanaRpc<T>(rpcUrl, method, params)
    } catch (error) {
      errors.push(`${describeRpcUrl(rpcUrl)}: ${error instanceof Error ? error.message : String(error)}`)
    }
  }

  throw new Error(errors.join(' | ') || 'Solana RPC unavailable')
}

async function getSolanaTokenAccountsByOwner(
  ownerAddress: string,
  mintAddress: string,
  rpcUrls: string[],
) {
  const result = await solanaRpcFromAny<SolTokenAccountsByOwnerResult>(
    rpcUrls,
    'getTokenAccountsByOwner',
    [
      ownerAddress,
      { mint: mintAddress },
      { encoding: 'jsonParsed', commitment: 'confirmed' },
    ],
  )

  return (result.value ?? [])
    .map((account) => account.pubkey)
    .filter((pubkey): pubkey is string => Boolean(pubkey))
}

async function getSolanaTokenAccountInfo(
  tokenAccount: string,
  rpcUrls: string[],
) {
  const result = await solanaRpcFromAny<SolTokenAccountInfo>(
    rpcUrls,
    'getAccountInfo',
    [
      tokenAccount,
      { encoding: 'jsonParsed', commitment: 'confirmed' },
    ],
  )

  const info = result.value?.data?.parsed?.info
  return {
    mint: info?.mint ?? '',
    owner: info?.owner ?? '',
  }
}

/**
 * Fetch recent USDT SPL token transfers to walletAddress on Solana.
 * Checks the owner wallet, derived ATA, and any existing USDT token accounts.
 */
async function fetchSolanaDeposits(walletAddress: string): Promise<DepositCandidate[]> {
  const rpcUrls = getSolanaRpcUrls()
  let associatedTokenAccount = ''
  let ownedTokenAccounts: string[] = []

  try {
    associatedTokenAccount = await getSolanaAssociatedTokenAccount(walletAddress, SOLANA_USDT_MINT)
  } catch (err) {
    throw new Error(`Solana associated token account derivation failed: ${err instanceof Error ? err.message : String(err)}`)
  }

  try {
    ownedTokenAccounts = await getSolanaTokenAccountsByOwner(walletAddress, SOLANA_USDT_MINT, rpcUrls)
  } catch {
    // Fall back to owner + derived ATA. Some public RPCs rate-limit this call.
  }

  const scanAddresses = uniqueValues([walletAddress, associatedTokenAccount, ...ownedTokenAccounts])
  const signaturesByHash = new Map<string, SolSignatureRecord>()
  const signatureErrors: string[] = []

  for (const address of scanAddresses) {
    let addressQuerySucceeded = false

    for (const rpcUrl of rpcUrls) {
      try {
        const signatures = await solanaRpc<SolSignatureInfo[]>(rpcUrl, 'getSignaturesForAddress', [
          address,
          { limit: 50 },
        ])

        addressQuerySucceeded = true
        for (const signature of signatures) {
          if (signature.signature) {
            signaturesByHash.set(signature.signature, { ...signature, rpcUrl })
          }
        }

        if (signatures.length > 0) break
      } catch (err) {
        signatureErrors.push(
          `${describeRpcUrl(rpcUrl)} ${address.slice(0, 8)}: ${err instanceof Error ? err.message : String(err)}`,
        )
      }
    }

    if (!addressQuerySucceeded) {
      throw new Error(`Solana signature query failed: ${signatureErrors.join(' | ')}`)
    }
  }

  const signatures = Array.from(signaturesByHash.values())
  const candidates: DepositCandidate[] = []

  // Process signatures in parallel (max 8 at a time to avoid rate limits)
  const BATCH = 8
  for (let i = 0; i < signatures.length; i += BATCH) {
    const batch = signatures.slice(i, i + BATCH)
    await Promise.all(
      batch.map(async (sig) => {
        if (!sig.signature || sig.err) return

        let parsed: SolParsedTx | null = null
        for (const rpcUrl of uniqueValues([sig.rpcUrl, ...rpcUrls])) {
          try {
            parsed = await solanaRpc<SolParsedTx>(rpcUrl, 'getTransaction', [
              sig.signature,
              { encoding: 'jsonParsed', commitment: 'confirmed', maxSupportedTransactionVersion: 0 },
            ])
            break
          } catch {
            // Try the next Solana RPC. Rate limits are common on public endpoints.
          }
        }
        if (!parsed) return

        if (parsed.meta?.err) return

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
          let owner = postBalance.owner ?? ''
          const tokenAccountMatches =
            tokenAccount === associatedTokenAccount ||
            ownedTokenAccounts.includes(tokenAccount)

          if ((!owner || (!tokenAccountMatches && owner !== walletAddress)) && tokenAccount) {
            try {
              const info = await getSolanaTokenAccountInfo(tokenAccount, uniqueValues([sig.rpcUrl, ...rpcUrls]))
              owner = info.owner || owner
            } catch {
              // Token balance metadata is usually enough. Keep scanning if this RPC call fails.
            }
          }

          const ownerMatches = owner === walletAddress
          if (!ownerMatches && !tokenAccountMatches) continue

          const preBalance = preBalances.get(postBalance.accountIndex)
          const postAmount = solanaTokenAmount(postBalance)
          const preAmount = preBalance?.mint === SOLANA_USDT_MINT ? solanaTokenAmount(preBalance) : BigInt(0)
          const delta = postAmount - preAmount
          if (delta <= BigInt(0)) continue

          amountRaw += delta
          decimals = postBalance.uiTokenAmount?.decimals ?? decimals
        }

        if (amountRaw <= BigInt(0)) return

        const amount = parseTokenUnits(amountRaw, decimals)
        if (amount < 0.001) return

        candidates.push({
          addressId: '',
          userId: '',
          network: 'sol',
          asset: 'USDT',
          txHash: sig.signature,
          logIndex: 0,
          amount,
        })
      }),
    )
  }

  return candidates
}

// ---------------------------------------------------------------------------
// Credit helper — idempotent via UNIQUE(tx_hash, network) constraint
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
    const isSignatureMismatch = /function.*does not exist|wrong number of arguments|unknown argument|unexpected.*input_log_index|no overload|attribute.*not found/i.test(message)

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

// ---------------------------------------------------------------------------
// Main export — scanForDeposits
// ---------------------------------------------------------------------------

/**
 * Scan all active user deposit addresses for new incoming deposits.
 * Credits any new deposits to the user's internal wallet balance.
 *
 * Safe to call on demand — idempotent via real tx hashes.
 * Designed for wallet/deposit page loads, refresh buttons, and manual API calls.
 *
 * @param adminSupabase  Service-role Supabase client (bypasses RLS)
 * @param userId         Optional — filter to a single user for fast refresh
 */
export async function scanForDeposits(
  adminSupabase: SupabaseClient,
  userId?: string,
  scanDepth?: number,
  options?: {
    addressNetworks?: Array<UserAddressRow['network']>
  },
): Promise<ScanResult> {
  const errors: string[] = []
  const networkErrors: NetworkScanError[] = []
  const scannedNetworks = new Set<string>()
  let depositsFound = 0

  // ── Fetch active deposit addresses ────────────────────────────────────────

  let query = adminSupabase
    .from('user_deposit_addresses')
    .select('id, user_id, network, address, derivation_index')
    .eq('is_active', true)
    .not('address', 'like', 'pending_%')

  if (userId) query = query.eq('user_id', userId)
  if (options?.addressNetworks?.length) query = query.in('network', options.addressNetworks)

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

  type ScanTask = {
    network: string
    row: UserAddressRow
    run: () => Promise<DepositCandidate[]>
  }

  const tasks: ScanTask[] = []

  for (const row of rows) {
    if (row.network === 'trc20') {
      tasks.push({
        network: 'trc20',
        row,
        run: () => fetchTrc20Deposits(row.address),
      })
    } else if (row.network === 'evm') {
      for (const cfg of EVM_CHAIN_CONFIGS) {
        tasks.push({
          network: cfg.network,
          row,
          run: () => {
            const rpcUrls = uniqueValues([
              process.env[cfg.rpcUrlEnv],
              ...cfg.fallbackRpcUrls,
            ])
            const contract = (
              process.env[cfg.contractEnv] ?? cfg.defaultContract
            ).toLowerCase()
            const decimals = parseInt(
              process.env[cfg.decimalsEnv] ?? String(cfg.defaultDecimals),
              10,
            )

            return fetchEvmDepositsWithFallbacks(
              rpcUrls,
              contract,
              row.address,
              decimals,
              cfg.network,
              cfg.asset,
              scanDepth,
              cfg.chunkSize,
              cfg.fallbackChunkSize,
              cfg.fallbackScanDepth,
            )
          },
        })
      }
    } else if (row.network === 'sol') {
      tasks.push({
        network: 'sol',
        row,
        run: () => fetchSolanaDeposits(row.address),
      })
    }
  }

  await Promise.all(
    tasks.map(async (task) => {
      scannedNetworks.add(task.network)
      let candidates: DepositCandidate[] = []

      try {
        candidates = await task.run()
      } catch (err) {
        const error = err instanceof Error ? err.message : String(err)
        const message = task.network === 'bep20' || task.network === 'erc20' || task.network === 'base'
          ? `EVM scan error [${task.network}] ${task.row.address.slice(0, 8)}: ${error}`
          : `Scan error [${task.network}] ${task.row.address.slice(0, 8)}: ${error}`
        errors.push(message)
        networkErrors.push({
          network: task.network,
          address: task.row.address,
          error,
        })
        return
      }

      // Attach row metadata and credit each deposit idempotently
      for (const c of candidates) {
        c.addressId = task.row.id
        c.userId = task.row.user_id

        try {
          const credited = await creditDeposit(adminSupabase, c)
          if (credited) {
            if (c.network === 'bep20') {
              logBep20('deposit credited', {
                tx: c.txHash.slice(0, 16),
                logIndex: c.logIndex,
                amount: c.amount,
              })
            }

            depositsFound++
            void notifyDepositCreditedFromDatabase(adminSupabase, {
              userId: c.userId,
              amount: c.amount,
              asset: c.asset,
              network: c.network,
              txHash: c.txHash,
              creditedAt: new Date().toISOString(),
            })
          } else if (c.network === 'bep20') {
            logBep20('duplicate skipped', {
              tx: c.txHash.slice(0, 16),
              logIndex: c.logIndex,
              amount: c.amount,
            })
          }
        } catch (err) {
          const error = err instanceof Error ? err.message : String(err)
          errors.push(`Credit error [${c.network}] tx=${c.txHash.slice(0, 16)}: ${error}`)
          networkErrors.push({
            network: c.network,
            address: task.row.address,
            error,
          })
        }
      }
    }),
  )

  return {
    scanned: rows.length,
    depositsFound,
    errors,
    scannedNetworks: Array.from(scannedNetworks),
    networkErrors,
  }
}
