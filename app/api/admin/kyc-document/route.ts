import { NextResponse, type NextRequest } from 'next/server'
import { requireAdmin } from '@/lib/auth/admin'
import { createOptionalServiceClient } from '@/lib/supabase/admin'
import { getClientIp, jsonError, rateLimit } from '@/lib/security/api'

function normalizeStoragePath(value: string) {
  const decoded = decodeURIComponent(value)
  if (!decoded.startsWith('http')) {
    return decoded.replace(/^kyc-documents\//, '').replace(/^\/+/, '').split('?')[0]
  }

  const marker = '/kyc-documents/'
  const idx = decoded.indexOf(marker)
  if (idx < 0) return null
  return decoded.slice(idx + marker.length).split('?')[0].replace(/^\/+/, '')
}

function isSafeStoragePath(value: string | null): value is string {
  return Boolean(
    value &&
      value.length <= 512 &&
      !value.startsWith('http') &&
      !value.includes('..') &&
      !value.includes('//') &&
      /^[A-Za-z0-9/_ .@-]+$/.test(value),
  )
}

export async function GET(request: NextRequest) {
  const { supabase, isAdmin } = await requireAdmin()
  if (!isAdmin) {
    return jsonError('Admin access required.', 403)
  }

  const ipLimit = rateLimit('admin-kyc-document-ip', getClientIp(request), {
    limit: 120,
    windowMs: 60_000,
  })
  if (ipLimit) return ipLimit

  const rawStoragePath = request.nextUrl.searchParams.get('path')?.trim()
  if (!rawStoragePath) {
    return jsonError('Document path is required.', 400)
  }
  const storagePath = normalizeStoragePath(rawStoragePath)

  if (!isSafeStoragePath(storagePath)) {
    return jsonError('Invalid document path.', 400)
  }

  const db = createOptionalServiceClient() ?? supabase
  const { data, error } = await db.storage
    .from('kyc-documents')
    .createSignedUrl(storagePath, 3600)

  if (error || !data?.signedUrl) {
    const publicUrl = db.storage.from('kyc-documents').getPublicUrl(storagePath)
    if (publicUrl.data.publicUrl) {
      const publicResponse = await fetch(publicUrl.data.publicUrl, {
        method: 'HEAD',
        cache: 'no-store',
      }).catch(() => null)
      if (publicResponse?.ok) {
        return NextResponse.json({ signedUrl: publicUrl.data.publicUrl })
      }
    }

    return jsonError('Could not create document preview URL.', 500)
  }

  return NextResponse.json({ signedUrl: data.signedUrl })
}
