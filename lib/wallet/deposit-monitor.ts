/**
 * Deposit monitor — detects incoming token transfers to user sub-wallets.
 *
 * Checks on-chain token balances for all active user deposit addresses
 * and credits new deposits to the user's internal wallet balance.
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

type DetectedDeposit = {
  addressId: string
  userId: string
  network: string
  asset: string
  txHash: string
  amount: number
}

// ---------------------------------------------------------------------------
// EVM Balance Check (BEP20, ERC20, Base)
// ---------------------------------------------------------------------------

const ERC20_BALANCE_OF_SELECTOR = '0x70a08231'
const BASE_RPC_URL = 'https://mainnet.base.org'

// Known stablecoin contracts
const CHAIN_CONFIGS: Record<string, {
  rpcUrl: string
  contracts: Array<{ address: string; asset: string; decimals: number; network: string }>
}> = {
  base: {
    rpcUrl: process.env.BASE_RPC_URL || BASE_RPC_URL,
    contracts: [
      {
        address: (process.env.BASE_USDC_CONTRACT || '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913').toLowerCase(),
        asset: 'USDC',
        decimals: 6,
        network: 'base',
      },
    ],
  },
  bep20: {
    rpcUrl: process.env.QUICKNODE_BSC_URL || '',
    contracts: [
      {
        address: (process.env.BEP20_USDT_CONTRACT || '0x55d398326f99059fF775485246999027B3197955').toLowerCase(),
        asset: 'USDT',
        decimals: 18,
        network: 'bep20',
      },
    ],
  },
  erc20: {
    rpcUrl: process.env.QUICKNODE_ETH_URL || '',
    contracts: [
      {
        address: (process.env.ERC20_USDT_CONTRACT || '0xdAC17F958D2ee523a2206206994597C13D831ec7').toLowerCase(),
        asset: 'USDT',
        decimals: 6,
        network: 'erc20',
      },
    ],
  },
}

async function evmRpc(url: string, method: string, params: unknown[]) {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
    cache: 'no-store',
  })

  if (!response.ok) throw new Error(`EVM RPC failed: ${response.status}`)
  const data = (await response.json()) as { result?: string; error?: { message?: string } }
  if (data.error) throw new Error(data.error.message ?? 'EVM RPC error')
  return data.result ?? '0x0'
}

function hexToNumber(hex: string): bigint {
  if (!hex || hex === '0x' || hex === '0x0') return BigInt(0)
  return BigInt(hex)
}

function parseTokenUnits(raw: bigint, decimals: number): number {
  let divisor = BigInt(1)
  for (let i = 0; i < decimals; i++) {
    divisor *= BigInt(10)
  }
  const whole = raw / divisor
  const fraction = raw % divisor
  return Number(whole) + Number(fraction) / Number(divisor)
}

/** Check ERC-20 token balance for a wallet address */
async function checkEvmTokenBalance(
  rpcUrl: string,
  tokenContract: string,
  walletAddress: string,
  decimals: number,
): Promise<number> {
  if (!rpcUrl) return 0
  const paddedAddress = walletAddress.replace('0x', '').padStart(64, '0')
  const data = `${ERC20_BALANCE_OF_SELECTOR}000000000000000000000000${paddedAddress}`
  const result = await evmRpc(rpcUrl, 'eth_call', [
    { to: tokenContract, data },
    'latest',
  ])
  return parseTokenUnits(hexToNumber(result), decimals)
}

// ---------------------------------------------------------------------------
// Solana Balance Check
// ---------------------------------------------------------------------------

const SOLANA_USDT_MINT = process.env.SOLANA_USDT_MINT || 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB'

type SolanaTokenAccount = {
  account?: {
    data?: {
      parsed?: {
        info?: {
          tokenAmount?: {
            uiAmount?: number
          }
        }
      }
    }
  }
}

async function checkSolanaUsdtBalance(walletAddress: string): Promise<number> {
  const rpcUrl = process.env.SOLANA_RPC_URL
  if (!rpcUrl) return 0

  const response = await fetch(rpcUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'getTokenAccountsByOwner',
      params: [
        walletAddress,
        { mint: SOLANA_USDT_MINT },
        { encoding: 'jsonParsed' },
      ],
    }),
    cache: 'no-store',
  })

  if (!response.ok) throw new Error(`Solana RPC failed: ${response.status}`)

  const data = (await response.json()) as {
    result?: { value?: SolanaTokenAccount[] }
    error?: { message?: string }
  }

  if (data.error) throw new Error(data.error.message ?? 'Solana RPC error')

  const accounts = data.result?.value ?? []
  let total = 0
  for (const account of accounts) {
    total += account.account?.data?.parsed?.info?.tokenAmount?.uiAmount ?? 0
  }
  return total
}

// ---------------------------------------------------------------------------
// Tron Balance Check
// ---------------------------------------------------------------------------

const TRON_USDT_CONTRACT = 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t'
const TRONGRID_BASE_URL = 'https://api.trongrid.io'

async function checkTronUsdtBalance(walletAddress: string): Promise<number> {
  const apiKey = process.env.TRONGRID_API_KEY
  if (!apiKey) return 0

  const response = await fetch(
    `${TRONGRID_BASE_URL}/v1/accounts/${walletAddress}/tokens?token_id=${TRON_USDT_CONTRACT}`,
    {
      headers: { 'TRON-PRO-API-KEY': apiKey },
      cache: 'no-store',
    },
  )

  if (!response.ok) return 0

  const data = (await response.json()) as {
    data?: Array<{ balance?: string; token_decimal?: number }>
  }

  const token = data.data?.[0]
  if (!token?.balance) return 0

  const decimals = token.token_decimal ?? 6
  return parseTokenUnits(BigInt(token.balance), decimals)
}

// ---------------------------------------------------------------------------
// Main Monitor Function
// ---------------------------------------------------------------------------

/**
 * Scan all active user deposit addresses for new incoming deposits.
 * Credits any new deposits to the user's internal balance.
 *
 * This is designed to be called by a cron job every 15-30 seconds.
 */
export async function scanForDeposits(
  adminSupabase: SupabaseClient,
  userId?: string
): Promise<{
  scanned: number
  depositsFound: number
  errors: string[]
}> {
  const errors: string[] = []
  let depositsFound = 0

  // Fetch active user deposit addresses (optionally filtered by user_id)
  let query = adminSupabase
    .from('user_deposit_addresses')
    .select('id, user_id, network, address, derivation_index')
    .eq('is_active', true)
    .not('address', 'like', 'pending_%')

  if (userId) {
    query = query.eq('user_id', userId)
  }

  const { data: addresses, error } = await query

  if (error) {
    return { scanned: 0, depositsFound: 0, errors: [error.message] }
  }

  const addressRows = (addresses ?? []) as UserAddressRow[]
  const detectedDeposits: DetectedDeposit[] = []

  // Check balances for all addresses in parallel
  await Promise.all(
    addressRows.map(async (row) => {
      try {
        if (row.network === 'evm') {
          // Check across all EVM chains (Base, BEP20, ERC20) in parallel
          const evmPromises = Object.entries(CHAIN_CONFIGS).flatMap(([chainKey, config]) => {
            if (!config.rpcUrl) return []
            return config.contracts.map(async (contract) => {
              const balance = await checkEvmTokenBalance(
                config.rpcUrl,
                contract.address,
                row.address,
                contract.decimals,
              ).catch(() => 0)

              // Check if we already credited this balance
              const { data: existing } = await adminSupabase
                .from('detected_deposits')
                .select('amount, status')
                .eq('user_deposit_address_id', row.id)
                .eq('network', contract.network)

              let totalCredited = 0
              let totalSwept = 0
              if (existing) {
                for (const d of existing) {
                  if (d.status === 'credited') {
                    totalCredited += Number(d.amount)
                  } else if (d.status === 'failed') {
                    totalSwept += Number(d.amount)
                  }
                }
              }
              const calculatedBalance = totalCredited - totalSwept

              if (balance > calculatedBalance + 0.001) {
                const depositAmount = balance - calculatedBalance
                detectedDeposits.push({
                  addressId: row.id,
                  userId: row.user_id,
                  network: contract.network,
                  asset: contract.asset,
                  txHash: `auto_${contract.network}_${row.address}_${Date.now()}`,
                  amount: depositAmount,
                })
              } else if (balance < calculatedBalance - 0.001) {
                const sweepAmount = calculatedBalance - balance
                // Record the sweep so we adjust the baseline
                await adminSupabase
                  .from('detected_deposits')
                  .insert({
                    user_deposit_address_id: row.id,
                    user_id: row.user_id,
                    network: contract.network,
                    asset: contract.asset,
                    tx_hash: `sweep_${contract.network}_${row.address}_${Date.now()}`,
                    amount: sweepAmount,
                    status: 'failed',
                    credited_at: new Date().toISOString(),
                  })
              }
            })
          })
          await Promise.all(evmPromises)
        } else if (row.network === 'trc20') {
          const balance = await checkTronUsdtBalance(row.address).catch(() => 0)

          const { data: existing } = await adminSupabase
            .from('detected_deposits')
            .select('amount, status')
            .eq('user_deposit_address_id', row.id)
            .eq('network', 'trc20')

          let totalCredited = 0
          let totalSwept = 0
          if (existing) {
            for (const d of existing) {
              if (d.status === 'credited') {
                totalCredited += Number(d.amount)
              } else if (d.status === 'failed') {
                totalSwept += Number(d.amount)
              }
            }
          }
          const calculatedBalance = totalCredited - totalSwept

          if (balance > calculatedBalance + 0.001) {
            const depositAmount = balance - calculatedBalance
            detectedDeposits.push({
              addressId: row.id,
              userId: row.user_id,
              network: 'trc20',
              asset: 'USDT',
              txHash: `auto_trc20_${row.address}_${Date.now()}`,
              amount: depositAmount,
            })
          } else if (balance < calculatedBalance - 0.001) {
            const sweepAmount = calculatedBalance - balance
            await adminSupabase
              .from('detected_deposits')
              .insert({
                user_deposit_address_id: row.id,
                user_id: row.user_id,
                network: 'trc20',
                asset: 'USDT',
                tx_hash: `sweep_trc20_${row.address}_${Date.now()}`,
                amount: sweepAmount,
                status: 'failed',
                credited_at: new Date().toISOString(),
              })
          }
        } else if (row.network === 'sol') {
          const balance = await checkSolanaUsdtBalance(row.address).catch(() => 0)

          const { data: existing } = await adminSupabase
            .from('detected_deposits')
            .select('amount, status')
            .eq('user_deposit_address_id', row.id)
            .eq('network', 'sol')

          let totalCredited = 0
          let totalSwept = 0
          if (existing) {
            for (const d of existing) {
              if (d.status === 'credited') {
                totalCredited += Number(d.amount)
              } else if (d.status === 'failed') {
                totalSwept += Number(d.amount)
              }
            }
          }
          const calculatedBalance = totalCredited - totalSwept

          if (balance > calculatedBalance + 0.001) {
            const depositAmount = balance - calculatedBalance
            detectedDeposits.push({
              addressId: row.id,
              userId: row.user_id,
              network: 'sol',
              asset: 'USDT',
              txHash: `auto_sol_${row.address}_${Date.now()}`,
              amount: depositAmount,
            })
          } else if (balance < calculatedBalance - 0.001) {
            const sweepAmount = calculatedBalance - balance
            await adminSupabase
              .from('detected_deposits')
              .insert({
                user_deposit_address_id: row.id,
                user_id: row.user_id,
                network: 'sol',
                asset: 'USDT',
                tx_hash: `sweep_sol_${row.address}_${Date.now()}`,
                amount: sweepAmount,
                status: 'failed',
                credited_at: new Date().toISOString(),
              })
          }
        }
      } catch (err) {
        errors.push(
          `Scan failed for ${row.network}:${row.address.slice(0, 8)}...: ${
            err instanceof Error ? err.message : 'Unknown error'
          }`,
        )
      }
    })
  )

  // Credit each detected deposit sequentially to prevent lost updates on user wallet balance
  for (const deposit of detectedDeposits) {
    try {
      // Insert into detected_deposits
      const { error: insertError } = await adminSupabase
        .from('detected_deposits')
        .insert({
          user_deposit_address_id: deposit.addressId,
          user_id: deposit.userId,
          network: deposit.network,
          asset: deposit.asset,
          tx_hash: deposit.txHash,
          amount: deposit.amount,
          status: 'credited',
          credited_at: new Date().toISOString(),
        })

      if (insertError) {
        if (insertError.code === '23505') {
          // Duplicate — already processed
          continue
        }
        errors.push(`Credit failed for ${deposit.userId}: ${insertError.message}`)
        continue
      }

      // Credit the user's wallet balance using service role
      // First ensure wallet_balances row exists
      await adminSupabase
        .from('wallet_balances')
        .upsert(
          { user_id: deposit.userId, asset: 'USDT', available_balance: 0 },
          { onConflict: 'user_id,asset' },
        )

      // Get current balance
      const { data: balanceRow } = await adminSupabase
        .from('wallet_balances')
        .select('id, available_balance')
        .eq('user_id', deposit.userId)
        .eq('asset', 'USDT')
        .single()

      if (balanceRow) {
        const newBalance = Number(balanceRow.available_balance) + deposit.amount

        await adminSupabase
          .from('wallet_balances')
          .update({ available_balance: newBalance })
          .eq('id', balanceRow.id)

        // Insert wallet transaction
        await adminSupabase
          .from('wallet_transactions')
          .insert({
            user_id: deposit.userId,
            asset: 'USDT',
            network: deposit.network,
            transaction_type: 'deposit',
            amount: deposit.amount,
            balance_after: newBalance,
            tx_hash: deposit.txHash,
            metadata: {
              source: 'auto_detection',
              deposited_asset: deposit.asset,
              credited_asset: 'USDT',
            },
          })

        depositsFound++
      }
    } catch (err) {
      errors.push(
        `Failed to credit deposit on ${deposit.network} for user ${deposit.userId}: ${
          err instanceof Error ? err.message : 'Unknown error'
        }`
      )
    }
  }

  return {
    scanned: addressRows.length,
    depositsFound,
    errors,
  }
}
