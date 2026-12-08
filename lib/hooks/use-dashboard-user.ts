'use client'

import {
  createElement,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { createClient } from '@/lib/supabase/client'
import {
  fetchProfile,
  updateProfile,
  upsertProfileFromAuth,
} from '@/lib/db/profiles'
import type { Profile } from '@/lib/db/types'
import { getInitials } from '@/lib/db/format'
import { clearPanelCache, readPanelCache, writePanelCache } from '@/lib/panel-cache'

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

const initialDashboardUser: DashboardUser = {
  id: '',
  email: '',
  name: '',
  phone: '',
  initials: '',
  profile: null,
  loading: true,
  refresh: async () => {},
}

const DashboardUserContext = createContext<DashboardUser | null>(null)

function useDashboardUserLoader(): DashboardUser {
  const [state, setState] = useState<DashboardUser>({
    ...initialDashboardUser,
  })
  const mountedRef = useRef(true)
  const loadingRef = useRef<Promise<void> | null>(null)

  const load = useCallback(() => {
    if (loadingRef.current) return loadingRef.current

    const request = (async () => {
      const supabase = createClient()
      // Read the signed-in user from the local session (no network round
      // trip). The server verifies the session on every API call and RLS
      // protects every table, so this is only used to drive the UI.
      const {
        data: { session },
      } = await supabase.auth.getSession()
      const user = session?.user ?? null

      if (!user) {
        if (mountedRef.current) {
          setState((prev) => ({
            ...prev,
            loading: false,
          }))
        }
        return
      }

    const email = user.email ?? ''
    const metadataName = [
      user.user_metadata?.full_name,
      user.user_metadata?.name,
    ].find(
      (value): value is string =>
        typeof value === 'string' && value.trim().length > 0,
    )
    const isGoogleUser =
      user.app_metadata?.provider === 'google' ||
      user.identities?.some((identity) => identity.provider === 'google')
    const googleName = isGoogleUser ? metadataName?.trim().slice(0, 120) ?? '' : ''
    const signupName = metadataName?.trim().slice(0, 120) ?? ''
    const metaPhone = (user.user_metadata?.phone as string | undefined) ?? ''
    const emailFallback = email.split('@')[0]

    let profile = await fetchProfile(user.id).catch(() => null)

    if (!profile) {
      profile = await upsertProfileFromAuth(
        user.id,
        email,
        signupName,
        metaPhone,
      ).catch(() => null)
    }

    const storedFullName = profile?.full_name?.trim() ?? ''
    const shouldRepairGoogleName =
      profile &&
      !profile.display_name?.trim() &&
      googleName &&
      (!storedFullName || storedFullName === emailFallback)

    if (shouldRepairGoogleName) {
      profile = await updateProfile(user.id, { full_name: googleName }).catch(
        () => profile,
      )
    }

    const name =
      profile?.display_name?.trim() ||
      profile?.full_name?.trim() ||
      emailFallback
    const phone = profile?.phone?.trim() || metaPhone || ''

      if (mountedRef.current) {
        setState({
          id: user.id,
          email,
          name,
          phone,
          initials: getInitials(name, email),
          profile,
          loading: false,
          refresh: initialDashboardUser.refresh,
        })
      }
      writePanelCache(user.id, {
        user: { email, name, phone, initials: getInitials(name, email), profile },
      })
    })()

    loadingRef.current = request
    void request.finally(() => {
      if (loadingRef.current === request) loadingRef.current = null
    })
    return request
  }, [])

  // Returning user: show the last known profile before the first paint.
  useLayoutEffect(() => {
    const cached = readPanelCache()
    if (!cached?.user) return
    setState((prev) =>
      prev.id
        ? prev
        : {
            ...prev,
            id: cached.userId,
            email: cached.user!.email,
            name: cached.user!.name,
            phone: cached.user!.phone,
            initials: cached.user!.initials,
            profile: (cached.user!.profile as Profile | null) ?? null,
            loading: false,
          },
    )
  }, [])

  useEffect(() => {
    mountedRef.current = true
    void load()

    const supabase = createClient()
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') clearPanelCache()
      load()
    })

    return () => {
      mountedRef.current = false
      subscription.unsubscribe()
    }
  }, [load])

  return { ...state, refresh: load }
}

export function DashboardUserProvider({
  children,
}: {
  children: React.ReactNode
}) {
  const user = useDashboardUserLoader()

  return createElement(DashboardUserContext.Provider, { value: user }, children)
}

export function useDashboardUser(): DashboardUser {
  const context = useContext(DashboardUserContext)

  return context ?? initialDashboardUser
}
