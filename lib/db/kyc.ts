import { createClient } from '@/lib/supabase/client'
import type { KycStatus, Profile } from '@/lib/db/types'

export const KYC_UNVERIFIED_DAILY_INR_LIMIT = 100_000
export const KYC_VERIFIED_DAILY_INR_LIMIT = 10_000_000

type DailyVolumeRow = {
  inr_amount: number | string | null
}

export type KycProfile = Pick<
  Profile,
  | 'kyc_status'
  | 'kyc_document_url'
  | 'kyc_submitted_at'
  | 'kyc_reviewed_at'
  | 'kyc_rejection_reason'
>

export async function fetchKycProfile(userId: string): Promise<KycProfile | null> {
  const supabase = createClient()
  const { data, error } = await supabase
    .from('profiles')
    .select(
      'kyc_status, kyc_document_url, kyc_submitted_at, kyc_reviewed_at, kyc_rejection_reason',
    )
    .eq('id', userId)
    .maybeSingle()

  if (error) {
    if (error.message?.includes('kyc_status')) return null
    throw error
  }
  return data as KycProfile | null
}

export async function submitKycDocument(userId: string, documentUrl: string) {
  const supabase = createClient()
  const { data, error } = await supabase
    .from('profiles')
    .update({
      kyc_status: 'pending',
      kyc_document_url: documentUrl,
      kyc_submitted_at: new Date().toISOString(),
      kyc_reviewed_at: null,
      kyc_rejection_reason: null,
    })
    .eq('id', userId)
    .select(
      'kyc_status, kyc_document_url, kyc_submitted_at, kyc_reviewed_at, kyc_rejection_reason',
    )
    .single()

  if (error) throw error
  return data as KycProfile
}

function startOfTodayUtc() {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  return d.toISOString()
}

/** Sum INR for today's non-rejected orders (includes pending pipeline). */
export async function fetchUserDailyInrVolume(userId: string) {
  const supabase = createClient()
  const { data, error } = await supabase
    .from('orders')
    .select('inr_amount')
    .eq('user_id', userId)
    .gte('created_at', startOfTodayUtc())
    .neq('status', 'rejected')

  if (error) throw error
  return ((data ?? []) as DailyVolumeRow[]).reduce(
    (sum: number, row: DailyVolumeRow) => sum + Number(row.inr_amount ?? 0),
    0,
  )
}

export function getDailyInrLimit(kycStatus: KycStatus | undefined) {
  return kycStatus === 'approved'
    ? KYC_VERIFIED_DAILY_INR_LIMIT
    : KYC_UNVERIFIED_DAILY_INR_LIMIT
}

export async function assertWithinDailyInrLimit(
  userId: string,
  additionalInr: number,
  kycStatus: KycStatus | undefined,
) {
  const limit = getDailyInrLimit(kycStatus)
  const used = await fetchUserDailyInrVolume(userId)
  const total = used + additionalInr

  if (total > limit) {
    const remaining = Math.max(0, limit - used)
    if (kycStatus !== 'approved') {
      throw new Error(
        `Daily limit is ₹${limit.toLocaleString('en-IN')} without KYC approval. Remaining today: ₹${remaining.toLocaleString('en-IN')}. Complete KYC to unlock higher limits.`,
      )
    }
    throw new Error(
      `Daily limit exceeded. Remaining today: ₹${remaining.toLocaleString('en-IN')}.`,
    )
  }
}

export type AdminKycUser = {
  id: string
  email: string
  full_name: string | null
  phone: string | null
  kyc_status: KycStatus
  kyc_document_url: string | null
  kyc_submitted_at: string | null
  kyc_reviewed_at: string | null
  kyc_rejection_reason: string | null
}

export async function fetchPendingKycUsers() {
  const supabase = createClient()
  const { data, error } = await supabase
    .from('profiles')
    .select(
      'id, email, full_name, phone, kyc_status, kyc_document_url, kyc_submitted_at, kyc_reviewed_at, kyc_rejection_reason',
    )
    .eq('kyc_status', 'pending')
    .order('kyc_submitted_at', { ascending: true })

  if (error) throw error
  return (data ?? []) as AdminKycUser[]
}

export async function reviewKyc(
  userId: string,
  decision: 'approved' | 'rejected',
  rejectionReason?: string,
) {
  const supabase = createClient()
  const { data, error } = await supabase
    .from('profiles')
    .update({
      kyc_status: decision,
      kyc_reviewed_at: new Date().toISOString(),
      kyc_rejection_reason:
        decision === 'rejected' ? (rejectionReason?.trim() || 'Rejected') : null,
    })
    .eq('id', userId)
    .select('id, kyc_status')
    .single()

  if (error) throw error
  return data
}

export async function getKycDocumentSignedUrl(storagePath: string, originalUrl?: string) {
  if (storagePath.startsWith('http')) return storagePath

  const response = await fetch(
    `/api/admin/kyc-document?path=${encodeURIComponent(storagePath)}`,
  )
  const data = (await response.json().catch(() => null)) as {
    signedUrl?: string
    error?: string
  } | null

  if (!response.ok || !data?.signedUrl) {
    if (originalUrl?.startsWith('http')) return originalUrl
    throw new Error(data?.error ?? 'Could not open KYC document.')
  }

  return data.signedUrl
}

/** Extract storage path from stored URL or path string. */
export function kycStoragePathFromUrl(url: string) {
  const decoded = decodeURIComponent(url)
  const marker = '/kyc-documents/'
  const idx = decoded.indexOf(marker)
  const path = idx >= 0 ? decoded.slice(idx + marker.length) : decoded
  return path
    .replace(/^kyc-documents\//, '')
    .split('?')[0]
    .replace(/^\/+/, '')
}
