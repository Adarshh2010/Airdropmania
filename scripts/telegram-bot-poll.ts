import 'dotenv/config'
import { createOptionalServiceClient } from '../lib/supabase/admin'
import { startTelegramEventSubscriptions } from '../lib/telegram/events'
import { handleTelegramUpdate, type TelegramUpdate } from '../lib/telegram/router'
import { getTelegramBotToken, telegramApi } from '../lib/telegram/client'

type GetUpdatesResult = TelegramUpdate[]

const POLL_TIMEOUT_SEC = 30

async function poll() {
  if (!getTelegramBotToken()) {
    throw new Error('TELEGRAM_BOT_TOKEN is not configured')
  }

  const supabase = createOptionalServiceClient()
  const subscriptions = supabase ? startTelegramEventSubscriptions(supabase) : null
  if (!subscriptions) {
    console.warn('[telegram] Supabase service role is not configured; command DB reads and event alerts are unavailable')
  }

  process.once('SIGINT', () => {
    void subscriptions?.stop().finally(() => process.exit(0))
  })
  process.once('SIGTERM', () => {
    void subscriptions?.stop().finally(() => process.exit(0))
  })

  let offset = 0
  console.info('[telegram] long polling started')

  for (;;) {
    const response = await telegramApi<GetUpdatesResult>('getUpdates', {
      offset,
      timeout: POLL_TIMEOUT_SEC,
      allowed_updates: ['message', 'edited_message'],
    })

    if (!response.ok) {
      console.warn('[telegram] getUpdates failed', response.description)
      await new Promise((resolve) => setTimeout(resolve, 3_000))
      continue
    }

    for (const update of response.result ?? []) {
      if (typeof update.update_id === 'number') {
        offset = update.update_id + 1
      }
      await handleTelegramUpdate(update).catch((error) => {
        console.error('[telegram] update handling failed', error)
      })
    }
  }
}

poll().catch((error) => {
  console.error('[telegram] long polling stopped', error)
  process.exit(1)
})
