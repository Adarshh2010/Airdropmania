'use client'

import {
  createElement,
  createContext,
  useCallback,
  useContext,
  useEffect,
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
const DASHBOARD_USER_CACHE_MS = 30_000

let dashboardUserCache:
  | {
      expiresAt: number
      user: DashboardUser
    }
  | null = null

function useDashboardUserLoader(): DashboardUser {
  const [state, setState] = useState<DashboardUser>({
    ...(dashboardUserCache && dashboardUserCache.expiresAt > Date.now()
      ? dashboardUserCache.user
      : initialDashboardUser),
  })
  const mountedRef = useRef(true)
  const loadingRef = useRef<Promise<void> | null>(null)

  const load = useCallback((options?: { force?: boolean }) => {
    if (!options?.force && dashboardUserCache?.expiresAt && dashboardUserCache.expiresAt > Date.now()) {
      if (mountedRef.current) {
        setState((prev) => ({
          ...prev,
          ...dashboardUserCache!.user,
          loading: false,
        }))
      }
      return Promise.resolve()
    }
  const load = useCallback(() => {
    if (loadingRef.current) return loadingRef.current

    const request = (async () => {
      const supabase = createClient()
      const {
        data: { user },
      } = await supabase.auth.getUser()

      if (!user) {
        if (mountedRef.current) {
          setState((prev) => ({
            ...prev,
            loading: false,
          }))
        }
        return
      }

    if (loadingRef.current) return loadingRef.current

    const request = (async () => {
      const supabase = createClient()
      const {
        data: { user },
      } = await supabase.auth.getUser()

      if (!user) {
        dashboardUserCache = null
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
        const nextUser = {
        setState({
          id: user.id,
          email,
          name,
          phone,
          initials: getInitials(name, email),
          profile,
          loading: false,
          refresh: initialDashboardUser.refresh,
        }
        dashboardUserCache = {
          user: nextUser,
          expiresAt: Date.now() + DASHBOARD_USER_CACHE_MS,
        }
        setState({
          ...nextUser,
          refresh: initialDashboardUser.refresh,
        })
      }
    })()

    loadingRef.current = request
    void request.finally(() => {
      if (loadingRef.current === request) loadingRef.current = null
    })
    return request
  }, [])

  useEffect(() => {
    mountedRef.current = true
    void load()

    const supabase = createClient()
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => {
      void load({ force: true })
    })

    return () => {
      mountedRef.current = false
      subscription.unsubscribe()
    }
  }, [load])

  return { ...state, refresh: () => load({ force: true }) }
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
