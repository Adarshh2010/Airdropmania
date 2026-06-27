import type { SupabaseClient } from '@supabase/supabase-js'
import { isAuthorizedTelegramChat, sendTelegramMessage, type TelegramChatId } from './client'
import { handleTelegramCommand } from './commands'

export type TelegramUpdate = {
  update_id?: number
  message?: TelegramMessage
  edited_message?: TelegramMessage
  callback_query?: {
    message?: TelegramMessage
  }
}

type TelegramMessage = {
  message_id?: number
  text?: string
  chat?: {
    id?: TelegramChatId
    type?: string
  }
}

type RouterDeps = {
  supabase?: SupabaseClient
  sendMessage?: typeof sendTelegramMessage
}

export type TelegramRouteResult = {
  ok: boolean
  ignored?: boolean
  reason?: string
}

async function createServiceClient() {
  const { createOptionalServiceClient } = await import('../supabase/admin')
  return createOptionalServiceClient()
}

function messageFromUpdate(update: TelegramUpdate) {
  return update.message ?? update.edited_message ?? update.callback_query?.message ?? null
}

export async function handleTelegramUpdate(update: TelegramUpdate, deps: RouterDeps = {}): Promise<TelegramRouteResult> {
  const message = messageFromUpdate(update)
  const chatId = message?.chat?.id
  const text = message?.text?.trim()

  if (!chatId || !text) {
    return { ok: true, ignored: true, reason: 'empty_message' }
  }

  if (!isAuthorizedTelegramChat(chatId)) {
    return { ok: true, ignored: true, reason: 'unauthorized_chat' }
  }

  const supabase = deps.supabase ?? (await createServiceClient())
  const sendMessage = deps.sendMessage ?? sendTelegramMessage
  if (!supabase) {
    await sendMessage(chatId, '<b>AMOTCX Operations Bot</b>\n\nService role is not configured.')
    return { ok: false, reason: 'service_client_unavailable' }
  }

  const response = await handleTelegramCommand(supabase, text)
  const result = await sendMessage(chatId, response)
  return { ok: result.ok, reason: result.error }
}
