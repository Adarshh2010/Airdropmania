export const REFERRAL_RATE_PER_TRANSACTION = 0.003
export const REFERRAL_MINIMUM_CLAIM_INR = 2000
export const REFERRAL_MINIMUM_CLAIM_USD_LABEL = '$22'
export const REFERRAL_BASE_URL = 'https://amotcx.com'
export const REFERRAL_STORAGE_KEY = 'amotcx-referral-code'

export function normalizeReferralCode(value: string | null | undefined) {
  const code = value?.trim().toUpperCase().replace(/[^A-Z0-9]/g, '') ?? ''
  return code.length >= 5 && code.length <= 16 ? code : ''
}
