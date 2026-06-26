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

type UserAddressRow = {
  id: string
  user_id: string
  network: 'evm' | 'trc20' | 'sol'
  address: string
  derivation_index: number
}

type DepositCandidate = {
  addressId: string
  userId: string
  network: string
  asset: string
  txHash: string   // Real on-chain tx hash — idempotent key
  amount: number
}

type ScanResult = {
  scanned: number
  depositsFound: number
  errors: string[]
}

// ---------------------------------------------------------------------------
// Shared helpers
// ---------------------------------------------------------------------------

/** Divide a bigint raw amount by 10^decimals and return a float */
function parseTokenUnits(raw: bigint, decimals: number): number {
  if (raw === BigInt(0)) return 0
  let divisor = BigInt(1)
  for (let i = 0; i < decimals; i++) divisor *= BigInt(10)
  const whole = raw / divisor
  const fraction = raw % divisor
  return Number(whole) + Number(fraction) / Number(divisor)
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
  if (!apiKey) return []

  const url =
    `${TRONGRID_BASE_URL}/v1/accounts/${walletAddress}/transactions/trc20` +
    `?contract_address=${TRON_USDT_CONTRACT}&only_to=true&limit=50&order_by=block_timestamp,desc`

  let data: { data?: TronTrc20Tx[]; success?: boolean }
  try {
    const res = await fetch(url, {
      headers: { 'TRON-PRO-API-KEY': apiKey },
      cache: 'no-store',
    })
    if (!res.ok) return []
    data = (await res.json()) as typeof data
  } catch {
    return []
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
      amount,
    })
  }

  return candidates
}

// ---------------------------------------------------------------------------
// EVM — eth_getLogs (BEP20 / ERC20 / Base)
// ---------------------------------------------------------------------------

const ERC20_TRANSFER_TOPIC =
  '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef'

// Chain config — all values come from env vars already set in Vercel
const EVM_CHAIN_CONFIGS: Array<{
  key: string
  network: string
  asset: string
  rpcUrlEnv: string
  contractEnv: string
  defaultContract: string
  decimalsEnv: string
  defaultDecimals: number
}> = [
  {
    key: 'bep20',
    network: 'bep20',
    asset: 'USDT',
    rpcUrlEnv: 'QUICKNODE_BSC_URL',
    contractEnv: 'BEP20_USDT_CONTRACT',
    defaultContract: '0x55d398326f99059ff775485246999027b3197955',
    decimalsEnv: 'BEP20_USDT_DECIMALS',
    defaultDecimals: 18,
  },
  {
    key: 'erc20',
    network: 'erc20',
    asset: 'USDT',
    rpcUrlEnv: 'QUICKNODE_ETH_URL',
    contractEnv: 'ERC20_USDT_CONTRACT',
    defaultContract: '0xdAC17F958D2ee523a2206206994597C13D831ec7',
    decimalsEnv: 'ERC20_USDT_DECIMALS',
    defaultDecimals: 6,
  },
  {
    key: 'base',
    network: 'base',
    asset: 'USDC',
    rpcUrlEnv: 'BASE_RPC_URL',
    contractEnv: 'BASE_USDC_CONTRACT',
    defaultContract: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913',
    decimalsEnv: 'BASE_USDC_DECIMALS',
    defaultDecimals: 6,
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

async function evmRpc<T>(url: string, method: string, params: unknown[]): Promise<T> {
  const res = await fetch(url, {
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
): Promise<DepositCandidate[]> {
  if (!rpcUrl) return []

  // Get latest block number
  let latestHex: string
  try {
    latestHex = await evmRpc<string>(rpcUrl, 'eth_blockNumber', [])
  } catch {
    return []
  }
  const latest = Number(BigInt(latestHex))

  // Scan last scanDepth blocks
  const SCAN_DEPTH = scanDepth
  const CHUNK_SIZE = 1000  // 1k blocks per RPC call to avoid BSC/Eth range limits
  const scanFrom = Math.max(0, latest - SCAN_DEPTH)

  // Pad wallet address to 32-byte topic
  const paddedAddr = `0x000000000000000000000000${walletAddress.replace('0x', '').toLowerCase()}`

  const candidates: DepositCandidate[] = []

  // Scan in chunks from oldest to newest
  for (let from = scanFrom; from <= latest; from += CHUNK_SIZE) {
    const to = Math.min(from + CHUNK_SIZE - 1, latest)
    const fromHex = `0x${from.toString(16)}`
    const toHex = `0x${to.toString(16)}`

    let logs: EthLog[]
    try {
      logs = await evmRpc<EthLog[]>(rpcUrl, 'eth_getLogs', [
        {
          fromBlock: fromHex,
          toBlock: toHex,
          address: tokenContract,
          topics: [
            ERC20_TRANSFER_TOPIC,
            null,           // any sender
            paddedAddr,     // receiver = our deposit address
          ],
        },
      ])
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
        amount,
      })
    }
  }

  return candidates
}

// ---------------------------------------------------------------------------
// Solana — getSignaturesForAddress + getParsedTransaction
// ---------------------------------------------------------------------------

const SOLANA_USDT_MINT =
  process.env.SOLANA_USDT_MINT || 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB'

type SolSignatureInfo = {
  signature?: string
  err?: unknown
}

type SolParsedTransfer = {
  info?: {
    destination?: string
    mint?: string
    tokenAmount?: { uiAmount?: number }
  }
}

type SolParsedInstruction = {
  parsed?: SolParsedTransfer | { type?: string }
  program?: string
}

type SolParsedTx = {
  transaction?: {
    message?: {
      instructions?: SolParsedInstruction[]
    }
  }
  meta?: {
    err?: unknown
  }
}

type SolRpcResponse<T> = {
  result?: T
  error?: { message?: string }
}

async function solanaRpc<T>(rpcUrl: string, method: string, params: unknown[]): Promise<T> {
  const res = await fetch(rpcUrl, {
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

/**
 * Fetch recent USDT SPL token transfers to walletAddress on Solana.
 * Checks last 25 signatures.
 */
async function fetchSolanaDeposits(walletAddress: string): Promise<DepositCandidate[]> {
  const rpcUrl = process.env.SOLANA_RPC_URL
  if (!rpcUrl) return []

  let signatures: SolSignatureInfo[]
  try {
    signatures = await solanaRpc<SolSignatureInfo[]>(rpcUrl, 'getSignaturesForAddress', [
      walletAddress,
      { limit: 25 },
    ])
  } catch {
    return []
  }

  const candidates: DepositCandidate[] = []

  // Process signatures in parallel (max 8 at a time to avoid rate limits)
  const BATCH = 8
  for (let i = 0; i < signatures.length; i += BATCH) {
    const batch = signatures.slice(i, i + BATCH)
    await Promise.all(
      batch.map(async (sig) => {
        if (!sig.signature || sig.err) return

        let parsed: SolParsedTx
        try {
          parsed = await solanaRpc<SolParsedTx>(rpcUrl, 'getParsedTransaction', [
            sig.signature,
            { encoding: 'jsonParsed', commitment: 'confirmed', maxSupportedTransactionVersion: 0 },
          ])
        } catch {
          return
        }

        if (parsed.meta?.err) return

        const instructions = parsed.transaction?.message?.instructions ?? []
        for (const ix of instructions) {
          if (ix.program !== 'spl-token') continue
          const p = ix.parsed as SolParsedTransfer | undefined
          if (!p?.info) continue
          if (p.info.destination?.toLowerCase() !== walletAddress.toLowerCase()) continue
          if (p.info.mint !== SOLANA_USDT_MINT) continue
          const amount = p.info.tokenAmount?.uiAmount ?? 0
          if (amount < 0.001) continue

          candidates.push({
            addressId: '',
            userId: '',
            network: 'sol',
            asset: 'USDT',
            txHash: sig.signature,
            amount,
          })
          break // one credit per tx
        }
      }),
    )
  }

  return candidates
}

// ---------------------------------------------------------------------------
// Credit helper — idempotent via UNIQUE(tx_hash, network) constraint
// ---------------------------------------------------------------------------

async function creditDeposit(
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
  })

  if (error) {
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

  const { data: addresses, error: fetchError } = await query

  if (fetchError) {
    return { scanned: 0, depositsFound: 0, errors: [fetchError.message] }
  }

  const rows = (addresses ?? []) as UserAddressRow[]

  // ── Scan each address across all relevant chains ──────────────────────────

  await Promise.all(
    rows.map(async (row) => {
      const candidates: DepositCandidate[] = []

      try {
        if (row.network === 'trc20') {
          // TronGrid real transaction history
          const txs = await fetchTrc20Deposits(row.address)
          candidates.push(...txs)
        } else if (row.network === 'evm') {
          // EVM address is shared across BEP20, ERC20, and Base — scan all three
          const evmResults = await Promise.all(
            EVM_CHAIN_CONFIGS.map(async (cfg) => {
              const rpcUrl = process.env[cfg.rpcUrlEnv] ?? ''
              const contract = (
                process.env[cfg.contractEnv] ?? cfg.defaultContract
              ).toLowerCase()
              const decimals = parseInt(
                process.env[cfg.decimalsEnv] ?? String(cfg.defaultDecimals),
                10,
              )
              return fetchEvmDeposits(
                rpcUrl,
                contract,
                row.address,
                decimals,
                cfg.network,
                cfg.asset,
                scanDepth,
              ).catch((err) => {
                errors.push(
                  `EVM scan error [${cfg.network}] ${row.address.slice(0, 8)}: ${
                    err instanceof Error ? err.message : String(err)
                  }`,
                )
                return [] as DepositCandidate[]
              })
            }),
          )
          for (const batch of evmResults) candidates.push(...batch)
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
    }),
  )

  // Recalculate available balance for all scanned users based on transaction history
  // to instantly heal any race conditions / drifts from historical scans.
  try {
    const uniqueUserIds = Array.from(new Set(rows.map((r) => r.user_id)))
    await Promise.all(
      uniqueUserIds.map(async (uId) => {
        // Query sum of all transactions
        const { data: sumData, error: sumError } = await adminSupabase
          .from('wallet_transactions')
          .select('amount')
          .eq('user_id', uId)
          .eq('asset', 'USDT')

        if (sumError) {
          console.error(`[deposit-monitor:sync] failed to fetch transactions for user ${uId}:`, sumError.message)
          return
        }

        const calculatedBalance = (sumData ?? []).reduce((acc, tx) => acc + Number(tx.amount), 0)

        // Ensure wallet_balances row exists
        await adminSupabase
          .from('wallet_balances')
          .upsert(
            { user_id: uId, asset: 'USDT', available_balance: calculatedBalance },
            { onConflict: 'user_id,asset' }
          )

        // Update balance
        const { error: updateError } = await adminSupabase
          .from('wallet_balances')
          .update({ available_balance: calculatedBalance })
          .eq('user_id', uId)
          .eq('asset', 'USDT')

        if (updateError) {
          console.error(`[deposit-monitor:sync] failed to update balance for user ${uId}:`, updateError.message)
        }
      })
    )
  } catch (syncErr) {
    console.error('[deposit-monitor:sync] unexpected error during balance synchronization:', syncErr)
  }

  return {
    scanned: rows.length,
    depositsFound,
    errors,
  }
}
