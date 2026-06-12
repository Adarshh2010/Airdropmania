import { createClient } from '@/lib/supabase/client'

const UPLOAD_TIMEOUT_MS = 8000

export async function uploadOrderProof(userId: string, file: File) {
  const supabase = createClient()
  const extension = file.name.split('.').pop() ?? 'jpg'
  const path = `${userId}/${Date.now()}.${extension}`

  const { data, error } = await supabase.storage
    .from('order-proofs')
    .upload(path, file, {
      cacheControl: '3600',
      upsert: false,
    })

  if (error) throw error

  const { data: publicUrl } = supabase.storage
    .from('order-proofs')
    .getPublicUrl(data.path)

  return publicUrl.publicUrl
}

export async function uploadUpiQr(userId: string, file: File) {
  const supabase = createClient()
  const extension = file.name.split('.').pop() ?? 'jpg'
  const path = `${userId}/upi-qr-${Date.now()}.${extension}`

  const { data, error } = await supabase.storage
    .from('payment-method-qrs')
    .upload(path, file, {
      cacheControl: '3600',
      upsert: true,
    })

  if (error) throw error

  const { data: publicUrl } = supabase.storage
    .from('payment-method-qrs')
    .getPublicUrl(data.path)

  return publicUrl.publicUrl
}

/** Upload with timeout so missing storage bucket cannot block checkout. */
export async function uploadKycDocument(userId: string, file: File) {
  const supabase = createClient()
  const extension = file.name.split('.').pop() ?? 'jpg'
  const path = `${userId}/kyc-${Date.now()}.${extension}`

  const { data, error } = await supabase.storage
    .from('kyc-documents')
    .upload(path, file, {
      cacheControl: '3600',
      upsert: true,
    })

  if (error) throw error
  return path
}

export async function uploadOrderProofSafe(userId: string, file: File) {
  try {
    return await Promise.race([
      uploadOrderProof(userId, file),
      new Promise<never>((_, reject) => {
        window.setTimeout(() => reject(new Error('upload_timeout')), UPLOAD_TIMEOUT_MS)
      }),
    ])
  } catch {
    return undefined
  }
}
