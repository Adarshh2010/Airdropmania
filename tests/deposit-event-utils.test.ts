import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  ProcessingSet,
  ProcessingQueue,
  computeBackoffMs,
  confirmationCount,
  evmAddressToTopic,
  hasRequiredConfirmations,
  parseEvmDepositLog,
} from '../lib/wallet/deposit-event-utils'
import { ERC20_TRANSFER_TOPIC, type UserAddressRow } from '../lib/wallet/deposit-monitor'

const token = '0x55d398326f99059ff775485246999027b3197955'
const receiver = '0xec73fe6d33a2646c668ff68aaca3754b89b8f5d0'
const other = '0xb02d8dab9a25e116a87b0b3c579d30be93c61d42'

const addressRow: UserAddressRow = {
  id: 'address-id',
  user_id: 'user-id',
  network: 'evm',
  address: receiver,
  derivation_index: 1,
}

function context() {
  return {
    network: 'bep20',
    asset: 'USDT',
    tokenContract: token,
    decimals: 18,
    addressesByLowercase: new Map([[receiver, addressRow]]),
  }
}

function log(overrides: Record<string, unknown> = {}) {
  return {
    address: token,
    blockNumber: '0x64',
    transactionHash: '0xabc123',
    topics: [ERC20_TRANSFER_TOPIC, evmAddressToTopic(other), evmAddressToTopic(receiver)],
    data: `0x${BigInt('1000000000000000000').toString(16)}`,
    ...overrides,
  }
}

describe('deposit event utilities', () => {
  it('parses a valid EVM token transfer to a known wallet', () => {
    const parsed = parseEvmDepositLog(log({ logIndex: '0x2a' }), context())
    assert.equal(parsed?.addressId, 'address-id')
    assert.equal(parsed?.userId, 'user-id')
    assert.equal(parsed?.network, 'bep20')
    assert.equal(parsed?.asset, 'USDT')
    assert.equal(parsed?.amount, 1)
    assert.equal(parsed?.logIndex, 42)
  })

  it('rejects wrong token, wrong destination, zero amount, and malformed data', () => {
    assert.equal(parseEvmDepositLog(log({ address: other }), context()), null)
    assert.equal(
      parseEvmDepositLog(log({ topics: [ERC20_TRANSFER_TOPIC, evmAddressToTopic(other), evmAddressToTopic(other)] }), context()),
      null,
    )
    assert.equal(parseEvmDepositLog(log({ data: '0x0' }), context()), null)
    assert.equal(parseEvmDepositLog(log({ data: 'not-hex' }), context()), null)
  })

  it('enforces required confirmations', () => {
    assert.equal(hasRequiredConfirmations(BigInt(105), BigInt(100), 6), true)
    assert.equal(hasRequiredConfirmations(BigInt(104), BigInt(100), 6), false)
    assert.equal(confirmationCount(BigInt(105), BigInt(100)), 6)
  })

  it('suppresses duplicate in-flight transactions', () => {
    const processing = new ProcessingSet()
    assert.equal(processing.begin('bep20:0xabc'), true)
    assert.equal(processing.begin('bep20:0xabc'), false)
    assert.equal(processing.size, 1)
    processing.end('bep20:0xabc')
    assert.equal(processing.begin('bep20:0xabc'), true)
  })

  it('suppresses duplicate queued transactions', async () => {
    let runs = 0
    const queue = new ProcessingQueue({ concurrency: 1, maxAttempts: 1 })
    assert.equal(queue.enqueue('bep20:0xabc', async () => { runs += 1 }), true)
    assert.equal(queue.enqueue('bep20:0xabc', async () => { runs += 1 }), false)
    await new Promise((resolve) => setTimeout(resolve, 20))
    assert.equal(runs, 1)
    assert.equal(queue.getStats().completed, 1)
  })

  it('retries queue failures then completes', async () => {
    let runs = 0
    let retries = 0
    const queue = new ProcessingQueue({
      concurrency: 1,
      maxAttempts: 3,
      retryBaseMs: 10,
      retryMaxMs: 10,
      onRetry: () => { retries += 1 },
    })

    queue.enqueue('base:0xretry', async () => {
      runs += 1
      if (runs < 2) throw new Error('temporary rpc outage')
    })

    await new Promise((resolve) => setTimeout(resolve, 80))
    assert.equal(runs, 2)
    assert.equal(retries, 1)
    assert.equal(queue.getStats().completed, 1)
    assert.equal(queue.getStats().deadLetter, 0)
  })

  it('moves exhausted queue failures to dead letter', async () => {
    let deadLetters = 0
    const queue = new ProcessingQueue({
      concurrency: 1,
      maxAttempts: 2,
      retryBaseMs: 10,
      retryMaxMs: 10,
      logger: { warn() {}, error() {} },
      onDeadLetter: () => { deadLetters += 1 },
    })

    queue.enqueue('erc20:0xdead', async () => {
      throw new Error('permanent verification failure')
    })

    await new Promise((resolve) => setTimeout(resolve, 80))
    assert.equal(deadLetters, 1)
    assert.equal(queue.getStats().failed, 1)
    assert.equal(queue.getStats().deadLetter, 1)
  })

  it('keeps reconnect backoff bounded', () => {
    const low = computeBackoffMs(0, { baseMs: 100, maxMs: 1_000, jitterRatio: 0 })
    const high = computeBackoffMs(20, { baseMs: 100, maxMs: 1_000, jitterRatio: 0 })
    assert.equal(low, 100)
    assert.equal(high, 1_000)
  })

  it('parses 100 and 1000 simultaneous deposit logs without dropping known wallets', () => {
    for (const size of [100, 1000]) {
      const rows = new Map<string, UserAddressRow>()
      const logs = Array.from({ length: size }, (_, index) => {
        const suffix = index.toString(16).padStart(40, '0')
        const wallet = `0x${suffix}`
        rows.set(wallet, { ...addressRow, id: `address-${index}`, user_id: `user-${index}`, address: wallet })
        return log({
          transactionHash: `0x${index.toString(16).padStart(64, '0')}`,
          topics: [ERC20_TRANSFER_TOPIC, evmAddressToTopic(other), evmAddressToTopic(wallet)],
        })
      })

      const parsed = logs
        .map((entry) => parseEvmDepositLog(entry, { ...context(), addressesByLowercase: rows }))
        .filter(Boolean)

      assert.equal(parsed.length, size)
    }
  })
})
