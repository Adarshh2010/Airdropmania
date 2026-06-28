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

export type ScanResult = {
  scanned: number
  depositsFound: number
  errors: string[]
}

const RPC_TIMEOUT_MS = 8_000
const SCAN_CONCURRENCY_LIMIT = 15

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

async function runWithConcurrencyLimit<T>(
  items: T[],
  limit: number,
  worker: (item: T, index: number) => Promise<void>,
) {
  let nextIndex = 0
  const workerCount = Math.min(Math.max(1, limit), items.length)

  await Promise.all(
    Array.from({ length: workerCount }, async () => {
      while (nextIndex < items.length) {
        const index = nextIndex
        nextIndex += 1
        await worker(items[index], index)
      }
    }),
  )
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
    fallbackScanDepth: 2000,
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
    chunkSize: 250,
    fallbackChunkSize: 250,
    fallbackScanDepth: 25_000,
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
    fallbackScanDepth: 5000,
  },
]

type EthLog = {
  transactionHash?: string
  topics?: string[]
  data?: string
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
      rangeSize > 25 &&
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
 * Scans the last 200,000 blocks in 10,000-block chunks.
 * On BSC (~3s/block) that's ~7 days. On ETH (~12s/block) ~28 days.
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
  const CHUNK_SIZE = chunkSize
  const scanFrom = Math.max(0, latest - SCAN_DEPTH)

  // Pad wallet address to 32-byte topic
  const paddedAddr = `0x000000000000000000000000${walletAddress.replace('0x', '').toLowerCase()}`

  const candidates: DepositCandidate[] = []

  // Scan in chunks from oldest to newest
  for (let from = scanFrom; from <= latest; from += CHUNK_SIZE) {
    const to = Math.min(from + CHUNK_SIZE - 1, latest)
    let logs: EthLog[]
    try {
      logs = await fetchEvmLogsAdaptive(rpcUrl, {
        from,
        to,
        tokenContract,
        paddedAddress: paddedAddr,
      })
    } catch (err) {
      throw new Error(`Block range query failed (${from} to ${to}): ${err instanceof Error ? err.message : String(err)}`)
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
            parsed = await solanaRpc<SolParsedTx>(rpcUrl, 'getParsedTransaction', [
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
  const { data: credited, error } = await adminSupabase.rpc('credit_detected_deposit', {
    input_address_id: deposit.addressId,
    input_user_id: deposit.userId,
    input_network: deposit.network,
    input_asset: deposit.asset,
    input_tx_hash: deposit.txHash,
    input_amount: deposit.amount,
    input_log_index: deposit.logIndex,
  })

  if (error) {
    if (
      error.code === 'PGRST202' ||
      /input_log_index|schema cache|Could not find.*credit_detected_deposit/i.test(error.message)
    ) {
      const { data: legacyCredited, error: legacyError } = await adminSupabase.rpc('credit_detected_deposit', {
        input_address_id: deposit.addressId,
        input_user_id: deposit.userId,
        input_network: deposit.network,
        input_asset: deposit.asset,
        input_tx_hash: deposit.txHash,
        input_amount: deposit.amount,
      })

      if (legacyError) {
        throw new Error(`credit_detected_deposit RPC failed: ${legacyError.message}`)
      }

      return Boolean(legacyCredited)
    }

    throw new Error(`credit_detected_deposit RPC failed: ${error.message}`)
  }

  return Boolean(credited)
}

// ---------------------------------------------------------------------------
// Main export — scanForDeposits
// ---------------------------------------------------------------------------

/**
 * Scan all active user deposit addresses for new incoming deposits.
 * Credits any new deposits to the user's internal wallet balance.
 *
 * Safe to call as frequently as desired — idempotent via real tx hashes.
 * Designed to be called by a cron job OR by the user-triggered refresh button.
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
    return { scanned: 0, depositsFound: 0, errors: [fetchError.message] }
  }

  const rows = (addresses ?? []) as UserAddressRow[]

  // ── Scan each address across all relevant chains ──────────────────────────

  await runWithConcurrencyLimit(
    rows,
    SCAN_CONCURRENCY_LIMIT,
    async (row) => {
      const candidates: DepositCandidate[] = []

      try {
        if (row.network === 'trc20') {
          // TronGrid real transaction history
          const txs = await fetchTrc20Deposits(row.address)
          candidates.push(...txs)
        } else if (row.network === 'evm') {
          // EVM address is shared across BEP20, ERC20, and Base. Scan those
          // chains sequentially within this address job so the outer worker
          // pool remains the global concurrency gate.
          for (const cfg of EVM_CHAIN_CONFIGS) {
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

            try {
              const txs = await fetchEvmDepositsWithFallbacks(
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
              candidates.push(...txs)
            } catch (err) {
              errors.push(
                `EVM scan error [${cfg.network}] ${row.address.slice(0, 8)}: ${
                  err instanceof Error ? err.message : String(err)
                }`,
              )
            }
          }
        } else if (row.network === 'sol') {
          // Solana SPL token transfer history
          const txs = await fetchSolanaDeposits(row.address)
          candidates.push(...txs)
        }
      } catch (err) {
        errors.push(
          `Scan error [${row.network}] ${row.address.slice(0, 8)}: ${
            err instanceof Error ? err.message : String(err)
          }`,
        )
        return
      }

      // Attach row metadata and credit each deposit idempotently
      for (const c of candidates) {
        c.addressId = row.id
        c.userId = row.user_id

        try {
          const credited = await creditDeposit(adminSupabase, c)
          if (credited) depositsFound++
        } catch (err) {
          errors.push(
            `Credit error [${c.network}] tx=${c.txHash.slice(0, 16)}: ${
              err instanceof Error ? err.message : String(err)
            }`,
          )
        }
      }
    },
  )

  return {
    scanned: rows.length,
    depositsFound,
    errors,
  }
}
