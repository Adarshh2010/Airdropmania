import { createClient } from '@/lib/supabase/client'
import { appUrl } from '@/lib/domain'
import { forgetWalletOverview } from '@/lib/db/wallet'
import { clearPanelCache } from '@/lib/panel-cache'

export function describeAuthError(error: unknown) {
  const message =
    error instanceof Error ? error.message.toLowerCase() : String(error || '').toLowerCase()

  if (
    message.includes('invalid login') ||
    message.includes('invalid credentials') ||
    message.includes('email not confirmed')
  ) {
    return 'Check your email and password, then try again.'
  }

  if (message.includes('already registered') || message.includes('already exists')) {
    return 'An account with this email already exists. Sign in instead.'
  }

  if (message.includes('password')) {
    return 'Choose a stronger password and try again.'
  }

  if (message.includes('rate limit') || message.includes('too many')) {
    return 'Too many attempts. Please wait a moment and try again.'
  }

  return 'We could not complete this request. Please try again.'
}

export async function signInWithEmail(email: string, password: string) {
  const supabase = createClient()
  return supabase.auth.signInWithPassword({ email, password })
}

export async function signInWithGoogle(redirectTo: string) {
  const supabase = createClient()
  return supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo,
    },
  })
}

export async function signUpWithEmail(
  email: string,
  password: string,
  metadata: { full_name: string; phone: string; referral_code?: string },
) {
  const supabase = createClient()
  return supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        full_name: metadata.full_name,
        phone: metadata.phone,
        referral_code: metadata.referral_code,
      },
    },
  })
}

export async function signOut() {
  const supabase = createClient()
  forgetWalletOverview()
  clearPanelCache()
  return supabase.auth.signOut()
}

export async function sendPasswordResetEmail(email: string) {
  const supabase = createClient()
  return supabase.auth.resetPasswordForEmail(email, {
    redirectTo: appUrl('/update-password'),
  })
}

export async function exchangePasswordResetCode(code: string) {
  const supabase = createClient()
  return supabase.auth.exchangeCodeForSession(code)
}

export async function updateCurrentUserPassword(password: string) {
  const supabase = createClient()
  return supabase.auth.updateUser({ password })
}

export async function signOutEverywhere() {
  const supabase = createClient()
  forgetWalletOverview()
  clearPanelCache()
  return supabase.auth.signOut({ scope: 'global' })
}
