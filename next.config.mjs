import { execSync } from 'node:child_process'

function readClientBuildId() {
  if (process.env.NEXT_PUBLIC_CLIENT_BUILD_ID) return process.env.NEXT_PUBLIC_CLIENT_BUILD_ID
  if (process.env.VERCEL_URL) return process.env.VERCEL_URL
  if (process.env.VERCEL_DEPLOYMENT_ID) return process.env.VERCEL_DEPLOYMENT_ID
  if (process.env.VERCEL_GIT_COMMIT_SHA) return process.env.VERCEL_GIT_COMMIT_SHA

  try {
    return execSync('git rev-parse HEAD', { encoding: 'utf8' }).trim()
  } catch {
    return 'local-development'
  }
}

const clientBuildId = readClientBuildId()

/** @type {import('next').NextConfig} */
const nextConfig = {
  env: {
    NEXT_PUBLIC_CLIENT_BUILD_ID: clientBuildId,
  },
  typescript: {
    ignoreBuildErrors: true,
  },
  turbopack: {
    root: process.cwd(),
  },
  async headers() {
    return [
      {
        source: '/client-deployment.json',
        headers: [
          {
            key: 'Cache-Control',
            value: 'no-store, no-cache, must-revalidate',
          },
        ],
      },
      {
        source: '/(.*)',
        headers: [
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'X-Frame-Options',
            value: 'DENY',
          },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
          },
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=63072000; includeSubDomains; preload',
          },
          {
            key: 'Cross-Origin-Opener-Policy',
            value: 'same-origin-allow-popups',
          },
          {
            key: 'X-DNS-Prefetch-Control',
            value: 'on',
          },
        ],
      },
    ]
  },
  async redirects() {
    return [
      {
        source: '/support/telegram',
        destination: 'https://t.me/amotcxCS',
        permanent: false,
      },
      {
        source: '/support/whatsapp',
        destination: 'https://wa.me/919289835833?text=Hi%20AMOTCX%20Support%2C%20I%20need%20help%20with%20my%20account.',
        permanent: false,
      },
    ]
  },
}

export default nextConfig
