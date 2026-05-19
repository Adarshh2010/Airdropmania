import { NextResponse, type NextRequest } from 'next/server'
import { requireAdmin } from '@/lib/auth/admin'
import { parseRateSettings, resolveRateFromSettings, type ExchangeRateSettings } from '@/lib/db/settings'
import { createOptionalServiceClient } from '@/lib/supabase/admin'

function normalizeSettings(body: unknown): ExchangeRateSettings | null {
  if (!body || typeof body !== 'object') return null
  const settings = body as Partial<ExchangeRateSettings>
  const mode = settings.mode === 'custom' ? 'custom' : 'default'
  const customRate = Number(settings.customRate)
  const baseUsdInr = Number(settings.baseUsdInr)
  const spread = Number(settings.spread)

  if (!Number.isFinite(customRate) || customRate <= 0) return null
  if (!Number.isFinite(baseUsdInr) || baseUsdInr <= 0) return null
  if (!Number.isFinite(spread) || spread < 0) return null

  return { mode, customRate, baseUsdInr, spread }
}

export async function POST(request: NextRequest) {
  const { supabase, isAdmin } = await requireAdmin()
  if (!isAdmin) {
    return NextResponse.json({ error: 'Admin access required.' }, { status: 403 })
  }

  const settings = normalizeSettings(await request.json().catch(() => null))
  if (!settings) {
    return NextResponse.json({ error: 'Invalid rate settings.' }, { status: 400 })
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
    return NextResponse.json({ error: updateError.message }, { status: 500 })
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
    return NextResponse.json({ error: insertError.message }, { status: 500 })
  }

  return NextResponse.json({ settings: parseRateSettings(inserted.value) })
}
