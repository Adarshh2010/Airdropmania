import { NextResponse, type NextRequest } from 'next/server'
import { requireAdmin } from '@/lib/auth/admin'
import { parseRateSettings, resolveRateFromSettings, type ExchangeRateSettings } from '@/lib/db/settings'
import { createOptionalServiceClient } from '@/lib/supabase/admin'
import {
  getClientIp,
  jsonError,
  rateLimit,
  requireSameOrigin,
} from '@/lib/security/api'

function normalizeSettings(body: unknown): ExchangeRateSettings | null {
  if (!body || typeof body !== 'object') return null
  const settings = body as Partial<ExchangeRateSettings>
  const mode = settings.mode === 'custom' ? 'custom' : 'default'
  const customRate = Number(settings.customRate)
  const baseUsdInr = Number(settings.baseUsdInr)
  const spread = Number(settings.spread)

  if (!Number.isFinite(customRate) || customRate <= 0 || customRate > 10_000) return null
  if (!Number.isFinite(baseUsdInr) || baseUsdInr <= 0 || baseUsdInr > 10_000) return null
  if (!Number.isFinite(spread) || spread < 0 || spread > 10_000) return null

  return { mode, customRate, baseUsdInr, spread }
}

export async function POST(request: NextRequest) {
  const originError = requireSameOrigin(request)
  if (originError) return originError

  const ipLimit = rateLimit('admin-rate-ip', getClientIp(request), {
    limit: 30,
    windowMs: 60_000,
  })
  if (ipLimit) return ipLimit

  const { supabase, user, isAdmin } = await requireAdmin()
  if (!isAdmin) {
    return jsonError('Admin access required.', 403)
  }

  if (user) {
    const userLimit = rateLimit('admin-rate-user', user.id, {
      limit: 20,
      windowMs: 60_000,
    })
    if (userLimit) return userLimit
  }

  const settings = normalizeSettings(await request.json().catch(() => null))
  if (!settings) {
    return jsonError('Invalid rate settings.', 400)
  }

  const value = {
    mode: settings.mode,
    custom_rate: settings.customRate,
    base_usd_inr: settings.baseUsdInr,
    spread: settings.spread,
    usdt_inr: resolveRateFromSettings(settings),
  }

  const db = createOptionalServiceClient() ?? supabase
  const now = new Date().toISOString()

  const { data: updated, error: updateError } = await db
    .from('platform_settings')
    .update({ value, updated_at: now })
    .eq('key', 'exchange_rate')
    .select('value')
    .maybeSingle()

  if (updateError) {
    return jsonError('Could not update rate settings.', 500)
  }

  if (updated?.value) {
    return NextResponse.json({ settings: parseRateSettings(updated.value) })
  }

  const { data: inserted, error: insertError } = await db
    .from('platform_settings')
    .insert({ key: 'exchange_rate', value, updated_at: now })
    .select('value')
    .single()

  if (insertError) {
    return jsonError('Could not update rate settings.', 500)
  }

  return NextResponse.json({ settings: parseRateSettings(inserted.value) })
}
