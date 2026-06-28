import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { applyWalletDepositEnvOverrides, parseWalletDepositConfig } from '@/lib/wallet/deposit-config'
import { jsonError } from '@/lib/security/api'

function readNumber(value: string | undefined, fallback: number) {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : fallback
}

type UserDepositAddressRow = {
  network: string
  address: string
}

export async function GET() {
  const supabase = await createClient()
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError || !user) {
    return jsonError('Unauthorized', 401)
  }

  const [settingsResult, userAddressesResult] = await Promise.all([
    supabase
      .from('platform_settings')
      .select('value')
      .eq('key', 'wallets')
      .maybeSingle(),
    supabase
      .from('user_deposit_addresses')
      .select('network, address')
      .eq('user_id', user.id)
      .eq('is_active', true),
  ])

  if (settingsResult.error) {
    return jsonError('Could not load deposit wallet settings.', 500)
  }

  const config = applyWalletDepositEnvOverrides(parseWalletDepositConfig(settingsResult.data?.value))

  // Build a map of user's HD-derived addresses
  const userAddrs = (userAddressesResult.data ?? []) as UserDepositAddressRow[]
  const evmAddr = userAddrs.find((a) => a.network === 'evm')?.address
  const tronAddr = userAddrs.find((a) => a.network === 'trc20')?.address
  const solAddr = userAddrs.find((a) => a.network === 'sol')?.address

  return NextResponse.json({
    bep20: {
      network: 'bep20',
      label: 'BNB Chain USDT',
      assetSymbol: 'USDT',
      chainId: 56,
      tokenAddress: process.env.BEP20_USDT_CONTRACT ?? '0x55d398326f99059fF775485246999027B3197955',
      treasuryAddress: config.bep20.address,
      userDepositAddress: evmAddr ?? null,
      decimals: readNumber(process.env.BEP20_USDT_DECIMALS, 18),
      explorerTxUrl: 'https://bscscan.com/tx/',
    },
    erc20: {
      network: 'erc20',
      label: 'Ethereum USDT',
      assetSymbol: 'USDT',
      chainId: 1,
      tokenAddress: process.env.ERC20_USDT_CONTRACT ?? '0xdAC17F958D2ee523a2206206994597C13D831ec7',
      treasuryAddress: config.erc20.address,
      userDepositAddress: evmAddr ?? null,
      decimals: readNumber(process.env.ERC20_USDT_DECIMALS, 6),
      explorerTxUrl: 'https://etherscan.io/tx/',
    },
    base: {
      network: 'base',
      label: 'Base USDC',
      assetSymbol: 'USDC',
      chainId: 8453,
      tokenAddress: process.env.BASE_USDC_CONTRACT ?? '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913',
      treasuryAddress: config.base.address,
      userDepositAddress: evmAddr ?? null,
      decimals: readNumber(process.env.BASE_USDC_DECIMALS, 6),
      explorerTxUrl: 'https://basescan.org/tx/',
    },
    trc20: {
      network: 'trc20',
      label: 'Tron USDT',
      assetSymbol: 'USDT',
      chainId: null,
      tokenAddress: process.env.TRC20_USDT_CONTRACT ?? 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t',
      treasuryAddress: config.trc20.address,
      userDepositAddress: tronAddr ?? null,
      decimals: readNumber(process.env.TRC20_USDT_DECIMALS, 6),
      explorerTxUrl: 'https://tronscan.org/#/transaction/',
    },
    sol: {
      network: 'sol',
      label: 'Solana USDT',
      assetSymbol: 'USDT',
      chainId: null,
      tokenAddress: process.env.SOLANA_USDT_MINT ?? 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB',
      treasuryAddress: config.sol.address,
      userDepositAddress: solAddr ?? null,
      decimals: readNumber(process.env.SOLANA_USDT_DECIMALS, 6),
      explorerTxUrl: 'https://solscan.io/tx/',
    },
  })
}
