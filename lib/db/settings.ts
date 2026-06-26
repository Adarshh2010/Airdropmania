import { createClient } from '@/lib/supabase/client'
import {
  parseWalletDepositConfig,
  walletConfigToAddressMap,
  OFFICIAL_WALLET_DEPOSIT_CONFIG,
  type WalletDepositConfig,
  type WalletAddressMap,
} from '@/lib/wallet/deposit-config'

export const DEFAULT_USD_INR_RATE = 83.25
export const DEFAULT_RATE_SPREAD = 1

export type RateMode = 'default' | 'custom'

export type ExchangeRateSettings = {
  mode: RateMode
  customRate: number
  baseUsdInr: number
  spread: number
}

const RATE_CACHE_KEY = 'airdrop-mania-rate'

export const DEFAULT_RATE_SETTINGS: ExchangeRateSettings = {
  mode: 'default',
  customRate: DEFAULT_USD_INR_RATE + DEFAULT_RATE_SPREAD,
  baseUsdInr: DEFAULT_USD_INR_RATE,
  spread: DEFAULT_RATE_SPREAD,
}

export function parseRateSettings(value: unknown): ExchangeRateSettings {
  if (!value || typeof value !== 'object') return DEFAULT_RATE_SETTINGS

  const settings = value as {
    mode?: string
    custom_rate?: number
    customRate?: number
    base_usd_inr?: number
    baseUsdInr?: number
    spread?: number
    usdt_inr?: number
  }

  const legacyRate =
    typeof settings.usdt_inr === 'number' && settings.usdt_inr > 0
      ? settings.usdt_inr
      : DEFAULT_RATE_SETTINGS.customRate

  const customRate =
    typeof settings.custom_rate === 'number' && settings.custom_rate > 0
      ? settings.custom_rate
      : typeof settings.customRate === 'number' && settings.customRate > 0
        ? settings.customRate
        : legacyRate

  const baseUsdInr =
    typeof settings.base_usd_inr === 'number' && settings.base_usd_inr > 0
      ? settings.base_usd_inr
      : typeof settings.baseUsdInr === 'number' && settings.baseUsdInr > 0
        ? settings.baseUsdInr
        : DEFAULT_RATE_SETTINGS.baseUsdInr

  const spread =
    typeof settings.spread === 'number' && settings.spread >= 0
      ? settings.spread
      : DEFAULT_RATE_SETTINGS.spread

  return {
    mode: settings.mode === 'custom' ? 'custom' : 'default',
    customRate,
    baseUsdInr,
    spread,
  }
}

export function resolveRateFromSettings(settings: ExchangeRateSettings) {
  return settings.mode === 'custom'
    ? settings.customRate
    : settings.baseUsdInr + settings.spread
}

function readCachedRateSettings() {
  if (typeof window === 'undefined') return null
  const cached = window.localStorage.getItem(RATE_CACHE_KEY)
  if (!cached) return null

  try {
    return parseRateSettings(JSON.parse(cached))
  } catch {
    return null
  }
}

function cacheRateSettings(settings: ExchangeRateSettings) {
  if (typeof window === 'undefined') return
  window.localStorage.setItem(RATE_CACHE_KEY, JSON.stringify(settings))
}

export async function fetchExchangeRateSettings() {
  if (typeof window !== 'undefined') {
    try {
      const response = await fetch('/api/rate', { cache: 'no-store' })
      const data = (await response.json().catch(() => null)) as {
        settings?: ExchangeRateSettings
      } | null

      if (response.ok && data?.settings) {
        const parsed = parseRateSettings(data.settings)
        cacheRateSettings(parsed)
        return parsed
      }
    } catch {
      // Fall back to the Supabase client path below for authenticated app pages.
    }
  }

  const supabase = createClient()
  const { data, error } = await supabase
    .from('platform_settings')
    .select('value')
    .eq('key', 'exchange_rate')
    .maybeSingle()

  if (error || !data?.value) return readCachedRateSettings() ?? DEFAULT_RATE_SETTINGS

  return parseRateSettings(data.value)
}

export async function fetchExchangeRate() {
  return resolveRateFromSettings(await fetchExchangeRateSettings())
}

export async function saveExchangeRateSettings(settings: ExchangeRateSettings) {
  cacheRateSettings(settings)
  const supabase = createClient()
  const value = {
    mode: settings.mode,
    custom_rate: settings.customRate,
    base_usd_inr: settings.baseUsdInr,
    spread: settings.spread,
    usdt_inr: resolveRateFromSettings(settings),
  }
  const updatedAt = new Date().toISOString()

  const { data: updated, error: updateError } = await supabase
    .from('platform_settings')
    .update({ value, updated_at: updatedAt })
    .eq('key', 'exchange_rate')
    .select('value')
    .maybeSingle()

  if (!updateError && updated?.value) {
    const parsed = parseRateSettings(updated.value)
    cacheRateSettings(parsed)
    return parsed
  }

  const { data: upserted, error: upsertError } = await supabase
    .from('platform_settings')
    .upsert(
      {
        key: 'exchange_rate',
        value,
        updated_at: updatedAt,
      },
      { onConflict: 'key' },
    )
    .select('value')
    .single()

  if (!upsertError && upserted?.value) {
    const parsed = parseRateSettings(upserted.value)
    cacheRateSettings(parsed)
    return parsed
  }

  const response = await fetch('/api/admin/rate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(settings),
  })

  const data = (await response.json().catch(() => null)) as {
    settings?: ExchangeRateSettings
    error?: string
  } | null

  if (response.ok && data?.settings) {
    const parsed = parseRateSettings(data.settings)
    cacheRateSettings(parsed)
    return parsed
  }

  return parseRateSettings(settings)
}

export async function fetchWalletDepositConfig(): Promise<WalletDepositConfig> {
  const supabase = createClient()
  const { data, error } = await supabase
    .from('platform_settings')
    .select('value')
    .eq('key', 'wallets')
    .maybeSingle()

  const fallbackConfig: WalletDepositConfig = {
    trc20: {
      address: process.env.TRON_DEPOSIT_ADDRESS || OFFICIAL_WALLET_DEPOSIT_CONFIG.trc20.address,
      qr: OFFICIAL_WALLET_DEPOSIT_CONFIG.trc20.qr,
    },
    bep20: {
      address: process.env.BEP20_DEPOSIT_ADDRESS || OFFICIAL_WALLET_DEPOSIT_CONFIG.bep20.address,
      qr: OFFICIAL_WALLET_DEPOSIT_CONFIG.bep20.qr,
    },
    erc20: {
      address: process.env.ERC20_DEPOSIT_ADDRESS || OFFICIAL_WALLET_DEPOSIT_CONFIG.erc20.address,
      qr: OFFICIAL_WALLET_DEPOSIT_CONFIG.erc20.qr,
    },
    sol: {
      address: process.env.SOLANA_DEPOSIT_ADDRESS || OFFICIAL_WALLET_DEPOSIT_CONFIG.sol.address,
      qr: OFFICIAL_WALLET_DEPOSIT_CONFIG.sol.qr,
    },
    base: {
      address: process.env.BASE_DEPOSIT_ADDRESS || OFFICIAL_WALLET_DEPOSIT_CONFIG.base.address,
      qr: OFFICIAL_WALLET_DEPOSIT_CONFIG.base.qr,
    },
  }

  if (error || !data?.value) {
    return fallbackConfig
  }

  try {
    const parsed = parseWalletDepositConfig(data.value)
    const networks: (keyof WalletDepositConfig)[] = ['trc20', 'bep20', 'erc20', 'sol', 'base']
    for (const net of networks) {
      if (!parsed[net] || !parsed[net].address) {
        parsed[net] = fallbackConfig[net]
      }
    }
    return parsed
  } catch {
    return fallbackConfig
  }
}

export async function fetchWalletAddresses(): Promise<WalletAddressMap> {
  return walletConfigToAddressMap(await fetchWalletDepositConfig())
}
