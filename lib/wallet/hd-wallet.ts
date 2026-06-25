/**
 * HD Wallet derivation module.
 *
 * Derives unique deposit addresses for each user from a single BIP-39 master
 * mnemonic using BIP-44 derivation paths:
 *
 *   EVM  (BEP20/ERC20/Base):  m/44'/60'/0'/0/{index}
 *   Tron (TRC20):              m/44'/195'/0'/0/{index}
 *   Solana:                    m/44'/501'/{index}'/0'
 *
 * Server-only — never import on the client side.
 */

import { HDKey } from '@scure/bip32'
import { mnemonicToSeedSync, validateMnemonic } from '@scure/bip39'
import { wordlist } from '@scure/bip39/wordlists/english.js'
import { keccak_256 } from '@noble/hashes/sha3'
import { sha256 } from '@noble/hashes/sha256'
import bs58 from 'bs58'

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type HdNetwork = 'evm' | 'trc20' | 'sol'

export type DerivedAddresses = {
  evm: string    // 0x... — same address works for BEP20, ERC20, Base
  trc20: string  // T...  — Tron Base58Check address
  sol: string    // Base58 Solana address
}

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const EVM_PATH_PREFIX  = "m/44'/60'/0'/0"
const TRON_PATH_PREFIX = "m/44'/195'/0'/0"
// Solana uses a different pattern: m/44'/501'/{index}'/0'

// Base58 alphabet for Tron
const BASE58_ALPHABET = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

function getMasterSeed(): Buffer {
  let mnemonic = process.env.HD_WALLET_MNEMONIC
  if (!mnemonic) {
    if (process.env.NODE_ENV === 'development') {
      mnemonic = 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about'
    } else {
      throw new Error('HD_WALLET_MNEMONIC environment variable is not set.')
    }
  }

  const trimmed = mnemonic.trim()

  if (!validateMnemonic(trimmed, wordlist)) {
    throw new Error('HD_WALLET_MNEMONIC is not a valid BIP-39 mnemonic.')
  }

  return Buffer.from(mnemonicToSeedSync(trimmed))
}


/** Derive the master HDKey from the mnemonic seed. */
function getMasterKey(): HDKey {
  return HDKey.fromMasterSeed(getMasterSeed())
}

// ---------------------------------------------------------------------------
// EVM address derivation  (BEP20, ERC20, Base — all share the same address)
// ---------------------------------------------------------------------------

function publicKeyToEvmAddress(uncompressedPubKey: Uint8Array): string {
  // Remove the 0x04 prefix (65 bytes → 64 bytes)
  const pubKeyNoPrefix = uncompressedPubKey.slice(1)
  const hash = keccak_256(pubKeyNoPrefix)
  // Take last 20 bytes as the address
  const addressBytes = hash.slice(12)
  return `0x${Buffer.from(addressBytes).toString('hex')}`
}

function deriveEvmAddressFromSeed(seed: Buffer, index: number): string {
  const master = HDKey.fromMasterSeed(seed)
  const child = master.derive(`${EVM_PATH_PREFIX}/${index}`)

  if (!child.publicKey) {
    throw new Error(`Could not derive EVM public key at index ${index}`)
  }

  // HDKey gives compressed public key (33 bytes); we need uncompressed (65 bytes)
  // Use the private key to get the uncompressed public key via secp256k1
  if (!child.privateKey) {
    throw new Error(`Could not derive EVM private key at index ${index}`)
  }

  // Import secp256k1 to get uncompressed public key
  const { secp256k1 } = require('@noble/curves/secp256k1') as typeof import('@noble/curves/secp256k1')
  const uncompressedPubKey = secp256k1.getPublicKey(child.privateKey, false)

  return publicKeyToEvmAddress(uncompressedPubKey)
}

// ---------------------------------------------------------------------------
// Tron (TRC20) address derivation
// ---------------------------------------------------------------------------

function base58CheckEncode(payload: Uint8Array): string {
  // Double SHA-256 for checksum
  const first = sha256(payload)
  const second = sha256(first)
  const checksum = second.slice(0, 4)

  // Concatenate payload + checksum
  const data = new Uint8Array(payload.length + 4)
  data.set(payload)
  data.set(checksum, payload.length)

  // Base58 encode
  return bs58.encode(data)
}

function publicKeyToTronAddress(uncompressedPubKey: Uint8Array): string {
  // Remove the 0x04 prefix
  const pubKeyNoPrefix = uncompressedPubKey.slice(1)
  const hash = keccak_256(pubKeyNoPrefix)
  // Take last 20 bytes
  const addressBytes = hash.slice(12)
  // Prepend 0x41 (Tron mainnet prefix)
  const payload = new Uint8Array(21)
  payload[0] = 0x41
  payload.set(addressBytes, 1)

  return base58CheckEncode(payload)
}

function deriveTronAddressFromSeed(seed: Buffer, index: number): string {
  const master = HDKey.fromMasterSeed(seed)
  const child = master.derive(`${TRON_PATH_PREFIX}/${index}`)

  if (!child.privateKey) {
    throw new Error(`Could not derive Tron private key at index ${index}`)
  }

  const { secp256k1 } = require('@noble/curves/secp256k1') as typeof import('@noble/curves/secp256k1')
  const uncompressedPubKey = secp256k1.getPublicKey(child.privateKey, false)

  return publicKeyToTronAddress(uncompressedPubKey)
}

// ---------------------------------------------------------------------------
// Solana address derivation
// ---------------------------------------------------------------------------

function deriveSolanaAddressFromSeed(seed: Buffer, index: number): string {
  const master = HDKey.fromMasterSeed(seed)
  // Solana uses hardened derivation: m/44'/501'/{index}'/0'
  const child = master.derive(`m/44'/501'/${index}'/0'`)

  if (!child.privateKey) {
    throw new Error(`Could not derive Solana private key at index ${index}`)
  }

  // Solana uses Ed25519 — the first 32 bytes of the derived key are the secret key
  // The public key is derived from the secret key
  const { ed25519 } = require('@noble/curves/ed25519') as typeof import('@noble/curves/ed25519')
  const publicKey = ed25519.getPublicKey(child.privateKey.slice(0, 32))

  return bs58.encode(publicKey)
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Derive all deposit addresses for a given user index.
 * Returns one address per logical network group:
 *   - evm:   works for BEP20, ERC20, Base (same EVM address)
 *   - trc20: Tron TRC20 address
 *   - sol:   Solana address
 */
export function deriveAllAddresses(index: number): DerivedAddresses {
  if (!Number.isInteger(index) || index < 0) {
    throw new Error(`Invalid derivation index: ${index}`)
  }

  const seed = getMasterSeed()

  return {
    evm: deriveEvmAddressFromSeed(seed, index),
    trc20: deriveTronAddressFromSeed(seed, index),
    sol: deriveSolanaAddressFromSeed(seed, index),
  }
}

/**
 * Derive an address for a specific network at a given index.
 */
export function deriveAddress(network: HdNetwork, index: number): string {
  const addresses = deriveAllAddresses(index)
  return addresses[network]
}

/**
 * Validate the HD_WALLET_MNEMONIC env var.
 * Returns null if valid, or an error message string.
 */
export function validateHdWalletConfig(): string | null {
  try {
    getMasterSeed()
    return null
  } catch (err) {
    return err instanceof Error ? err.message : 'HD wallet configuration is invalid.'
  }
}

/**
 * Derive a Solana keypair (private + public) for a given index.
 * Only used server-side when you want to programmatically sign transactions.
 */
export function deriveSolanaKeypair(index: number): { secretKey: Uint8Array; publicKey: Uint8Array } {
  const seed = getMasterSeed()
  const master = HDKey.fromMasterSeed(seed)
  const child = master.derive(`m/44'/501'/${index}'/0'`)

  if (!child.privateKey) {
    throw new Error(`Could not derive Solana keypair at index ${index}`)
  }

  const { ed25519 } = require('@noble/curves/ed25519') as typeof import('@noble/curves/ed25519')
  const secretKey = child.privateKey.slice(0, 32)
  const publicKey = ed25519.getPublicKey(secretKey)

  // Solana expects a 64-byte keypair (secret + public)
  const keypair = new Uint8Array(64)
  keypair.set(secretKey)
  keypair.set(publicKey, 32)

  return { secretKey: keypair, publicKey }
}

/**
 * Derive an EVM private key for a given index.
 * Only used server-side when you want to programmatically sign transactions.
 */
export function deriveEvmPrivateKey(index: number): Uint8Array {
  const seed = getMasterSeed()
  const master = HDKey.fromMasterSeed(seed)
  const child = master.derive(`${EVM_PATH_PREFIX}/${index}`)

  if (!child.privateKey) {
    throw new Error(`Could not derive EVM private key at index ${index}`)
  }

  return child.privateKey
}

/**
 * Derive a Tron private key for a given index.
 * Only used server-side when you want to programmatically sign transactions.
 */
export function deriveTronPrivateKey(index: number): Uint8Array {
  const seed = getMasterSeed()
  const master = HDKey.fromMasterSeed(seed)
  const child = master.derive(`${TRON_PATH_PREFIX}/${index}`)

  if (!child.privateKey) {
    throw new Error(`Could not derive Tron private key at index ${index}`)
  }

  return child.privateKey
}
