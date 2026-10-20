import type { WalletDepositNetwork } from '@/lib/db/wallet'
import { hashForLog } from '@/lib/security/api'

type VerificationInput = {
  network: WalletDepositNetwork
  txHash: string
  receiverWallet: string
}

export type DepositVerificationResult = {
  network: WalletDepositNetwork
  asset: 'USDT' | 'USDC'
  txHash: string
  amount: number
  receiverWallet: string
  confirmations: number
  raw: Record<string, unknown>
}

const TRANSFER_TOPIC =
  '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef'
const TRONGRID_BASE_URL = 'https://api.trongrid.io'
const TRON_USDT_CONTRACT = 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t'
const TRON_TX_HASH_PATTERN = /^[A-Fa-f0-9]{64}$/
const SOLANA_USDT_MINT = 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB'
const SOLANA_SIGNATURE_PATTERN = /^[1-9A-HJ-NP-Za-km-z]{64,128}$/
const BASE_USDC_CONTRACT = '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913'
const BASE_RPC_URL = 'https://mainnet.base.org'
const BSC_RPC_URL = 'https://bsc-dataseed.binance.org'
const ETH_RPC_URL = 'https://ethereum-rpc.publicnode.com'
const SOLANA_RPC_URL = 'https://solana-rpc.publicnode.com'
const SOLANA_FALLBACK_RPC_URLS = [
  SOLANA_RPC_URL,
  'https://api.mainnet-beta.solana.com',
]
const RPC_TIMEOUT_MS = 8_000
const ZERO_BIGINT = BigInt(0)
const ONE_BIGINT = BigInt(1)
const TEN_BIGINT = BigInt(10)
const FIFTY_EIGHT_BIGINT = BigInt(58)

function env(name: string) {
  const value = process.env[name]
  if (!value) throw new Error(`${name} is not configured.`)
  return value
}

function uniqueValues(values: Array<string | undefined>) {
  return Array.from(new Set(values.filter((value): value is string => Boolean(value))))
}

async function fetchWithTimeout(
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

function toBigInt(value: string | number | bigint | null | undefined) {
  if (typeof value === 'bigint') return value
  if (typeof value === 'number') return BigInt(value)
  if (!value) return ZERO_BIGINT
  return BigInt(value)
}

function hexToBigInt(hex: string | null | undefined) {
  if (!hex || hex === '0x') return ZERO_BIGINT
  return BigInt(hex)
}

function bigintPow10(decimals: number) {
  let value = ONE_BIGINT
  for (let i = 0; i < decimals; i += 1) {
    value *= TEN_BIGINT
  }
  return value
}

function parseUnits(value: bigint, decimals: number) {
  const divisor = bigintPow10(decimals)
  const whole = value / divisor
  const fraction = value % divisor
  return Number(whole) + Number(fraction) / Number(divisor)
}

function addressFromTopic(topic: string) {
  return `0x${topic.slice(-40)}`.toLowerCase()
}

function stripHexPrefix(value: string) {
  return value.startsWith('0x') ? value.slice(2) : value
}

function normalizeTopic(value: string | undefined) {
  if (!value) return ''
  const topic = value.toLowerCase()
  return topic.startsWith('0x') ? topic : `0x${topic}`
}

function tronBase58ToHex(address: string) {
  if (address.startsWith('41') && address.length === 42) return address.toLowerCase()
  const alphabet = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'
  let value = ZERO_BIGINT
  for (const char of address) {
    const index = alphabet.indexOf(char)
    if (index < 0) throw new Error('Invalid TRON wallet address.')
    value = value * FIFTY_EIGHT_BIGINT + BigInt(index)
  }
  let hex = value.toString(16)
  if (hex.length % 2) hex = `0${hex}`
  const bytes = hex.match(/.{1,2}/g) ?? []
  let leadingZeroes = 0
  for (const char of address) {
    if (char !== '1') break
    leadingZeroes += 1
  }
  const payload = `${'00'.repeat(leadingZeroes)}${bytes.join('')}`
  return payload.slice(0, 42).toLowerCase()
}

function normalizeTronHexAddress(address: string) {
  const cleanAddress = stripHexPrefix(address.trim()).toLowerCase()
  if (cleanAddress.startsWith('t')) return tronBase58ToHex(address.trim())
  if (/^[a-f0-9]{40}$/.test(cleanAddress)) return `41${cleanAddress}`
  if (/^41[a-f0-9]{40}$/.test(cleanAddress)) return cleanAddress
  throw new Error('Invalid TRON wallet address.')
}

function normalizeTronLogAddress(address: string | undefined) {
  if (!address) return ''
  const trimmedAddress = address.trim()
  const cleanAddress = stripHexPrefix(trimmedAddress).toLowerCase()
  if (cleanAddress.startsWith('t')) return tronBase58ToHex(trimmedAddress)
  if (/^[a-f0-9]{40}$/.test(cleanAddress)) return `41${cleanAddress}`
  if (/^41[a-f0-9]{40}$/.test(cleanAddress)) return cleanAddress
  return cleanAddress
}

function tronAddressFromTopic(topic: string | undefined) {
  if (!topic) return ''
  return `41${stripHexPrefix(topic).slice(-40)}`.toLowerCase()
}

function tronAmountFromData(data: string | undefined) {
  if (!data) return ZERO_BIGINT
  return toBigInt(`0x${stripHexPrefix(data)}`)
}

async function evmRpc(url: string, method: string, params: unknown[]) {
  const response = await fetchWithTimeout(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
    cache: 'no-store',
  })

  if (!response.ok) {
    throw new Error(`Blockchain API failed with ${response.status}.`)
  }

  const data = (await response.json()) as {
    result?: unknown
    error?: { message?: string }
  }
  if (data.error) throw new Error(data.error.message ?? 'Blockchain API error.')
  return data.result
}

async function solanaRpc(url: string, method: string, params: unknown[]) {
  const response = await fetchWithTimeout(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
    cache: 'no-store',
  })

  if (!response.ok) {
    throw new Error(`Solana RPC failed with ${response.status}.`)
  }

  const data = (await response.json()) as {
    result?: unknown
    error?: { message?: string }
  }
  if (data.error) throw new Error(data.error.message ?? 'Solana RPC error.')
  return data.result
}

function getSolanaRpcUrls() {
  return uniqueValues([
    process.env.SOLANA_RPC_URL,
    process.env.NEXT_PUBLIC_SOLANA_RPC_URL,
    ...SOLANA_FALLBACK_RPC_URLS,
  ])
}

async function solanaRpcFromAny<T>(
  rpcUrls: string[],
  method: string,
  params: unknown[],
): Promise<{ result: T; rpcUrl: string }> {
  const errors: string[] = []

  for (const rpcUrl of rpcUrls) {
    try {
      return {
        result: (await solanaRpc(rpcUrl, method, params)) as T,
        rpcUrl,
      }
    } catch (error) {
      errors.push(error instanceof Error ? error.message : String(error))
    }
  }

  throw new Error(errors.join(' | ') || 'Solana RPC unavailable.')
}

async function verifyEvmTransfer(input: VerificationInput) {
  const config =
    input.network === 'bep20'
      ? {
          asset: 'USDT' as const,
          rpcUrl: process.env.QUICKNODE_BSC_URL || BSC_RPC_URL,
          contract: process.env.BEP20_USDT_CONTRACT || '0x55d398326f99059ff775485246999027b3197955',
          decimals: Number.parseInt(process.env.BEP20_USDT_DECIMALS ?? '18', 10),
        }
      : input.network === 'base'
        ? {
            asset: 'USDC' as const,
            rpcUrl: process.env.BASE_RPC_URL || BASE_RPC_URL,
            contract: process.env.BASE_USDC_CONTRACT || BASE_USDC_CONTRACT,
            decimals: Number.parseInt(process.env.BASE_USDC_DECIMALS ?? '6', 10),
          }
        : {
            asset: 'USDT' as const,
            rpcUrl: process.env.QUICKNODE_ETH_URL || ETH_RPC_URL,
            contract: process.env.ERC20_USDT_CONTRACT || '0xdAC17F958D2ee523a2206206994597C13D831ec7',
            decimals: Number.parseInt(process.env.ERC20_USDT_DECIMALS ?? '6', 10),
          }
  const contract = config.contract.toLowerCase()
  const expectedReceiver = input.receiverWallet.toLowerCase()
  const evmTxHash = input.txHash.startsWith('0x')
    ? input.txHash.toLowerCase()
    : `0x${input.txHash}`.toLowerCase()

  const receipt = (await evmRpc(config.rpcUrl, 'eth_getTransactionReceipt', [
    evmTxHash,
  ])) as {
    status?: string
    blockNumber?: string
    logs?: Array<{
      address?: string
      topics?: string[]
      data?: string
    }>
  } | null

  if (!receipt) throw new Error('Transaction was not found on-chain.')
  if (receipt.status !== '0x1') throw new Error('Transaction is not successful.')

  const transferLog = (receipt.logs ?? []).find((log) => {
    const topics = log.topics ?? []
    return (
      log.address?.toLowerCase() === contract &&
      topics[0]?.toLowerCase() === TRANSFER_TOPIC &&
      addressFromTopic(topics[2] ?? '') === expectedReceiver
    )
  })

  if (!transferLog?.data) {
    throw new Error('No matching transfer to wallet was found.')
  }

  const latestBlockHex = (await evmRpc(config.rpcUrl, 'eth_blockNumber', [])) as string
  const latestBlock = hexToBigInt(latestBlockHex)
  const txBlock = hexToBigInt(receipt.blockNumber)
  const confirmations =
    latestBlock >= txBlock && txBlock > ZERO_BIGINT
      ? Number(latestBlock - txBlock + ONE_BIGINT)
      : 0

  return {
    network: input.network,
    asset: config.asset,
    txHash: input.txHash,
    amount: parseUnits(hexToBigInt(transferLog.data), config.decimals),
    receiverWallet: input.receiverWallet,
    confirmations,
    raw: {
      receipt,
      asset: config.asset,
      tokenContract: config.contract,
    },
  } satisfies DepositVerificationResult
}

type TronGridLog = {
  address?: string
  topics?: string[]
  data?: string
}

type TronGridTransactionInfo = {
  id?: string
  receipt?: {
    result?: string
  }
  blockNumber?: number
  blockTimeStamp?: number
  confirmations?: number
  log?: TronGridLog[]
}

async function tronGridRequest(path: string, body: Record<string, unknown>) {
  const response = await fetch(`${TRONGRID_BASE_URL}${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'TRON-PRO-API-KEY': env('TRONGRID_API_KEY'),
    },
    body: JSON.stringify(body),
    cache: 'no-store',
  })

  if (!response.ok) {
    console.error('[wallet:trc20] TronGrid request failed', {
      path,
      status: response.status,
    })
    throw new Error(`TronGrid API failed with ${response.status}.`)
  }

  return (await response.json()) as Record<string, unknown>
}

function decodeTronGridTransferAmount(logs: unknown, receiverWallet: string) {
  const contract = normalizeTronHexAddress(TRON_USDT_CONTRACT)
  const expectedReceiver = normalizeTronHexAddress(receiverWallet)
  const entries = Array.isArray(logs) ? logs : []
  let sawUsdtTransfer = false

  for (const entry of entries) {
    const log = entry as TronGridLog
    const topics = log.topics ?? []
    if (normalizeTopic(topics[0]) !== TRANSFER_TOPIC) continue
    if (normalizeTronLogAddress(log.address) !== contract) continue

    sawUsdtTransfer = true
    const toHex = tronAddressFromTopic(topics[2])
    if (toHex !== expectedReceiver) continue
    return parseUnits(tronAmountFromData(log.data), 6)
  }

  if (sawUsdtTransfer) throw new Error('Wrong deposit address')
  throw new Error('Wrong token')
}

async function verifyTronTransfer(input: VerificationInput) {
  if (!TRON_TX_HASH_PATTERN.test(input.txHash)) {
    throw new Error('Invalid TX hash')
  }

  const expectedReceiver = env('TRON_DEPOSIT_ADDRESS')
  const expectedReceiverHex = normalizeTronHexAddress(expectedReceiver)
  const configuredReceiverHex = normalizeTronHexAddress(input.receiverWallet)

  if (expectedReceiverHex !== configuredReceiverHex) {
    console.warn('[wallet:trc20] platform wallet differs from TRON_DEPOSIT_ADDRESS', {
      tx: hashForLog(input.txHash),
      platformWallet: hashForLog(input.receiverWallet),
      tronDepositAddress: hashForLog(expectedReceiver),
    })
  }

  console.info('[wallet:trc20] verifying deposit with TronGrid', {
    tx: hashForLog(input.txHash),
    expectedReceiver: hashForLog(expectedReceiver),
    contract: TRON_USDT_CONTRACT,
  })

  try {
    const info = (await tronGridRequest('/wallet/gettransactioninfobyid', {
      value: input.txHash,
    })) as TronGridTransactionInfo

    if (!Object.keys(info).length || 'Error' in info) {
      throw new Error('Transaction not found')
    }

    if (info.receipt?.result !== 'SUCCESS') {
      throw new Error('Transaction not confirmed')
    }

    const amount = decodeTronGridTransferAmount(info.log, expectedReceiver)
    if (!amount || amount <= 0) {
      throw new Error('Wrong token')
    }

    console.info('[wallet:trc20] deposit verified', {
      tx: hashForLog(input.txHash),
      amount,
      blockNumber: info.blockNumber,
      blockTimeStamp: info.blockTimeStamp,
    })

    return {
      network: input.network,
      asset: 'USDT',
      txHash: input.txHash,
      amount,
      receiverWallet: expectedReceiver,
      confirmations: Number(info.confirmations ?? 1),
      raw: info,
    } satisfies DepositVerificationResult
  } catch (error) {
    console.error('[wallet:trc20] verification failed', {
      tx: hashForLog(input.txHash),
      error: error instanceof Error ? error.message : 'Unknown verification error',
    })
    throw error
  }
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

type SolanaTokenAccountInfo = {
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

type SolanaTransaction = {
  slot?: number
  transaction?: {
    message?: {
      accountKeys?: SolanaAccountKey[]
    }
  }
  meta?: {
    err?: unknown
    preTokenBalances?: SolanaTokenBalance[]
    postTokenBalances?: SolanaTokenBalance[]
  } | null
}

function solanaTokenAmount(balance: SolanaTokenBalance | undefined) {
  if (!balance?.uiTokenAmount?.amount) return ZERO_BIGINT
  return BigInt(balance.uiTokenAmount.amount)
}

function solanaAccountPubkey(accountKey: SolanaAccountKey | undefined) {
  if (!accountKey) return ''
  if (typeof accountKey === 'string') return accountKey
  return accountKey.pubkey ?? ''
}

async function readSolanaTokenAccount(
  rpcUrl: string,
  tokenAccount: string,
): Promise<{ mint: string; owner: string }> {
  const account = (await solanaRpc(rpcUrl, 'getAccountInfo', [
    tokenAccount,
    {
      encoding: 'jsonParsed',
      commitment: 'confirmed',
    },
  ])) as SolanaTokenAccountInfo | null

  return {
    mint: account?.value?.data?.parsed?.info?.mint ?? '',
    owner: account?.value?.data?.parsed?.info?.owner ?? '',
  }
}

async function getSolanaAssociatedTokenAccount(ownerAddress: string, mintAddress: string) {
  const [{ PublicKey }, { getAssociatedTokenAddress }] = await Promise.all([
    import('@solana/web3.js'),
    import('@solana/spl-token'),
  ])

  return (
    await getAssociatedTokenAddress(new PublicKey(mintAddress), new PublicKey(ownerAddress))
  ).toBase58()
}

async function verifySolanaTransfer(input: VerificationInput) {
  if (!SOLANA_SIGNATURE_PATTERN.test(input.txHash)) {
    throw new Error('Invalid TX hash')
  }

  const rpcUrls = getSolanaRpcUrls()
  const configuredReceiver = input.receiverWallet.trim()
  const envReceiver = process.env.SOLANA_DEPOSIT_ADDRESS?.trim() ?? ''
  const expectedReceiver = configuredReceiver || envReceiver
  const usdtMint = (process.env.SOLANA_USDT_MINT ?? SOLANA_USDT_MINT).trim()
  const defaultDecimals = Number.parseInt(process.env.SOLANA_USDT_DECIMALS ?? '6', 10)

  if (!expectedReceiver) {
    throw new Error('SOL deposit address is missing.')
  }

  if (envReceiver && configuredReceiver && configuredReceiver !== envReceiver) {
    console.warn('[wallet:sol] platform wallet differs from SOLANA_DEPOSIT_ADDRESS', {
      tx: hashForLog(input.txHash),
      platformWallet: hashForLog(configuredReceiver),
      solanaDepositAddress: hashForLog(envReceiver),
    })
  }

  console.info('[wallet:sol] verifying deposit with Solana RPC', {
    tx: hashForLog(input.txHash),
    expectedReceiver: hashForLog(expectedReceiver),
    mint: usdtMint,
  })

  try {
    const { result: transaction, rpcUrl } = await solanaRpcFromAny<SolanaTransaction | null>(rpcUrls, 'getTransaction', [
      input.txHash,
      {
        encoding: 'jsonParsed',
        commitment: 'confirmed',
        maxSupportedTransactionVersion: 0,
      },
    ])

    if (!transaction) {
      throw new Error('Transaction not found')
    }

    if (!transaction.meta || transaction.meta.err) {
      throw new Error('Transaction not confirmed')
    }

    const preBalances = new Map<number, SolanaTokenBalance>()
    for (const balance of transaction.meta.preTokenBalances ?? []) {
      preBalances.set(balance.accountIndex, balance)
    }

    const accountKeys = transaction.transaction?.message?.accountKeys ?? []
    const detectedMints = Array.from(
      new Set(
        [
          ...(transaction.meta.preTokenBalances ?? []),
          ...(transaction.meta.postTokenBalances ?? []),
        ]
          .map((balance) => balance.mint)
          .filter((mint): mint is string => Boolean(mint)),
      ),
    )
    const positiveUsdtCandidates: Array<{
      tokenAccount: string
      owner: string
      mint: string
      amount: number
    }> = []

    console.info('[wallet:sol] transaction token mints detected', {
      tx: hashForLog(input.txHash),
      expectedMint: usdtMint,
      detectedMints,
      expectedReceiver: hashForLog(expectedReceiver),
    })

    let sawUsdt = false
    let sawExpectedReceiverTokenBalance = false
    let amountRaw = ZERO_BIGINT
    let decimals = defaultDecimals
    let expectedReceiverTokenAccount = ''

    try {
      expectedReceiverTokenAccount = await getSolanaAssociatedTokenAccount(expectedReceiver, usdtMint)
    } catch (error) {
      console.warn('[wallet:sol] associated token account derivation failed', {
        tx: hashForLog(input.txHash),
        expectedReceiver: hashForLog(expectedReceiver),
        mint: hashForLog(usdtMint),
        error: error instanceof Error ? error.message : 'Unknown derivation error',
      })
    }

    for (const postBalance of transaction.meta.postTokenBalances ?? []) {
      if (postBalance.mint !== usdtMint) continue

      sawUsdt = true
      const preBalance = preBalances.get(postBalance.accountIndex)
      const postAmount = solanaTokenAmount(postBalance)
      const preAmount = preBalance?.mint === usdtMint ? solanaTokenAmount(preBalance) : ZERO_BIGINT
      const delta = postAmount - preAmount

      const balanceDecimals = postBalance.uiTokenAmount?.decimals ?? defaultDecimals
      const tokenAccount = solanaAccountPubkey(accountKeys[postBalance.accountIndex])
      let tokenOwner = postBalance.owner ?? ''
      let tokenMint = postBalance.mint ?? ''
      let tokenAccountMatchesExpected =
        tokenAccount === expectedReceiver ||
        (Boolean(expectedReceiverTokenAccount) && tokenAccount === expectedReceiverTokenAccount)
      let isExpectedReceiver =
        tokenOwner === expectedReceiver ||
        (tokenMint === usdtMint && tokenAccountMatchesExpected)

      if ((!isExpectedReceiver || tokenMint !== usdtMint) && tokenAccount) {
        const { result: tokenAccountInfo } = await solanaRpcFromAny<{ mint: string; owner: string }>(
          uniqueValues([rpcUrl, ...rpcUrls]),
          'getAccountInfo',
          [
            tokenAccount,
            {
              encoding: 'jsonParsed',
              commitment: 'confirmed',
            },
          ],
        ).then(async ({ result, rpcUrl: tokenAccountRpcUrl }) => {
          const account = result as unknown as SolanaTokenAccountInfo | null
          return {
            result: {
              mint: account?.value?.data?.parsed?.info?.mint ?? '',
              owner: account?.value?.data?.parsed?.info?.owner ?? '',
            },
            rpcUrl: tokenAccountRpcUrl,
          }
        })
        tokenOwner = tokenAccountInfo.owner || tokenOwner
        tokenMint = tokenAccountInfo.mint || tokenMint
        tokenAccountMatchesExpected =
          tokenAccount === expectedReceiver ||
          (Boolean(expectedReceiverTokenAccount) && tokenAccount === expectedReceiverTokenAccount)
        isExpectedReceiver =
          tokenMint === usdtMint &&
          (tokenOwner === expectedReceiver || tokenAccountMatchesExpected)
      }

      if (isExpectedReceiver) {
        sawExpectedReceiverTokenBalance = true
      }

      if (delta <= ZERO_BIGINT) continue

      positiveUsdtCandidates.push({
        tokenAccount,
        owner: tokenOwner,
        mint: tokenMint,
        amount: parseUnits(delta, balanceDecimals),
      })

      if (!isExpectedReceiver) continue

      amountRaw += delta
      decimals = balanceDecimals
    }

    if (amountRaw <= ZERO_BIGINT) {
      console.warn('[wallet:sol] no matching USDT deposit found', {
        tx: hashForLog(input.txHash),
        expectedMint: usdtMint,
        detectedMints,
        expectedReceiver: hashForLog(expectedReceiver),
        positiveUsdtCandidates: positiveUsdtCandidates.map((candidate) => ({
          ...candidate,
          tokenAccount: hashForLog(candidate.tokenAccount),
          owner: hashForLog(candidate.owner),
        })),
        sawExpectedReceiverTokenBalance,
      })
      if (sawUsdt && sawExpectedReceiverTokenBalance) {
        throw new Error('No incoming USDT amount detected. Connect your personal Solana wallet and send to the AMOTCX deposit address.')
      }
      if (sawUsdt) throw new Error('Wrong deposit address')
      throw new Error('Wrong token')
    }

    const { result: latestSlot } = await solanaRpcFromAny<number | null>(
      uniqueValues([rpcUrl, ...rpcUrls]),
      'getSlot',
      [{ commitment: 'confirmed' }],
    )
    const confirmations =
      typeof latestSlot === 'number' && typeof transaction.slot === 'number'
        ? Math.max(1, latestSlot - transaction.slot + 1)
        : 1
    const amount = parseUnits(amountRaw, decimals)

    console.info('[wallet:sol] deposit verified', {
      tx: hashForLog(input.txHash),
      amount,
      slot: transaction.slot,
      confirmations,
    })

    return {
      network: input.network,
      asset: 'USDT',
      txHash: input.txHash,
      amount,
      receiverWallet: expectedReceiver,
      confirmations,
      raw: transaction as unknown as Record<string, unknown>,
    } satisfies DepositVerificationResult
  } catch (error) {
    console.error('[wallet:sol] verification failed', {
      tx: hashForLog(input.txHash),
      error: error instanceof Error ? error.message : 'Unknown verification error',
    })
    throw error
  }
}

export async function verifyWalletDeposit(input: VerificationInput) {
  if (input.network === 'trc20') return verifyTronTransfer(input)
  if (input.network === 'sol') return verifySolanaTransfer(input)
  return verifyEvmTransfer(input)
}
