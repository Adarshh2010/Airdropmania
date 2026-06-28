import type { WalletDepositNetwork } from '@/lib/db/wallet'

export type WalletDepositConfigEntry = {
  address: string
  qr: string
}

export type WalletDepositConfig = Record<WalletDepositNetwork, WalletDepositConfigEntry>

export type WalletAddressMap = Record<WalletDepositNetwork, string>

const NETWORKS: WalletDepositNetwork[] = ['trc20', 'bep20', 'erc20', 'sol', 'base']
const EVM_ADDRESS_PATTERN = /^0x[a-fA-F0-9]{40}$/
const SOLANA_ADDRESS_PATTERN = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/
const QR_PATHS: Record<WalletDepositNetwork, string> = {
  trc20: '/wallet/qr-trc20.png',
  bep20: '/wallet/qr-bep20.png',
  erc20: '/wallet/qr-erc20.png',
  sol: '/wallet/qr-sol.png',
  base: '/wallet/qr-base.png',
}

const DEPOSIT_ADDRESS_ENV: Record<WalletDepositNetwork, string> = {
  trc20: 'TRON_DEPOSIT_ADDRESS',
  bep20: 'BEP20_DEPOSIT_ADDRESS',
  erc20: 'ERC20_DEPOSIT_ADDRESS',
  sol: 'SOLANA_DEPOSIT_ADDRESS',
  base: 'BASE_DEPOSIT_ADDRESS',
}

export const OFFICIAL_WALLET_DEPOSIT_CONFIG: WalletDepositConfig = {
  trc20: {
    address: 'TMYXpsUBWPZEYQprQeRUbzp3oDdLS1HHqd',
    qr: QR_PATHS.trc20,
  },
  bep20: {
    address: '0xeC73fe6d33a2646C668ff68AACA3754b89b8f5d0',
    qr: QR_PATHS.bep20,
  },
  erc20: {
    address: '0xeC73fe6d33a2646C668ff68AACA3754b89b8f5d0',
    qr: QR_PATHS.erc20,
  },
  sol: {
    address: '6YxFD7tErBi8Feqw9JJ2sLLu1AYxBAb4nna5U1LyY8iZ',
    qr: QR_PATHS.sol,
  },
  base: {
    address: '0xeC73fe6d33a2646C668ff68AACA3754b89b8f5d0',
    qr: QR_PATHS.base,
  },
}

const LEGACY_WALLET_ADDRESSES: Record<WalletDepositNetwork, string> = {
  trc20: 'TNh3BcwDfRPSvR9QSrApXqkVHWcEgqimCF',
  bep20: '0xb02d8dab9a25e116a87b0b3c579d30be93c61d42',
  erc20: '0xb02d8dab9a25e116a87b0b3c579d30be93c61d42',
  sol: '6YxFD7tErBi8Feqw9JJ2sLLu1AYxBAb4nna5U1LyY8iZ',
  base: '0xb02d8dab9a25e116a87b0b3c579d30be93c61d42',
}

function readConfigEntry(value: unknown, network: WalletDepositNetwork) {
  if (!value || typeof value !== 'object') {
    throw new Error('Deposit wallet settings are missing.')
  }

  const settings = value as Record<string, unknown>
  const rawEntry = settings[network]

  if (typeof rawEntry === 'string') {
    const address = rawEntry.trim()
    return {
      address:
        address === LEGACY_WALLET_ADDRESSES[network]
          ? OFFICIAL_WALLET_DEPOSIT_CONFIG[network].address
          : address,
      qr: typeof settings[`${network}_qr`] === 'string' ? String(settings[`${network}_qr`]).trim() : QR_PATHS[network],
    }
  }

  if (!rawEntry || typeof rawEntry !== 'object') {
    return OFFICIAL_WALLET_DEPOSIT_CONFIG[network]
  }

  const entry = rawEntry as Partial<WalletDepositConfigEntry>
  return {
    address: typeof entry.address === 'string' ? entry.address.trim() : '',
    qr:
      typeof entry.qr === 'string' && entry.qr.trim()
        ? entry.qr.trim()
        : QR_PATHS[network],
  }
}

export function validateWalletAddress(network: WalletDepositNetwork, address: string) {
  if (!address) {
    throw new Error(`${network.toUpperCase()} deposit address is missing.`)
  }

  if (network === 'trc20') {
    if (!address.startsWith('T')) {
      throw new Error('TRC20 deposit address must start with T.')
    }
    return address
  }

  if (network === 'sol') {
    if (!SOLANA_ADDRESS_PATTERN.test(address)) {
      throw new Error('SOL deposit address must be a valid Solana address.')
    }
    return address
  }

  if (!EVM_ADDRESS_PATTERN.test(address)) {
    throw new Error(`${network.toUpperCase()} deposit address must be a valid EVM address.`)
  }

  return address
}

export function parseWalletDepositConfig(value: unknown): WalletDepositConfig {
  const config = {} as WalletDepositConfig

  for (const network of NETWORKS) {
    const entry = readConfigEntry(value, network)
    const address = entry.address ? validateWalletAddress(network, entry.address) : ''

    if (address && !entry.qr) {
      throw new Error(`${network.toUpperCase()} deposit QR is missing.`)
    }

    config[network] = {
      address,
      qr: entry.qr,
    }
  }

  return config
}

export function applyWalletDepositEnvOverrides(config: WalletDepositConfig): WalletDepositConfig {
  const next = { ...config }

  for (const network of NETWORKS) {
    const envAddress = process.env[DEPOSIT_ADDRESS_ENV[network]]?.trim()
    if (!envAddress) continue

    next[network] = {
      ...next[network],
      address: validateWalletAddress(network, envAddress),
    }
  }

  return next
}

export function walletConfigToAddressMap(config: WalletDepositConfig): WalletAddressMap {
  return {
    trc20: config.trc20.address,
    bep20: config.bep20.address,
    erc20: config.erc20.address,
    sol: config.sol.address,
    base: config.base.address,
  }
}
