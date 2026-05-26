import { createClient } from '@/lib/supabase/client'
import type { Profile } from '@/lib/db/types'

const PROFILE_COLUMNS =
  'id, email, full_name, phone, role, created_at, kyc_status, kyc_document_url, kyc_submitted_at, kyc_reviewed_at, kyc_rejection_reason'

const PROFILE_COLUMNS_BASE =
  'id, email, full_name, phone, role, created_at'

export async function fetchProfile(userId: string) {
  const supabase = createClient()
  const initial = await supabase
    .from('profiles')
    .select(PROFILE_COLUMNS)
    .eq('id', userId)
    .maybeSingle()
  let data = initial.data as Profile | null
  let error = initial.error

  if (error?.message?.includes('kyc_status')) {
    const fallback = await supabase
      .from('profiles')
      .select(PROFILE_COLUMNS_BASE)
      .eq('id', userId)
      .maybeSingle()
    data = fallback.data as Profile | null
    error = fallback.error
  }

  if (error) throw error
  return data as Profile | null
}

export async function upsertProfileFromAuth(
  userId: string,
  email: string,
  fullName?: string,
  phone?: string,
) {
  const supabase = createClient()
  const { data, error } = await supabase
    .from('profiles')
    .upsert(
      {
        id: userId,
        email,
        full_name: fullName ?? null,
        phone: phone ?? null,
      },
      { onConflict: 'id' },
    )
    .select(
      'id, email, full_name, phone, role, created_at, kyc_status, kyc_document_url, kyc_submitted_at, kyc_reviewed_at, kyc_rejection_reason',
    )
    .single()

  if (error) throw error
  return data as Profile
}

export async function updateProfile(
  userId: string,
  updates: { full_name?: string; phone?: string },
) {
  const supabase = createClient()
  const { data, error } = await supabase
    .from('profiles')
    .update(updates)
    .eq('id', userId)
    .select(
      'id, email, full_name, phone, role, created_at, kyc_status, kyc_document_url, kyc_submitted_at, kyc_reviewed_at, kyc_rejection_reason',
    )
    .single()

  if (error) throw error
  return data as Profile
}
