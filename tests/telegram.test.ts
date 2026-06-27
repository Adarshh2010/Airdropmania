import assert from 'node:assert/strict'
import test from 'node:test'
import { parseTelegramAdminIds } from '../lib/telegram/client'
import { escapeHtml, shortHash } from '../lib/telegram/templates'
import { handleTelegramUpdate } from '../lib/telegram/router'

test('parses multiple Telegram admin IDs', () => {
  assert.deepEqual(parseTelegramAdminIds('12345678, 99887766,,42'), ['12345678', '99887766', '42'])
})

test('escapes Telegram HTML safely', () => {
  assert.equal(escapeHtml('<b>"x"&</b>'), '&lt;b&gt;&quot;x&quot;&amp;&lt;/b&gt;')
})

test('shortens long hashes without changing small values', () => {
  assert.equal(shortHash('0x1234567890abcdef', 4, 4), '0x12...cdef')
  assert.equal(shortHash('abc'), 'abc')
})

test('ignores unauthorized Telegram chats without sending a response', async () => {
  const previousAdminIds = process.env.TELEGRAM_ADMIN_IDS
  process.env.TELEGRAM_ADMIN_IDS = '123'
  let sent = false

  const result = await handleTelegramUpdate(
    {
      update_id: 1,
      message: {
        text: '/status',
        chat: { id: 999 },
      },
    },
    {
      sendMessage: async () => {
        sent = true
        return { ok: true }
      },
    },
  )

  assert.equal(result.ok, true)
  assert.equal(result.ignored, true)
  assert.equal(result.reason, 'unauthorized_chat')
  assert.equal(sent, false)

  if (previousAdminIds === undefined) {
    delete process.env.TELEGRAM_ADMIN_IDS
  } else {
    process.env.TELEGRAM_ADMIN_IDS = previousAdminIds
  }
})
