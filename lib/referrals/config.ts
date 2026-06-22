export const REFERRAL_RATE_PER_TRANSACTION = 0.003
export const REFERRAL_MINIMUM_CLAIM_USD = 22
export const REFERRAL_MINIMUM_CLAIM_USD_LABEL = '$22'
export const REFERRAL_BASE_URL = 'https://amotcx.com'
export const REFERRAL_STORAGE_KEY = 'amotcx-referral-code'
export const REFERRAL_COOKIE_NAME = 'amotcx_referral_code'

export function normalizeReferralCode(value: string | null | undefined) {
  const code = value?.trim().toUpperCase().replace(/[^A-Z0-9]/g, '') ?? ''
  return code.length >= 5 && code.length <= 16 ? code : ''
}

export function readReferralCookie() {
  if (typeof document === 'undefined') return ''

  const match = document.cookie
    .split('; ')
    .find((cookie) => cookie.startsWith(`${REFERRAL_COOKIE_NAME}=`))

  return normalizeReferralCode(
    match ? decodeURIComponent(match.split('=').slice(1).join('=')) : '',
  )
}

export function writeReferralCookie(code: string) {
  if (typeof document === 'undefined') return

  const normalized = normalizeReferralCode(code)
  if (!normalized) return

  const maxAge = 60 * 60 * 24 * 30
  const secure = window.location.protocol === 'https:' ? '; Secure' : ''
  const host = window.location.hostname
  const domain =
    host === 'amotcx.com' || host === 'www.amotcx.com' || host === 'app.amotcx.com'
      ? '; Domain=.amotcx.com'
      : ''

  document.cookie = `${REFERRAL_COOKIE_NAME}=${encodeURIComponent(
    normalized,
  )}; Path=/; Max-Age=${maxAge}; SameSite=Lax${secure}${domain}`
}

export function clearReferralCookie() {
  if (typeof document === 'undefined') return

  const secure = window.location.protocol === 'https:' ? '; Secure' : ''
  const host = window.location.hostname
  const domain =
    host === 'amotcx.com' || host === 'www.amotcx.com' || host === 'app.amotcx.com'
      ? '; Domain=.amotcx.com'
      : ''

  document.cookie = `${REFERRAL_COOKIE_NAME}=; Path=/; Max-Age=0; SameSite=Lax${secure}${domain}`
}

export function prepareReferralForOAuth() {
  if (typeof window === 'undefined') return ''

  const code =
    normalizeReferralCode(window.localStorage.getItem(REFERRAL_STORAGE_KEY)) ||
    readReferralCookie()

  if (!code) return ''

  writeReferralCookie(code)
  window.localStorage.removeItem(REFERRAL_STORAGE_KEY)
  return code
}
