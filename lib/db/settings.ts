import { createClient } from '@/lib/supabase/client'

const DEFAULT_RATE = 83.25

const DEFAULT_WALLETS = {
  trc20: 'TRC20WalletAddressXXXXXXXXXXXXXXXXX',
  bep20: '0xBEP20WalletAddressXXXXXXXXXXXXXXX',
  erc20: '0xERC20WalletAddressXXXXXXXXXXXXXXX',
}

export async function fetchExchangeRate() {
  const supabase = createClient()
  const { data, error } = await supabase
    .from('platform_settings')
    .select('value')
    .eq('key', 'exchange_rate')
    .maybeSingle()

  if (error || !data?.value) return DEFAULT_RATE

  const rate = (data.value as { usdt_inr?: number }).usdt_inr
  return typeof rate === 'number' && rate > 0 ? rate : DEFAULT_RATE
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
