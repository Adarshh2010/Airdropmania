export const PASSWORD_RECOVERY_COOKIE = 'amotcx_password_recovery'

export const passwordRecoveryCookieOptions = {
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: process.env.NODE_ENV === 'production',
  path: '/',
  maxAge: 10 * 60,
}
