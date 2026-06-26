'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import type React from 'react'
import Link from 'next/link'
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpenText,
  CheckCircle2,
  ChevronRight,
  Clock3,
  Code2,
  Copy,
  FileCode2,
  GitBranch,
  Globe2,
  KeyRound,
  Layers3,
  LifeBuoy,
  LockKeyhole,
  Network,
  Rocket,
  Search,
  ServerCog,
  ShieldCheck,
  Sparkles,
  TerminalSquare,
  Wallet,
  Webhook,
} from 'lucide-react'
import { Navbar } from '@/components/navbar'
import { Footer } from '@/components/footer'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'

const apiBase =
  process.env.NEXT_PUBLIC_DEVELOPER_API_BASE_URL ||
  'https://app.amotcx.com/api/developers'

type SectionKey =
  | 'start'
  | 'architecture'
  | 'authentication'
  | 'concepts'
  | 'api'
  | 'errors'
  | 'webhooks'
  | 'sdks'
  | 'guides'
  | 'security'
  | 'sandbox'
  | 'faq'
  | 'changelog'
  | 'status'

type Language = 'cURL' | 'Node.js' | 'Python' | 'PHP' | 'Go' | 'TypeScript'

const languages: Language[] = ['cURL', 'Node.js', 'Python', 'PHP', 'Go', 'TypeScript']

const nav: Array<{ id: SectionKey; title: string; kicker: string }> = [
  { id: 'start', title: 'Getting Started', kicker: 'What AMOTCX does' },
  { id: 'architecture', title: 'Architecture', kicker: 'System model' },
  { id: 'authentication', title: 'Authentication', kicker: 'Keys and headers' },
  { id: 'concepts', title: 'Core Concepts', kicker: 'Objects and flows' },
  { id: 'api', title: 'API Reference', kicker: 'Rates and quotes' },
  { id: 'errors', title: 'Error Handling', kicker: 'Codes and fixes' },
  { id: 'webhooks', title: 'Webhooks', kicker: 'Coming soon' },
  { id: 'sdks', title: 'SDKs', kicker: 'Planned libraries' },
  { id: 'guides', title: 'Tutorials', kicker: 'Integration guides' },
  { id: 'security', title: 'Security', kicker: 'Production controls' },
  { id: 'sandbox', title: 'Sandbox', kicker: 'Testing environment' },
  { id: 'faq', title: 'FAQ', kicker: '50 answers' },
  { id: 'changelog', title: 'Changelog', kicker: 'Version history' },
  { id: 'status', title: 'Status', kicker: 'Current support' },
]

const errors = [
  ['authentication_error', '401', 'The API key is missing, malformed, revoked, or not a valid sandbox key.', 'Send `Authorization: Bearer <sandbox_key>` from your server. Rotate the key if it was exposed.'],
  ['configuration_error', '503', 'AMOTCX developer authentication is temporarily unavailable.', 'Retry later. If this continues, contact AMOTCX with the request ID.'],
  ['invalid_request', '400', 'The request body is not valid JSON or required fields are missing.', 'Send `Content-Type: application/json` and validate the request before sending.'],
  ['unsupported_asset_network', '400', 'The asset and network combination is not supported by the sandbox quote API.', 'Use USDT on trc20, bep20, erc20, or sol. Use USDC on base.'],
  ['invalid_payout_method', '400', 'The payout method is not supported.', 'Use `BANK` or `UPI`.'],
  ['invalid_amount', '400', 'The amount is zero, negative, not a number, or above the sandbox maximum.', 'Use a numeric amount greater than 0 and no more than 1,000,000.'],
  ['rate_limit_exceeded', '429', 'The key or IP has sent too many requests in the current window.', 'Back off, respect `Retry-After`, and add client-side retry jitter.'],
] as const

const faqs = [
  {
    question: 'How do I create my first sandbox quote?',
    answer: 'Generate a sandbox key in the Developer Portal, call GET /rates to confirm authentication, then POST /quotes with asset, network, amount, and payoutMethod.',
  },
  {
    question: 'Which external APIs are live today?',
    answer: 'The public external developer contract currently includes GET /rates and POST /quotes under /api/developers. Other /api/developers routes power the first-party portal UI.',
  },
  {
    question: 'Are production settlement APIs live?',
    answer: 'No public production settlement API is documented as live. Production access is approval-gated, and live order/deposit/settlement APIs are marked Coming Soon.',
  },
  {
    question: 'What is the sandbox base URL?',
    answer: `Use ${apiBase}. The app can override this with NEXT_PUBLIC_DEVELOPER_API_BASE_URL, but production docs default to the app.amotcx.com developer API path.`,
  },
  {
    question: 'How do I create a sandbox API key?',
    answer: 'Open the Developer Portal while signed in, create or initialize a workspace, then generate a sandbox key. The raw secret is shown once.',
  },
  {
    question: 'Can I use API keys in browser JavaScript?',
    answer: 'No. API keys are bearer secrets and must stay on your backend. Browser, mobile, and desktop clients should call your server instead.',
  },
  {
    question: 'How do I rotate an API key?',
    answer: 'Use the Developer Portal key rotation action. Rotation replaces the stored secret hash and returns the new raw secret once.',
  },
  {
    question: 'What happens when I revoke a key?',
    answer: 'A revoked key can no longer authenticate. Requests with that secret return authentication_error.',
  },
  {
    question: 'What networks are supported for USDT quotes?',
    answer: 'USDT quotes support trc20, bep20, erc20, and sol in the current sandbox quote implementation.',
  },
  {
    question: 'Why is Base listed as USDC only?',
    answer: 'The current sandbox asset-network map lists USDC on base. USDT on Base is not part of the developer quote contract shown by GET /rates.',
  },
  {
    question: 'How long is a sandbox quote valid?',
    answer: 'The Quotes API returns expiresAt five minutes after creation. The quote is non-binding and does not reserve funds.',
  },
  {
    question: 'Does a sandbox quote reserve funds?',
    answer: 'No. The response includes binding: false and the disclaimer says no funds are reserved or moved.',
  },
  {
    question: 'Does the Quotes API create an order?',
    answer: 'No. POST /quotes returns a quote_sandbox_* identifier only. It does not create an order or touch settlement tables.',
  },
  {
    question: 'How do deposits work in the product wallet?',
    answer: 'Deposits are part of the AMOTCX app wallet experience, not the external developer API contract. Partner deposit APIs are not documented as live.',
  },
  {
    question: 'Are deposit APIs available to partners today?',
    answer: 'No public partner deposit API is documented as live in this portal. Deposit lifecycle docs are included as architecture context only.',
  },
  {
    question: 'How are webhooks delivered?',
    answer: 'Webhook endpoint management exists in the portal, but outbound webhook delivery is not documented as live for external production integrations.',
  },
  {
    question: 'Are webhooks live in production?',
    answer: 'Not as a documented external production delivery contract. Webhook sections are clearly marked Coming Soon where delivery semantics are planned.',
  },
  {
    question: 'What webhook events are planned?',
    answer: 'The codebase defines sandbox.created, sandbox.deposit_detected, sandbox.processing, sandbox.completed, and sandbox.failed event names for sandbox simulation context.',
  },
  {
    question: 'How should I verify webhook signatures?',
    answer: 'Signature verification is planned. Do not rely on webhook signature examples until AMOTCX publishes the live delivery contract.',
  },
  {
    question: 'How do I test webhooks locally?',
    answer: 'Today you can configure webhook endpoints in the portal. Full local delivery testing instructions are Coming Soon with outbound webhook delivery.',
  },
  {
    question: 'How do I retry failed requests?',
    answer: 'Retry GET /rates and POST /quotes with exponential backoff and jitter. Respect Retry-After when the response is 429.',
  },
  {
    question: 'What is the request ID used for?',
    answer: 'Every developer API response includes requestId and X-Request-Id. Store it in logs so AMOTCX can trace support issues.',
  },
  {
    question: 'How do I handle 429 responses?',
    answer: 'Stop sending requests for the window, respect Retry-After: 60 when present, then retry with jitter.',
  },
  {
    question: 'What timeout should my server use?',
    answer: 'Use a practical server timeout such as 10 seconds for sandbox calls and make retries bounded. Do not retry indefinitely.',
  },
  {
    question: 'Should I implement idempotency keys?',
    answer: 'For current Rates and Quotes calls, idempotency keys are not required because they do not mutate financial state. They are recommended for future order APIs.',
  },
  {
    question: 'Are idempotency keys supported today?',
    answer: 'No public idempotency-key header is documented for the current external Rates and Quotes APIs.',
  },
  {
    question: 'How do I move from sandbox to production?',
    answer: 'Submit a production access request in the Developer Portal with use case, website, compliance contact, and expected monthly volume.',
  },
  {
    question: 'What does production review require?',
    answer: 'The portal collects company/workspace details, website, support contact, use case, expected monthly volume, and compliance contact.',
  },
  {
    question: 'Can I whitelist IP addresses?',
    answer: 'IP whitelisting is not documented as live. Treat it as a future production security control until AMOTCX enables it.',
  },
  {
    question: 'Is IP whitelisting live today?',
    answer: 'No. The current code uses rate limits and API-key authentication for developer endpoints.',
  },
  {
    question: 'What SDKs are available?',
    answer: 'No official SDK package is documented as released. Use the cURL, Node.js, Python, PHP, Go, or TypeScript examples directly today.',
  },
  {
    question: 'When will Node.js SDK be available?',
    answer: 'The Node.js SDK section is a planned documentation placeholder. No release date is stated in the current docs.',
  },
  {
    question: 'Can I integrate from Python today?',
    answer: 'Yes. Use HTTPS requests from your backend with the Authorization header. The docs include a requests example.',
  },
  {
    question: 'Can I integrate from PHP today?',
    answer: 'Yes. Use server-side cURL or stream requests with the Authorization header. Do not expose the key to a browser.',
  },
  {
    question: 'Can I integrate from Go today?',
    answer: 'Yes. Use net/http with a backend-held sandbox key and bounded timeouts.',
  },
  {
    question: 'What is the rate source in sandbox?',
    answer: 'GET /rates returns source: sandbox_fixed and rate: 98.7 from the current developer constants.',
  },
  {
    question: 'Is the sandbox rate live market data?',
    answer: 'No. The response disclaimer states it is a sandbox rate for integration testing and not a live settlement quote.',
  },
  {
    question: 'Can I reset sandbox data?',
    answer: 'The portal includes sandbox simulation tooling, but this docs page does not document a public external reset API.',
  },
  {
    question: 'Can I simulate failed orders?',
    answer: 'The first-party portal has sandbox run status simulation concepts. Public external order simulation APIs are not part of the live Rates/Quotes contract.',
  },
  {
    question: 'Can Telegram bots use AMOTCX APIs?',
    answer: 'Yes, from the bot server only. The bot must never send AMOTCX API keys to Telegram clients or user devices.',
  },
  {
    question: 'Can brokers use AMOTCX APIs?',
    answer: 'Yes, brokers can use sandbox Rates and Quotes to model INR estimates. Live settlement flows require production approval.',
  },
  {
    question: 'Can merchants use AMOTCX APIs?',
    answer: 'Merchants can use sandbox quote estimates today. Live merchant settlement APIs are not documented as generally available.',
  },
  {
    question: 'Can exchanges use AMOTCX APIs?',
    answer: 'Exchanges can integrate the sandbox endpoints for testing. Production access requires AMOTCX review and approval.',
  },
  {
    question: 'What security practices are required?',
    answer: 'Keep keys server-side, rotate exposed keys, avoid logging secrets, store request IDs, and apply bounded retries.',
  },
  {
    question: 'Can I log request bodies?',
    answer: 'For Rates and Quotes, log only what you need for debugging. Never log bearer keys or future sensitive payout/customer data.',
  },
  {
    question: 'Can I store customer payout details?',
    answer: 'The current external Rates and Quotes APIs do not require customer payout details. Future production integrations should store only what compliance and operations require.',
  },
  {
    question: 'What response format do errors use?',
    answer: 'Errors return an error object with code and message, plus requestId. Some 429 responses include Retry-After.',
  },
  {
    question: 'What currencies are returned?',
    answer: 'Rates uses baseCurrency USD and quoteCurrency INR. Quotes returns receiveCurrency INR.',
  },
  {
    question: 'How do I contact support with an API issue?',
    answer: 'Send the endpoint, timestamp, environment, HTTP status, and requestId. Do not send raw API keys.',
  },
  {
    question: 'How do I know if the API is healthy?',
    answer: 'Call GET /rates with a valid sandbox key. A 200 response with requestId confirms sandbox authentication and API availability.',
  },
]

const rateSamples: Record<Language, string> = {
  cURL: `curl --fail-with-body "${apiBase}/rates" \\
  -H "Authorization: Bearer $AMOTCX_API_KEY"`,
  'Node.js': `const response = await fetch("${apiBase}/rates", {
  headers: {
    Authorization: \`Bearer \${process.env.AMOTCX_API_KEY}\`,
  },
})

const payload = await response.json()
if (!response.ok) {
  throw new Error(payload.error?.message ?? "AMOTCX request failed")
}

console.log(payload.data.rate)`,
  Python: `import os
import requests

response = requests.get(
    "${apiBase}/rates",
    headers={"Authorization": f"Bearer {os.environ['AMOTCX_API_KEY']}"},
    timeout=10,
)
response.raise_for_status()
print(response.json()["data"]["rate"])`,
  PHP: `<?php
$ch = curl_init('${apiBase}/rates');
curl_setopt_array($ch, [
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_TIMEOUT => 10,
    CURLOPT_HTTPHEADER => [
        'Authorization: Bearer ' . getenv('AMOTCX_API_KEY'),
    ],
]);
$body = curl_exec($ch);
if ($body === false || curl_getinfo($ch, CURLINFO_RESPONSE_CODE) >= 400) {
    throw new RuntimeException('AMOTCX request failed');
}
$payload = json_decode($body, true, flags: JSON_THROW_ON_ERROR);`,
  Go: `req, err := http.NewRequest("GET", "${apiBase}/rates", nil)
if err != nil { return err }
req.Header.Set("Authorization", "Bearer "+os.Getenv("AMOTCX_API_KEY"))

client := &http.Client{Timeout: 10 * time.Second}
res, err := client.Do(req)
if err != nil { return err }
defer res.Body.Close()
if res.StatusCode >= 400 { return fmt.Errorf("amotcx status %d", res.StatusCode) }`,
  TypeScript: `type RatesResponse = {
  data: {
    environment: "sandbox"
    rate: number
    ratePair: "USD_INR"
    supportedAssets: Array<{ asset: string; networks: string[] }>
  }
  requestId: string
}

export async function getAmotcxRates(): Promise<RatesResponse> {
  const response = await fetch("${apiBase}/rates", {
    headers: { Authorization: \`Bearer \${process.env.AMOTCX_API_KEY}\` },
  })
  const payload = await response.json()
  if (!response.ok) throw new Error(payload.error?.message)
  return payload
}`,
}

const quoteSamples: Record<Language, string> = {
  cURL: `curl --fail-with-body -X POST "${apiBase}/quotes" \\
  -H "Authorization: Bearer $AMOTCX_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"asset":"USDT","network":"trc20","amount":1000,"payoutMethod":"BANK"}'`,
  'Node.js': `const response = await fetch("${apiBase}/quotes", {
  method: "POST",
  headers: {
    Authorization: \`Bearer \${process.env.AMOTCX_API_KEY}\`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    asset: "USDT",
    network: "trc20",
    amount: 1000,
    payoutMethod: "BANK",
  }),
})

const quote = await response.json()
if (!response.ok) throw new Error(quote.error?.message ?? "Quote failed")`,
  Python: `response = requests.post(
    "${apiBase}/quotes",
    headers={"Authorization": f"Bearer {os.environ['AMOTCX_API_KEY']}"},
    json={"asset": "USDT", "network": "trc20", "amount": 1000, "payoutMethod": "BANK"},
    timeout=10,
)
response.raise_for_status()
quote = response.json()["data"]`,
  PHP: `<?php
$payload = json_encode([
    'asset' => 'USDT',
    'network' => 'trc20',
    'amount' => 1000,
    'payoutMethod' => 'BANK',
], JSON_THROW_ON_ERROR);

$ch = curl_init('${apiBase}/quotes');
curl_setopt_array($ch, [
    CURLOPT_POST => true,
    CURLOPT_POSTFIELDS => $payload,
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_HTTPHEADER => [
        'Authorization: Bearer ' . getenv('AMOTCX_API_KEY'),
        'Content-Type: application/json',
    ],
]);`,
  Go: `body := strings.NewReader(\`{"asset":"USDT","network":"trc20","amount":1000,"payoutMethod":"BANK"}\`)
req, err := http.NewRequest("POST", "${apiBase}/quotes", body)
if err != nil { return err }
req.Header.Set("Authorization", "Bearer "+os.Getenv("AMOTCX_API_KEY"))
req.Header.Set("Content-Type", "application/json")`,
  TypeScript: `type QuoteRequest = {
  asset: "USDT" | "USDC"
  network: "trc20" | "bep20" | "erc20" | "sol" | "base"
  amount: number
  payoutMethod: "BANK" | "UPI"
}

export async function createQuote(input: QuoteRequest) {
  const response = await fetch("${apiBase}/quotes", {
    method: "POST",
    headers: {
      Authorization: \`Bearer \${process.env.AMOTCX_API_KEY}\`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(input),
  })
  const payload = await response.json()
  if (!response.ok) throw new Error(payload.error?.message)
  return payload.data
}`,
}

function highlight(text: string, query: string) {
  const trimmed = query.trim()
  if (!trimmed) return text
  const parts = text.split(new RegExp(`(${trimmed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'ig'))
  return parts.map((part, index) =>
    part.toLowerCase() === trimmed.toLowerCase() ? (
      <mark key={index} className="rounded bg-amber-300/40 px-0.5 text-inherit">
        {part}
      </mark>
    ) : (
      part
    ),
  )
}

function CodeBlock({ code, label = 'Example' }: { code: string; label?: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <div className="group overflow-hidden rounded-2xl border border-white/10 bg-[#071019] shadow-[0_28px_90px_-70px_rgba(0,0,0,0.85)]">
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-2">
        <span className="text-xs font-bold uppercase tracking-[0.14em] text-white/45">{label}</span>
        <button
          type="button"
          onClick={async () => {
            await navigator.clipboard.writeText(code)
            setCopied(true)
            window.setTimeout(() => setCopied(false), 1200)
          }}
          className="inline-flex items-center gap-1.5 rounded-lg bg-white/8 px-2.5 py-1.5 text-xs font-bold text-white/70 hover:bg-white/12 hover:text-white"
          aria-label={`Copy ${label}`}
        >
          <Copy className="h-3.5 w-3.5" />
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre className="max-w-full overflow-x-auto p-4 text-xs leading-6 text-slate-200 sm:text-sm sm:leading-7">
        <code>{code}</code>
      </pre>
    </div>
  )
}

function CodeTabs({ samples }: { samples: Record<Language, string> }) {
  const [language, setLanguage] = useState<Language>('cURL')
  return (
    <div>
      <div className="mb-3 flex gap-2 overflow-x-auto pb-1">
        {languages.map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setLanguage(item)}
            className={cn(
              'shrink-0 rounded-full px-3 py-2 text-xs font-bold transition',
              language === item
                ? 'bg-sidebar-primary text-sidebar-primary-foreground'
                : 'bg-secondary text-muted-foreground hover:text-foreground',
            )}
          >
            {item}
          </button>
        ))}
      </div>
      <CodeBlock code={samples[language]} label={language} />
    </div>
  )
}

function DocSection({
  id,
  title,
  eyebrow,
  children,
}: {
  id: SectionKey
  title: string
  eyebrow: string
  children: React.ReactNode
}) {
  return (
    <section
      id={id}
      className="scroll-mt-28 rounded-[1.35rem] border border-border/75 bg-background/94 p-5 shadow-[0_18px_70px_-58px_rgba(15,23,42,0.35)] sm:p-7"
    >
      <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-sidebar-primary">{eyebrow}</p>
      <h2 className="mt-2 font-display text-2xl font-semibold tracking-[-0.035em] text-foreground sm:text-3xl">
        {title}
      </h2>
      <div className="mt-5 space-y-5 text-sm leading-7 text-muted-foreground sm:text-base">{children}</div>
    </section>
  )
}

function InfoGrid({ items }: { items: Array<[React.ElementType, string, string, string?]> }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {items.map(([Icon, title, text, badge]) => (
        <div key={title} className="rounded-2xl border border-border/65 bg-secondary/28 p-4">
          <div className="flex items-center justify-between gap-3">
            <Icon className="h-5 w-5 text-sidebar-primary" />
            {badge && <span className="rounded-full bg-amber-500/10 px-2 py-1 text-[10px] font-bold uppercase text-amber-700 dark:text-amber-200">{badge}</span>}
          </div>
          <p className="mt-3 font-bold text-foreground">{title}</p>
          <p className="mt-1 text-sm leading-6">{text}</p>
        </div>
      ))}
    </div>
  )
}

export function DeveloperDocsPlatform() {
  const [query, setQuery] = useState('')
  const searchRef = useRef<HTMLInputElement>(null)
  const visibleNav = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return nav
    return nav.filter((item) => `${item.title} ${item.kicker}`.toLowerCase().includes(q))
  }, [query])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        searchRef.current?.focus()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const readingMinutes = 28

  return (
    <main className="editorial-shell min-h-screen bg-background text-foreground">
      <Navbar />

      <section className="relative overflow-hidden border-b border-border/70 px-4 pb-14 pt-28 sm:px-6 lg:px-8 lg:pt-34">
        <div className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgba(148,163,184,0.08),transparent_64%)]" />
        <div className="mx-auto max-w-7xl">
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <Link href="/developers" className="font-semibold hover:text-foreground">Developers</Link>
            <ChevronRight className="h-4 w-4" />
            <span>Documentation</span>
          </div>
          <div className="mt-7 grid gap-8 lg:grid-cols-[1fr_420px] lg:items-end">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-border/80 bg-background/78 px-3 py-1.5 text-xs font-bold uppercase tracking-[0.14em] text-muted-foreground shadow-sm">
                <BookOpenText className="h-4 w-4 text-sidebar-primary" />
                AMOTCX API Docs
              </div>
              <h1 className="mt-6 max-w-4xl font-display text-4xl font-semibold tracking-[-0.052em] sm:text-6xl">
                Model INR settlement flows with AMOTCX sandbox APIs.
              </h1>
              <p className="mt-5 max-w-2xl text-lg leading-8 text-muted-foreground">
                A practical integration manual for sandbox API keys, rates, quotes, architecture, errors, security, webhook planning, and production review readiness.
              </p>
              <div className="mt-6 flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
                <span className="inline-flex items-center gap-2 rounded-full bg-secondary px-3 py-1.5 font-semibold"><Clock3 className="h-4 w-4" />{readingMinutes} min read</span>
                <span className="inline-flex items-center gap-2 rounded-full bg-emerald-500/10 px-3 py-1.5 font-semibold text-emerald-700 dark:text-emerald-200"><CheckCircle2 className="h-4 w-4" />Sandbox APIs live</span>
              </div>
            </div>
            <div className="rounded-[1.5rem] border border-white/10 bg-[#071019] p-5 text-white shadow-[0_36px_120px_-82px_rgba(0,0,0,0.88)]">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-cyan-200/74">Current API surface</p>
              <div className="mt-5 grid gap-2">
                {[
                  ['GET', '/rates', 'Live sandbox endpoint'],
                  ['POST', '/quotes', 'Live sandbox endpoint'],
                  ['POST', '/orders', 'Coming Soon'],
                ].map(([method, path, text]) => (
                  <div key={path} className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.06] p-3">
                    <span className="w-16 rounded-lg bg-white/10 px-2 py-1 text-center text-xs font-extrabold text-cyan-100">{method}</span>
                    <div className="min-w-0">
                      <code className="text-sm font-bold text-white">{path}</code>
                      <p className="truncate text-xs text-white/52">{text}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="px-4 py-10 sm:px-6 lg:px-8">
        <div className="mx-auto grid max-w-7xl gap-8 lg:grid-cols-[290px_1fr]">
          <aside className="hidden lg:block">
            <div className="sticky top-28 rounded-[1.35rem] border border-border/70 bg-secondary/25 p-4 shadow-sm">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  ref={searchRef}
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search docs..."
                  className="rounded-xl pl-9 pr-14"
                  aria-label="Search documentation"
                />
                <kbd className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md bg-background px-1.5 py-1 text-[10px] font-bold text-muted-foreground ring-1 ring-border">⌘K</kbd>
              </div>
              <nav className="mt-3 space-y-1" aria-label="Documentation navigation">
                {visibleNav.map((item) => (
                  <a key={item.id} href={`#${item.id}`} className="block rounded-xl px-3 py-2 text-sm transition hover:bg-background">
                    <span className="font-bold text-foreground">{highlight(item.title, query)}</span>
                    <span className="mt-0.5 block text-xs text-muted-foreground">{highlight(item.kicker, query)}</span>
                  </a>
                ))}
              </nav>
            </div>
          </aside>

          <div className="min-w-0 space-y-5">
            <div className="rounded-2xl border border-border/70 bg-secondary/25 p-3 lg:hidden">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input ref={searchRef} value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search docs..." className="h-11 rounded-xl pl-9" />
              </div>
              <nav className="mt-3 flex gap-2 overflow-x-auto pb-1" aria-label="Documentation sections">
                {visibleNav.map((item) => <a key={item.id} href={`#${item.id}`} className="shrink-0 rounded-full bg-background px-3 py-2 text-xs font-bold text-muted-foreground ring-1 ring-border">{item.title}</a>)}
              </nav>
            </div>

            <DocSection id="start" eyebrow="Getting Started" title="Start with the sandbox">
              <p>AMOTCX is an INR settlement platform for stablecoin workflows. The public developer API currently exposes sandbox rates and quotes so partners can build integrations before production settlement APIs are enabled.</p>
              <InfoGrid items={[
                [Rocket, 'Use cases', 'Wallets, brokers, OTC desks, Telegram bots, fintech products, and merchant tools can model USDT/USDC to INR settlement flows.'],
                [ServerCog, 'Integration flow', 'Create a workspace, generate a sandbox key, call Rates, create Quotes, handle errors, then request production access.'],
                [Globe2, 'Sandbox vs production', 'Sandbox is live for Rates and Quotes only. Production keys and settlement APIs require AMOTCX approval.', 'important'],
                [CheckCircle2, 'Go-live checklist', 'Backend-only keys, retry handling, request IDs, compliance contact, support email, and reviewed payout UX.'],
              ]} />
            </DocSection>

            <DocSection id="architecture" eyebrow="Architecture" title="How an integration fits together">
              <div className="grid gap-3 md:grid-cols-4">
                {['Your backend', 'AMOTCX API', 'Sandbox engine', 'Your product UI'].map((item, index) => (
                  <div key={item} className="relative rounded-2xl border border-border/70 bg-secondary/25 p-4">
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-sidebar-primary text-xs font-bold text-sidebar-primary-foreground">{index + 1}</span>
                    <p className="mt-3 font-bold text-foreground">{item}</p>
                    {index < 3 && <ArrowRight className="absolute -right-5 top-1/2 hidden h-5 w-5 text-muted-foreground md:block" />}
                  </div>
                ))}
              </div>
              <CodeBlock label="Request lifecycle" code={`Client UI -> Your backend -> AMOTCX sandbox API
  1. User requests an INR estimate
  2. Backend calls GET /rates or POST /quotes
  3. AMOTCX authenticates the sandbox key
  4. Response includes data and X-Request-Id
  5. Your backend returns a safe display model to the client`} />
            </DocSection>

            <DocSection id="authentication" eyebrow="Authentication" title="API keys and request security">
              <p>Use sandbox keys from the Developer Portal. Send them as bearer tokens from your backend only.</p>
              <CodeBlock label="Authorization header" code="Authorization: Bearer amx_sandbox_sk_xxxxx" />
              <InfoGrid items={[
                [KeyRound, 'Sandbox keys', 'Prefix: amx_sandbox_sk. Valid only for sandbox Rates and Quotes.'],
                [LockKeyhole, 'Production keys', 'Prefix: amx_live_sk. Key management is approval-gated; public production settlement APIs are not documented as live.'],
                [ShieldCheck, 'Best practices', 'Store in secret managers, rotate on exposure, never log raw keys, never ship keys in browser bundles.'],
                [Clock3, 'Rate limits', 'Rates: 120/minute. Quotes: 60/minute. Authentication abuse controls also apply.'],
              ]} />
            </DocSection>

            <DocSection id="concepts" eyebrow="Core Concepts" title="Objects and terms">
              <InfoGrid items={[
                [Layers3, 'Wallet balance', 'The user wallet balance exists in the AMOTCX app. External balance mutation APIs are not live.'],
                [FileCode2, 'Quotes', 'Sandbox quotes estimate INR output for an asset, network, amount, and payout method. They are non-binding.'],
                [GitBranch, 'Orders', 'Production order APIs are Coming Soon. Sandbox quotes do not create orders.'],
                [Network, 'Deposits', 'Deposits are handled inside the AMOTCX product wallet today. Partner deposit APIs are Coming Soon.'],
                [Sparkles, 'Settlements', 'Production settlement operations remain controlled by AMOTCX until partner APIs are approved.'],
                [Webhook, 'Webhooks', 'Webhook configuration exists in the portal; outbound delivery docs are marked Coming Soon.'],
                [Code2, 'Idempotency', 'Recommended for future order creation. Current Rates and Quotes are safe to retry with backoff.'],
                [AlertTriangle, 'Error handling', 'Use stable error codes, HTTP status, and requestId. Do not parse human messages.'],
              ]} />
            </DocSection>

            <DocSection id="api" eyebrow="API Reference" title="Live sandbox endpoints">
              <div className="rounded-2xl border border-border/70 bg-secondary/20 p-4">
                <p className="font-bold text-foreground">Base URL</p>
                <CodeBlock label="Base URL" code={apiBase} />
              </div>

              <div className="space-y-4 rounded-[1.2rem] border border-border/70 p-4">
                <div className="flex flex-wrap items-center gap-2"><span className="rounded-lg bg-emerald-500/12 px-2 py-1 text-xs font-bold text-emerald-700 dark:text-emerald-300">GET</span><code className="text-sm font-bold text-foreground">/rates</code></div>
                <p>Returns sandbox USD/INR rate, supported assets, supported networks, and a request ID.</p>
                <CodeTabs samples={rateSamples} />
                <CodeBlock label="Success response" code={`{
  "data": {
    "environment": "sandbox",
    "baseCurrency": "USD",
    "quoteCurrency": "INR",
    "rate": 98.7,
    "ratePair": "USD_INR",
    "source": "sandbox_fixed",
    "supportedAssets": [
      { "asset": "USDT", "networks": ["trc20", "bep20", "erc20", "sol"] },
      { "asset": "USDC", "networks": ["base"] }
    ],
    "generatedAt": "2026-06-27T00:00:00.000Z",
    "disclaimer": "Sandbox rate for integration testing. It is not a live settlement quote."
  },
  "requestId": "req_..."
}`} />
                <p><strong className="text-foreground">Response codes:</strong> 200, 401, 429, 503.</p>
              </div>

              <div className="space-y-4 rounded-[1.2rem] border border-border/70 p-4">
                <div className="flex flex-wrap items-center gap-2"><span className="rounded-lg bg-blue-500/12 px-2 py-1 text-xs font-bold text-blue-700 dark:text-blue-300">POST</span><code className="text-sm font-bold text-foreground">/quotes</code></div>
                <p>Creates a five-minute non-binding sandbox quote. Required body: <code>asset</code>, <code>network</code>, <code>amount</code>, <code>payoutMethod</code>.</p>
                <CodeTabs samples={quoteSamples} />
                <CodeBlock label="Success response" code={`{
  "data": {
    "id": "quote_sandbox_...",
    "environment": "sandbox",
    "asset": "USDT",
    "network": "trc20",
    "cryptoAmount": 1000,
    "payoutMethod": "BANK",
    "rate": 98.7,
    "ratePair": "USD_INR",
    "feeInr": 0,
    "receiveAmountInr": 98700,
    "receiveCurrency": "INR",
    "createdAt": "2026-06-27T00:00:00.000Z",
    "expiresAt": "2026-06-27T00:05:00.000Z",
    "binding": false,
    "disclaimer": "Sandbox quote only. No funds are reserved or moved."
  },
  "requestId": "req_..."
}`} />
                <p><strong className="text-foreground">Validation:</strong> amount must be greater than 0 and no more than 1,000,000. payoutMethod must be BANK or UPI.</p>
                <p><strong className="text-foreground">Response codes:</strong> 200, 400, 401, 429, 503.</p>
              </div>
            </DocSection>

            <DocSection id="errors" eyebrow="Error Reference" title="Stable errors and recovery">
              <CodeBlock label="Error envelope" code={`{
  "error": {
    "code": "unsupported_asset_network",
    "message": "Use USDT on TRC20, BEP20, ERC20 or Solana, or USDC on Base."
  },
  "requestId": "8f3c..."
}`} />
              <div className="grid gap-3">
                {errors.map(([code, status, meaning, fix]) => (
                  <div key={code} className="rounded-2xl border border-border/65 bg-secondary/25 p-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <code className="font-bold text-foreground">{code}</code>
                      <span className="rounded-full bg-background px-2 py-1 text-xs font-bold ring-1 ring-border">{status}</span>
                    </div>
                    <p className="mt-2 text-sm"><strong className="text-foreground">Meaning:</strong> {meaning}</p>
                    <p className="mt-1 text-sm"><strong className="text-foreground">How to fix:</strong> {fix}</p>
                  </div>
                ))}
              </div>
            </DocSection>

            <DocSection id="webhooks" eyebrow="Webhooks" title="Event delivery model">
              <div className="rounded-2xl border border-amber-500/25 bg-amber-500/8 p-4 text-amber-900 dark:text-amber-100">
                <p className="font-bold">Coming Soon</p>
                <p className="mt-1 text-sm">Webhook endpoint management exists in the developer portal, but production outbound webhook delivery is not documented as live yet.</p>
              </div>
              <CodeBlock label="Planned payload" code={`{
  "id": "evt_...",
  "type": "sandbox.completed",
  "createdAt": "2026-06-27T00:00:00.000Z",
  "data": {
    "sandboxRunId": "run_...",
    "status": "completed"
  }
}`} />
              <p>Planned verification will use a signing secret, timestamp tolerance, and replay protection. Local testing should use HTTPS tunnels and signature verification before acknowledging events.</p>
            </DocSection>

            <DocSection id="sdks" eyebrow="SDKs" title="Official SDK roadmap">
              <InfoGrid items={[
                [FileCode2, 'Node.js', 'Planned. Use native fetch examples today.', 'Coming Soon'],
                [FileCode2, 'Python', 'Planned. Use requests examples today.', 'Coming Soon'],
                [FileCode2, 'PHP', 'Planned. Use cURL examples today.', 'Coming Soon'],
                [FileCode2, 'Go', 'Planned. Use net/http examples today.', 'Coming Soon'],
                [FileCode2, 'Java', 'Planned enterprise SDK section.', 'Coming Soon'],
                [FileCode2, 'C#', 'Planned .NET SDK section.', 'Coming Soon'],
              ]} />
            </DocSection>

            <DocSection id="guides" eyebrow="Tutorials" title="Integration guides">
              <InfoGrid items={[
                [Wallet, 'Wallet integration', 'Show rate previews and quote estimates before sending users to AMOTCX wallet flows.'],
                [Network, 'Exchange integration', 'Use sandbox quotes to model INR settlement estimates from an exchange backend.'],
                [TerminalSquare, 'Telegram bot integration', 'Call Rates and Quotes from the bot server; never put API keys in bot clients.'],
                [LifeBuoy, 'Broker integration', 'Generate backend quote previews and store request IDs for support handoff.'],
                [Globe2, 'Merchant integration', 'Use Quotes as an estimate layer until production order APIs are approved.'],
                [ServerCog, 'OTC desk integration', 'Route quote checks through internal operator tools with audited secrets.'],
                [ShieldCheck, 'Fintech integration', 'Add compliance review, logging hygiene, and retry budgets before go-live.'],
              ]} />
            </DocSection>

            <DocSection id="security" eyebrow="Security" title="Production-grade controls">
              <InfoGrid items={[
                [ShieldCheck, 'Authentication', 'Bearer keys must be stored server-side and scoped to environment.'],
                [Clock3, 'Rate limits', 'Respect Retry-After and apply exponential backoff with jitter.'],
                [LockKeyhole, 'IP whitelisting', 'Future production control. Not live today.', 'Coming Soon'],
                [GitBranch, 'Replay protection', 'Required for future webhooks with signed timestamps.'],
                [Code2, 'Idempotency', 'Recommended for future order APIs. Current quote calls are non-binding.'],
                [AlertTriangle, 'Sensitive data', 'Avoid logging API keys, payout details, or raw compliance documents.'],
              ]} />
            </DocSection>

            <DocSection id="sandbox" eyebrow="Sandbox" title="Testing environment">
              <p>Sandbox endpoints are safe for integration tests. They authenticate real sandbox keys but do not move funds, create orders, or reserve balances.</p>
              <InfoGrid items={[
                [CheckCircle2, 'Mock responses', 'Rates use a fixed sandbox USD/INR value. Quotes calculate deterministic INR output.'],
                [AlertTriangle, 'Limitations', 'No live settlement, payout, deposit, or production order creation through external APIs.'],
                [Rocket, 'Migration', 'Submit production review after testing request handling, retries, errors, and support workflows.'],
                [ServerCog, 'Resetting data', 'Use the Developer Portal sandbox tools where available. More reset controls are planned.'],
              ]} />
            </DocSection>

            <DocSection id="faq" eyebrow="FAQ" title="Frequently asked questions">
              <div className="grid gap-2">
                {faqs.map((faq) => (
                  <details key={faq.question} className="rounded-2xl border border-border/65 bg-secondary/20 p-4">
                    <summary className="cursor-pointer font-bold text-foreground">{faq.question}</summary>
                    <p className="mt-2 text-sm leading-6">{faq.answer}</p>
                  </details>
                ))}
              </div>
            </DocSection>

            <DocSection id="changelog" eyebrow="Changelog" title="Documentation and API versions">
              <div className="space-y-3">
                {[
                  ['v1.5', '2026-06-27', 'Expanded enterprise documentation portal, sandbox Rates and Quotes reference, SDK roadmap, and status page.', 'No breaking changes.'],
                  ['v1.1', '2026-06-01', 'Developer portal, sandbox keys, usage tracking, and quote playground.', 'Sandbox-only API keys required.'],
                  ['v1.0', '2026-05-17', 'Initial AMOTCX platform documentation.', 'No public external API contract.'],
                ].map(([version, date, features, breaking]) => (
                  <div key={version} className="rounded-2xl border border-border/65 bg-secondary/20 p-4">
                    <div className="flex flex-wrap items-center gap-2"><span className="font-bold text-foreground">{version}</span><span className="text-sm">{date}</span></div>
                    <p className="mt-2 text-sm"><strong className="text-foreground">Features:</strong> {features}</p>
                    <p className="mt-1 text-sm"><strong className="text-foreground">Breaking changes:</strong> {breaking}</p>
                  </div>
                ))}
              </div>
            </DocSection>

            <DocSection id="status" eyebrow="Status" title="Current platform status">
              <InfoGrid items={[
                [CheckCircle2, 'Current API version', 'Sandbox Developer API v1.5.'],
                [CheckCircle2, 'Sandbox status', 'Rates and Quotes are available.'],
                [AlertTriangle, 'Production status', 'Production partner APIs are approval-gated and not generally available.', 'Review Required'],
                [Network, 'Supported networks', 'USDT: TRC20, BEP20, ERC20, Solana. USDC: Base.'],
              ]} />
              <p className="text-sm">Last updated: June 27, 2026.</p>
            </DocSection>

            <div className="grid gap-3 rounded-[1.35rem] border border-border/75 bg-secondary/25 p-4 sm:grid-cols-2">
              <a href="#start" className="flex items-center gap-2 rounded-2xl bg-background p-4 font-bold text-foreground ring-1 ring-border"><ArrowLeft className="h-4 w-4" />Back to start</a>
              <Link href="/developers/portal" className="flex items-center justify-end gap-2 rounded-2xl bg-sidebar-primary p-4 font-bold text-sidebar-primary-foreground">Open portal<ArrowRight className="h-4 w-4" /></Link>
            </div>
          </div>
        </div>
      </section>
      <Footer />
    </main>
  )
}
