import { NextResponse, type NextRequest } from 'next/server'
import { requireAdmin } from '@/lib/auth/admin'
import { createOptionalServiceClient } from '@/lib/supabase/admin'

function normalizeStoragePath(value: string) {
  const decoded = decodeURIComponent(value)
  if (!decoded.startsWith('http')) {
    return decoded.replace(/^kyc-documents\//, '').replace(/^\/+/, '').split('?')[0]
  }

  const marker = '/kyc-documents/'
  const idx = decoded.indexOf(marker)
  if (idx < 0) return decoded
  return decoded.slice(idx + marker.length).split('?')[0].replace(/^\/+/, '')
}

export async function GET(request: NextRequest) {
  const { supabase, isAdmin } = await requireAdmin()
  if (!isAdmin) {
    return NextResponse.json({ error: 'Admin access required.' }, { status: 403 })
  }

  const rawStoragePath = request.nextUrl.searchParams.get('path')?.trim()
  if (!rawStoragePath) {
    return NextResponse.json({ error: 'Document path is required.' }, { status: 400 })
  }
  const storagePath = normalizeStoragePath(rawStoragePath)

  if (storagePath.startsWith('http')) {
    return NextResponse.json({ signedUrl: storagePath })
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

    return NextResponse.json(
      { error: error?.message ?? 'Could not create document preview URL.' },
      { status: 500 },
    )
  }

  return NextResponse.json({ signedUrl: data.signedUrl })
}
