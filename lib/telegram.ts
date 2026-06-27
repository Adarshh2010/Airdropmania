import { sendTelegramMessageToAdmins } from './telegram/client'

export async function sendTelegramAdminMessage(message: string) {
  const results = await sendTelegramMessageToAdmins(message)
  return {
    ok: results.some((result) => result.ok),
    skipped: results.every((result) => result.skipped),
  }
}
