'use client'

import { useCallback, useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { fetchProfile, upsertProfileFromAuth } from '@/lib/db/profiles'
import type { Profile } from '@/lib/db/types'
import { getInitials } from '@/lib/db/format'

export type DashboardUser = {
  id: string
  email: string
  name: string
  phone: string
  initials: string
  profile: Profile | null
  loading: boolean
  refresh: () => Promise<void>
}

export function useDashboardUser(): DashboardUser {
  const [state, setState] = useState<DashboardUser>({
    id: '',
    email: '',
    name: '',
    phone: '',
    initials: '',
    profile: null,
    loading: true,
    refresh: async () => {},
  })

  const load = useCallback(async () => {
    const supabase = createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      setState((prev) => ({
        ...prev,
        loading: false,
        refresh: load,
      }))
      return
    }

    const email = user.email ?? ''
    const metaName = (user.user_metadata?.full_name as string | undefined) ?? ''
    const metaPhone = (user.user_metadata?.phone as string | undefined) ?? ''

    let profile = await fetchProfile(user.id).catch(() => null)

    if (!profile) {
      profile = await upsertProfileFromAuth(
        user.id,
        email,
        metaName,
        metaPhone,
      ).catch(() => null)
    }

    const name = profile?.full_name?.trim() || metaName || email.split('@')[0]
    const phone = profile?.phone?.trim() || metaPhone || ''

    setState({
      id: user.id,
      email,
      name,
      phone,
      initials: getInitials(name, email),
      profile,
      loading: false,
      refresh: load,
    })
  }, [])

  useEffect(() => {
    load()

    const supabase = createClient()
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => {
      load()
    })

    return () => subscription.unsubscribe()
  }, [load])

  return state
}
