import { NextResponse } from 'next/server'
import {
  DEFAULT_RATE_SETTINGS,
  parseRateSettings,
  resolveRateFromSettings,
} from '@/lib/db/settings'
import { createOptionalServiceClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'

export async function GET() {
  const supabase = await createClient()
  const db = createOptionalServiceClient() ?? supabase

  const { data, error } = await db
    .from('platform_settings')
    .select('value, updated_at')
    .eq('key', 'exchange_rate')
    .maybeSingle()

  if (error) {
    return NextResponse.json(
      {
        settings: DEFAULT_RATE_SETTINGS,
        rate: resolveRateFromSettings(DEFAULT_RATE_SETTINGS),
        source: 'fallback',
      },
      { status: 200 },
    )
  }

  const settings = parseRateSettings(data?.value)

  return NextResponse.json(
    {
      settings,
      rate: resolveRateFromSettings(settings),
      updatedAt: data?.updated_at ?? null,
      source: data?.value ? 'platform_settings' : 'fallback',
    },
    {
      headers: {
        'Cache-Control': 'no-store, no-cache, must-revalidate',
      },
    },
  )
}
