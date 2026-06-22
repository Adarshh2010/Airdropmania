import { sha256SessionFingerprint } from '@/lib/auth/session-fingerprint'

function collectDeviceInfo() {
  if (typeof window === 'undefined') return {}

  return {
    platform: navigator.platform,
    language: navigator.language,
    userAgent: navigator.userAgent,
    screen: {
      width: window.screen.width,
      height: window.screen.height,
      pixelRatio: window.devicePixelRatio,
    },
  }
}

export async function activateCurrentAuthSession(accessToken?: string | null) {
  if (!accessToken) {
    throw new Error('Session token is missing.')
  }

  const sessionFingerprint = await sha256SessionFingerprint(accessToken)
  const response = await fetch('/api/auth/session/activate', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      sessionFingerprint,
      deviceInfo: collectDeviceInfo(),
    }),
  })

  if (!response.ok) {
    const data = (await response.json().catch(() => null)) as { error?: string } | null
    throw new Error(data?.error ?? 'Could not secure this session.')
  }
}
