import { deriveAllAddresses, deriveEvmPrivateKey, deriveTronPrivateKey, deriveSolanaKeypair } from './lib/wallet/hd-wallet'
import bs58 from 'bs58'
import dotenv from 'dotenv'
import path from 'path'

// Load environment variables
dotenv.config({ path: path.join(__dirname, '.env.local') })
dotenv.config({ path: path.join(__dirname, '.env') })

const indexArg = process.argv[2]
if (!indexArg || isNaN(parseInt(indexArg, 10))) {
  console.error('Usage: npx ts-node derive_key.ts <derivation_index> [network]')
  console.error('Example: npx ts-node derive_key.ts 5 trc20')
  process.exit(1)
}

const index = parseInt(indexArg, 10)
const network = process.argv[3] ? process.argv[3].toLowerCase() : null

try {
  const addresses = deriveAllAddresses(index)
  console.log('\n==================================================')
  console.log(`DERIVED ADDRESSES FOR USER INDEX: ${index}`)
  console.log('==================================================')
  console.log(`EVM (BEP20/ERC20/Base):  ${addresses.evm}`)
  console.log(`Tron (TRC20):             ${addresses.trc20}`)
  console.log(`Solana:                   ${addresses.sol}`)

  console.log('\n==================================================')
  console.log('PRIVATE KEYS (KEEP THESE SECRET!)')
  console.log('==================================================')

  if (!network || ['evm', 'bep20', 'erc20', 'base'].includes(network)) {
    const evmKey = deriveEvmPrivateKey(index)
    console.log(`EVM Private Key (Hex):   0x${Buffer.from(evmKey).toString('hex')}`)
  }
  if (!network || network === 'trc20') {
    const tronKey = deriveTronPrivateKey(index)
    console.log(`Tron Private Key (Hex):  ${Buffer.from(tronKey).toString('hex')}`)
  }
  if (!network || network === 'sol') {
    const solKeypair = deriveSolanaKeypair(index)
    console.log(`Solana Private Key (bs58): ${bs58.encode(solKeypair.secretKey)}`)
  }
  console.log('==================================================\n')
} catch (err: any) {
  console.error('Derivation failed:', err.message)
  process.exit(1)
}
