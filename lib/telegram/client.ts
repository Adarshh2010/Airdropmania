export type TelegramChatId = number | string

export type TelegramSendResult = {
  ok: boolean
  skipped?: boolean
  status?: number
  error?: string
}

export type TelegramApiResponse<T> = {
  ok: boolean
  result?: T
  description?: string
}

export function getTelegramBotToken() {
  return process.env.TELEGRAM_BOT_TOKEN?.trim() || null
}

export function parseTelegramAdminIds(value = process.env.TELEGRAM_ADMIN_IDS || process.env.TELEGRAM_ADMIN_CHAT_ID || '') {
  return value
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean)
}

export function getTelegramAdminIds() {
  return parseTelegramAdminIds()
}

export function isAuthorizedTelegramChat(chatId: TelegramChatId | null | undefined) {
  if (chatId === null || chatId === undefined) return false
  const normalized = String(chatId)
  return getTelegramAdminIds().some((adminId) => adminId === normalized)
}

export async function telegramApi<T>(
  method: string,
  body: Record<string, unknown>,
): Promise<TelegramApiResponse<T>> {
  const token = getTelegramBotToken()
  if (!token) {
    return { ok: false, description: 'TELEGRAM_BOT_TOKEN is not configured' }
  }

  const response = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })

  const payload = (await response.json().catch(() => null)) as TelegramApiResponse<T> | null
  if (!response.ok) {
    return {
      ok: false,
      description: payload?.description ?? `Telegram API HTTP ${response.status}`,
    }
  }

  return payload ?? { ok: false, description: 'Telegram API returned an empty response' }
}

export async function sendTelegramMessage(
  chatId: TelegramChatId,
  text: string,
  options: { disableNotification?: boolean } = {},
): Promise<TelegramSendResult> {
  const token = getTelegramBotToken()
  if (!token) return { ok: false, skipped: true, error: 'TELEGRAM_BOT_TOKEN is not configured' }

  try {
    const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        parse_mode: 'HTML',
        disable_web_page_preview: true,
        disable_notification: options.disableNotification ?? false,
      }),
    })

    if (!response.ok) {
      const payload = (await response.json().catch(() => null)) as { description?: string } | null
      return {
        ok: false,
        status: response.status,
        error: payload?.description ?? `Telegram API HTTP ${response.status}`,
      }
    }

    return { ok: true, status: response.status }
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : String(error),
    }
  }
}

export async function sendTelegramMessageToAdmins(
  text: string,
  options: { disableNotification?: boolean } = {},
) {
  const adminIds = getTelegramAdminIds()
  if (!adminIds.length) return [{ ok: false, skipped: true, error: 'TELEGRAM_ADMIN_IDS is not configured' }]

  return Promise.all(adminIds.map((chatId) => sendTelegramMessage(chatId, text, options)))
}
