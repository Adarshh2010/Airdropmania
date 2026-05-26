'use client'

import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { fetchProfile } from '@/lib/db/profiles'
import type { Profile } from '@/lib/db/types'
import { getInitials } from '@/lib/db/format'

export function useAdminAccess() {
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [denied, setDenied] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setDenied(false)

    const supabase = createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      router.replace('/login?next=/admin')
      return
    }

    const row = await fetchProfile(user.id).catch(() => null)

    if (!row || row.role !== 'admin') {
      setDenied(true)
      setProfile(row)
      setLoading(false)
      return
    }

    setProfile(row)
    setLoading(false)
  }, [router])

  useEffect(() => {
    load()
  }, [load])

  const name =
    profile?.full_name?.trim() ||
    profile?.email?.split('@')[0] ||
    'Admin'

  return {
    loading,
    denied,
    profile,
    name,
    email: profile?.email ?? '',
    initials: getInitials(name, profile?.email ?? 'AD'),
    refresh: load,
  }
}
