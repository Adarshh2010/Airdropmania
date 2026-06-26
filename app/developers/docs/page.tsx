import type { Metadata } from 'next'
import { DeveloperDocsPlatform } from '@/components/developers/developer-docs-platform'

export const metadata: Metadata = {
  title: 'AMOTCX Developer Documentation | API, Webhooks, SDKs, Sandbox',
  description:
    'Integrate AMOTCX sandbox APIs for rates and quotes. Learn authentication, architecture, errors, webhook plans, SDK plans, security, and go-live requirements.',
  openGraph: {
    title: 'AMOTCX Developer Documentation',
    description:
      'Enterprise-grade API documentation for AMOTCX sandbox rates, quotes, authentication, webhook planning, SDK roadmap, and integration guides.',
    url: '/developers/docs',
    type: 'website',
  },
}

export default function DeveloperDocsPage() {
  return <DeveloperDocsPlatform />
}
