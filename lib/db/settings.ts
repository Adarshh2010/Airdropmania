import { createClient } from '@/lib/supabase/client'

export const DEFAULT_USD_INR_RATE = 83.25
export const DEFAULT_RATE_SPREAD = 1

export type RateMode = 'default' | 'custom'

export type ExchangeRateSettings = {
  mode: RateMode
  customRate: number
  baseUsdInr: number
  spread: number
}

const DEFAULT_WALLETS = {
  trc20: 'TRC20WalletAddressXXXXXXXXXXXXXXXXX',
  bep20: '0xBEP20WalletAddressXXXXXXXXXXXXXXX',
  erc20: '0xERC20WalletAddressXXXXXXXXXXXXXXX',
}

export const DEFAULT_RATE_SETTINGS: ExchangeRateSettings = {
  mode: 'default',
  customRate: DEFAULT_USD_INR_RATE + DEFAULT_RATE_SPREAD,
  baseUsdInr: DEFAULT_USD_INR_RATE,
  spread: DEFAULT_RATE_SPREAD,
}

function parseRateSettings(value: unknown): ExchangeRateSettings {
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

export async function fetchExchangeRateSettings() {
  const supabase = createClient()
  const { data, error } = await supabase
    .from('platform_settings')
    .select('value')
    .eq('key', 'exchange_rate')
    .maybeSingle()

  if (error || !data?.value) return DEFAULT_RATE_SETTINGS

  return parseRateSettings(data.value)
}

export async function fetchExchangeRate() {
  return resolveRateFromSettings(await fetchExchangeRateSettings())
}

export async function saveExchangeRateSettings(settings: ExchangeRateSettings) {
  const supabase = createClient()
  const value = {
    mode: settings.mode,
    custom_rate: settings.customRate,
    base_usd_inr: settings.baseUsdInr,
    spread: settings.spread,
    usdt_inr: resolveRateFromSettings(settings),
  }

  const { error } = await supabase.from('platform_settings').upsert({
    key: 'exchange_rate',
    value,
    updated_at: new Date().toISOString(),
  })

  if (error) throw error
  return parseRateSettings(value)
}

export async function fetchWalletAddresses() {
  const supabase = createClient()
  const { data, error } = await supabase
    .from('platform_settings')
    .select('value')
    .eq('key', 'wallets')
    .maybeSingle()

  if (error || !data?.value) return DEFAULT_WALLETS

  const wallets = data.value as Record<string, string>
  return {
    trc20: wallets.trc20 ?? DEFAULT_WALLETS.trc20,
    bep20: wallets.bep20 ?? DEFAULT_WALLETS.bep20,
    erc20: wallets.erc20 ?? DEFAULT_WALLETS.erc20,
  }
}
