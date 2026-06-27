import 'dotenv/config'
import { createOptionalServiceClient } from '../lib/supabase/admin'
import { startTelegramEventSubscriptions } from '../lib/telegram/events'

async function main() {
  const supabase = createOptionalServiceClient()
  if (!supabase) {
    throw new Error('Supabase service role is not configured')
  }

  const subscriptions = startTelegramEventSubscriptions(supabase)
  console.info('[telegram] event worker started')

  process.once('SIGINT', () => {
    void subscriptions.stop().finally(() => process.exit(0))
  })
  process.once('SIGTERM', () => {
    void subscriptions.stop().finally(() => process.exit(0))
  })

  await new Promise(() => undefined)
}

main().catch((error) => {
  console.error('[telegram] event worker stopped', error)
  process.exit(1)
})
