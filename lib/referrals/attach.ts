import type { SupabaseClient } from '@supabase/supabase-js'
import { normalizeReferralCode } from '@/lib/referrals/config'

export async function attachReferralCodeForUser(
  service: SupabaseClient,
  userId: string,
  referralCodeInput: string | null | undefined,
) {
  const referralCode = normalizeReferralCode(referralCodeInput)
  if (!referralCode) return false

  const { data: currentProfile, error: currentError } = await service
    .from('profiles')
    .select('id, referred_by')
    .eq('id', userId)
    .maybeSingle()

  if (currentError) throw currentError
  if (!currentProfile || currentProfile.referred_by) return false

  const { data: referrer, error: referrerError } = await service
    .from('profiles')
    .select('id')
    .eq('referral_code', referralCode)
    .maybeSingle()

  if (referrerError) throw referrerError
  if (!referrer || referrer.id === userId) return false

  const { error: updateError } = await service
    .from('profiles')
    .update({ referred_by: referrer.id, updated_at: new Date().toISOString() })
    .eq('id', userId)
    .is('referred_by', null)

  if (updateError) throw updateError

  const { count } = await service
    .from('profiles')
    .select('id', { count: 'exact', head: true })
    .eq('referred_by', referrer.id)

  await service
    .from('profiles')
    .update({ total_referrals: count ?? 0, updated_at: new Date().toISOString() })
    .eq('id', referrer.id)

  return true
}
