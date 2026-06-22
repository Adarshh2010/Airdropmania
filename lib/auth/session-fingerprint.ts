type JwtPayload = {
  session_id?: unknown
}

function decodeJwtPayload(accessToken: string): JwtPayload | null {
  const payload = accessToken.split('.')[1]
  if (!payload) return null

  try {
    const normalized = payload.replace(/-/g, '+').replace(/_/g, '/')
    const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '=')
    return JSON.parse(atob(padded)) as JwtPayload
  } catch {
    return null
  }
}

/** Stable across Supabase access-token refreshes for the same auth session. */
export function sessionFingerprintSeed(accessToken: string) {
  const sessionId = decodeJwtPayload(accessToken)?.session_id
  return typeof sessionId === 'string' && sessionId.trim()
    ? `session:${sessionId.trim()}`
    : `token:${accessToken}`
}

export async function sha256SessionFingerprint(accessToken: string) {
  const encoded = new TextEncoder().encode(sessionFingerprintSeed(accessToken))
  const digest = await crypto.subtle.digest('SHA-256', encoded)
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('')
}
