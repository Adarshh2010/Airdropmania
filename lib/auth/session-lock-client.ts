const encoder = new TextEncoder()

async function sha256Hex(value: string) {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(value))
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('')
}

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

  const sessionFingerprint = await sha256Hex(accessToken)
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
