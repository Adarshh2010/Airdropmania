import { createClient } from '@/lib/supabase/client'
import { appUrl } from '@/lib/domain'

export async function signInWithEmail(email: string, password: string) {
  const supabase = createClient()
  return supabase.auth.signInWithPassword({ email, password })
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
  return supabase.auth.signOut({ scope: 'global' })
}
