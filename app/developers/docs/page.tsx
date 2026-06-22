'use client'

import { useMemo, useState } from 'react'
import type React from 'react'
import Link from 'next/link'
import {
  AlertTriangle,
  ArrowRight,
  BookOpenText,
  Clock3,
  Code2,
  Search,
  ShieldCheck,
  TerminalSquare,
} from 'lucide-react'
import { Navbar } from '@/components/navbar'
import { Footer } from '@/components/footer'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ScrollReveal } from '@/components/developers/premium-developer-visuals'

const apiBase =
  process.env.NEXT_PUBLIC_DEVELOPER_API_BASE_URL ||
  'https://app.amotcx.com/api/developers'

const languages = ['Node.js', 'Python', 'Go', 'PHP', 'cURL'] as const
type Language = (typeof languages)[number]

const rateExamples: Record<Language, string> = {
  'Node.js': `const response = await fetch("${apiBase}/rates", {
  headers: {
    Authorization: "Bearer " + process.env.AMOTCX_API_KEY
  }
})

const result = await response.json()
if (!response.ok) {
  throw new Error(result.error?.message || "AMOTCX request failed")
}`,
  Python: `import os
import requests

response = requests.get(
    "${apiBase}/rates",
    headers={
        "Authorization": f"Bearer {os.environ['AMOTCX_API_KEY']}"
    },
)

response.raise_for_status()
result = response.json()`,
  Go: `package main

import (
  "fmt"
  "io"
  "net/http"
  "os"
)

func main() {
  req, _ := http.NewRequest("GET", "${apiBase}/rates", nil)
  req.Header.Set("Authorization", "Bearer "+os.Getenv("AMOTCX_API_KEY"))
  response, err := http.DefaultClient.Do(req)
  if err != nil { panic(err) }
  defer response.Body.Close()
  body, _ := io.ReadAll(response.Body)
  if response.StatusCode >= 400 {
    panic(fmt.Sprintf("AMOTCX request failed: %s", body))
  }
}`,
  PHP: `<?php
$response = @file_get_contents(
    '${apiBase}/rates',
    false,
    stream_context_create([
        'http' => [
            'header' => "Authorization: Bearer " . getenv('AMOTCX_API_KEY') . "\r\n"
        ]
    ])
);

if ($response === false) {
    throw new RuntimeException('AMOTCX request failed');
}

$result = json_decode($response, true, flags: JSON_THROW_ON_ERROR);`,
  cURL: `curl --fail-with-body "${apiBase}/rates" \\
  -H "Authorization: Bearer $AMOTCX_API_KEY"`,
}

const quoteExamples: Record<Language, string> = {
  'Node.js': `const response = await fetch("${apiBase}/quotes", {
  method: "POST",
  headers: {
    Authorization: "Bearer " + process.env.AMOTCX_API_KEY,
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    amount: 1000,
    asset: "USDT",
    network: "trc20",
    payoutMethod: "BANK"
  })
})

const result = await response.json()
if (!response.ok) {
  throw new Error(result.error?.message || "AMOTCX request failed")
}`,
  Python: `import os
import requests

response = requests.post(
    "${apiBase}/quotes",
    headers={
        "Authorization": f"Bearer {os.environ['AMOTCX_API_KEY']}"
    },
    json={
        "amount": 1000,
        "asset": "USDT",
        "network": "trc20",
        "payoutMethod": "BANK"
    },
)

response.raise_for_status()
result = response.json()`,
  cURL: `curl --fail-with-body -X POST "${apiBase}/quotes" \\
  -H "Authorization: Bearer $AMOTCX_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "amount": 1000,
    "asset": "USDT",
    "network": "trc20",
    "payoutMethod": "BANK"
  }'`,
  PHP: `<?php
$response = @file_get_contents(
    '${apiBase}/quotes',
    false,
    stream_context_create([
        'http' => [
            'method' => 'POST',
            'header' => "Authorization: Bearer " . getenv('AMOTCX_API_KEY') . "\r\n" .
                        "Content-Type: application/json\r\n",
            'content' => json_encode([
                'amount' => 1000,
                'asset' => 'USDT',
                'network' => 'trc20',
                'payoutMethod' => 'BANK'
            ])
        ]
    ])
);

if ($response === false) {
    throw new RuntimeException('AMOTCX request failed');
}

$result = json_decode($response, true, flags: JSON_THROW_ON_ERROR);`,
  Go: `package main

import (
  "bytes"
  "fmt"
  "io"
  "net/http"
  "os"
)

func main() {
  payload := []byte(` + "`" + `{"amount":1000,"asset":"USDT","network":"trc20","payoutMethod":"BANK"}` + "`" + `)
  req, _ := http.NewRequest("POST", "${apiBase}/quotes", bytes.NewBuffer(payload))
  req.Header.Set("Authorization", "Bearer "+os.Getenv("AMOTCX_API_KEY"))
  req.Header.Set("Content-Type", "application/json")
  response, err := http.DefaultClient.Do(req)
  if err != nil { panic(err) }
  defer response.Body.Close()
  body, _ := io.ReadAll(response.Body)
  if response.StatusCode >= 400 {
    panic(fmt.Sprintf("AMOTCX request failed: %s", body))
  }
}`,
}

const sections = [
  ['overview', 'Overview'],
  ['quick-start', 'Quick Start'],
  ['authentication', 'Authentication'],
  ['rates', 'Rates API'],
  ['quotes', 'Quotes API'],
  ['errors', 'Errors'],
  ['rate-limits', 'Rate Limits'],
  ['security', 'Security'],
  ['production', 'Production Access'],
  ['future', 'Future APIs'],
] as const

function CodeBlock({ children }: { children: string }) {
  return (
    <pre className="max-w-full overflow-x-auto rounded-[1.1rem] border border-white/10 bg-[#071019] p-4 text-xs leading-6 text-slate-200 shadow-[0_28px_90px_-70px_rgba(0,0,0,0.85)] sm:text-sm sm:leading-7">
      <code>{children}</code>
    </pre>
  )
}

function ExampleLabel({ children }: { children: React.ReactNode }) {
  return <h3 className="pt-2 text-sm font-extrabold text-foreground">{children}</h3>
}

function DocCard({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="min-w-0 scroll-mt-28 rounded-[1.35rem] border border-border/75 bg-background/92 p-5 shadow-[0_18px_70px_-58px_rgba(15,23,42,0.35)] sm:p-7">
      <h2 className="text-2xl font-extrabold tracking-[-0.03em] text-foreground">{title}</h2>
      <div className="mt-4 space-y-4 text-muted-foreground">{children}</div>
    </section>
  )
}

function CodeTabs({ examples }: { examples: Record<Language, string> }) {
  const [language, setLanguage] = useState<Language>('Node.js')
  return (
    <div>
      <div className="mb-3 flex gap-2 overflow-x-auto pb-1">
        {languages.map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setLanguage(item)}
            className={[
              'shrink-0 rounded-full px-3 py-2 text-xs font-bold transition-colors duration-200',
              language === item
                ? 'bg-sidebar-primary text-sidebar-primary-foreground'
                : 'bg-secondary text-muted-foreground hover:text-foreground',
            ].join(' ')}
          >
            {item}
          </button>
        ))}
      </div>
      <CodeBlock>{examples[language]}</CodeBlock>
    </div>
  )
}

export default function DeveloperDocsPage() {
  const [search, setSearch] = useState('')
  const visibleSections = useMemo(() => {
    const query = search.trim().toLowerCase()
    return query
      ? sections.filter(([, title]) => title.toLowerCase().includes(query))
      : sections
  }, [search])

  return (
    <main className="editorial-shell min-h-screen bg-background text-foreground">
      <Navbar />
      <section className="relative overflow-hidden border-b border-border/70 px-4 pb-12 pt-28 sm:px-6 lg:px-8 lg:pt-34">
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(circle_at_72%_20%,rgba(90,176,218,0.16),transparent_28%),radial-gradient(circle_at_10%_0%,rgba(118,184,148,0.13),transparent_30%),linear-gradient(180deg,rgba(148,163,184,0.08),transparent_60%)]" />
        <div className="mx-auto grid max-w-7xl gap-8 lg:grid-cols-[1fr_0.82fr] lg:items-center">
          <ScrollReveal className="min-w-0">
            <div className="inline-flex items-center gap-2 rounded-full border border-border/80 bg-background/78 px-3 py-1.5 text-xs font-bold uppercase tracking-[0.14em] text-muted-foreground shadow-sm">
              <BookOpenText className="h-4 w-4 text-sidebar-primary" />
              Developer Documentation
            </div>
            <h1 className="mt-6 max-w-4xl font-display text-4xl font-semibold tracking-[-0.045em] sm:text-6xl">
              Your first sandbox quote in five minutes.
            </h1>
            <p className="mt-5 max-w-2xl text-lg leading-8 text-muted-foreground">
              Generate a key, read the sandbox rate, create a non-binding quote, and inspect the exact response your integration receives.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Button asChild className="h-12 rounded-2xl bg-sidebar-primary px-6 text-base font-bold hover:bg-sidebar-primary/90">
                <Link href="/developers/portal">Open Developer Portal</Link>
              </Button>
              <Button asChild variant="outline" className="h-12 rounded-2xl bg-background/70">
                <Link href="#quick-start">Read Documentation <ArrowRight className="h-4 w-4" /></Link>
              </Button>
            </div>
          </ScrollReveal>

          <ScrollReveal className="min-w-0" delay={0.08}>
            <div className="rounded-[1.5rem] border border-white/10 bg-[#071019] p-5 text-white shadow-[0_36px_120px_-82px_rgba(0,0,0,0.88)]">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.16em] text-cyan-200/74">Docs map</p>
                  <p className="mt-1 text-xl font-extrabold tracking-[-0.03em]">Rates, Quotes, Errors</p>
                </div>
                <span className="rounded-full bg-emerald-400/10 px-3 py-1.5 text-xs font-bold text-emerald-200 ring-1 ring-emerald-300/18">Sandbox</span>
              </div>
              <div className="mt-5 grid gap-2">
                {[
                  ['GET', '/rates', 'Read USD/INR rate and supported routes'],
                  ['POST', '/quotes', 'Create a five-minute non-binding quote'],
                  ['401/429', 'errors', 'Handle auth and rate-limit contracts'],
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
          </ScrollReveal>
        </div>
      </section>

      <section className="px-4 py-10 sm:px-6 lg:px-8">
        <div className="mx-auto grid max-w-7xl gap-8 lg:grid-cols-[260px_1fr]">
          <aside className="hidden lg:block">
            <div className="sticky top-28 rounded-[1.35rem] border border-border/70 bg-secondary/25 p-4 shadow-sm">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Filter sections" className="rounded-xl pl-9" />
              </div>
              <nav className="mt-3 space-y-1">
                {visibleSections.map(([id, title]) => (
                  <a key={id} href={`#${id}`} className="block rounded-xl px-3 py-2 text-sm font-semibold text-muted-foreground transition-colors hover:bg-background hover:text-foreground">
                    {title}
                  </a>
                ))}
                {!visibleSections.length && <p className="px-3 py-3 text-sm text-muted-foreground">No matching section.</p>}
              </nav>
            </div>
          </aside>

          <div className="min-w-0 space-y-5">
            <div className="rounded-2xl border border-border/70 bg-secondary/25 p-3 lg:hidden">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Filter sections" className="h-11 rounded-xl pl-9" />
              </div>
              <nav aria-label="Documentation sections" className="mt-3 flex gap-2 overflow-x-auto pb-1">
                {visibleSections.map(([id, title]) => (
                  <a key={id} href={`#${id}`} className="shrink-0 rounded-full bg-background px-3 py-2 text-xs font-bold text-muted-foreground ring-1 ring-border">
                    {title}
                  </a>
                ))}
              </nav>
            </div>
            <DocCard id="overview" title="Overview">
              <p>Phase 1.5 exposes authenticated sandbox Rates and Quotes APIs. Responses never create orders, reserve balances, or move funds.</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-2xl bg-secondary/35 p-4"><p className="font-bold text-foreground">Available now</p><p className="mt-1 text-sm">Rates, non-binding quotes, API keys, Playground, and production review.</p></div>
                <div className="rounded-2xl bg-secondary/35 p-4"><p className="font-bold text-foreground">Not live yet</p><p className="mt-1 text-sm">Orders, settlement, payouts, and outbound webhook delivery.</p></div>
              </div>
            </DocCard>

            <DocCard id="quick-start" title="Quick Start">
              <div className="grid gap-3 sm:grid-cols-4">
                {['Create account', 'Generate key', 'Open Playground', 'Run quote'].map((label, index) => (
                  <div key={label} className="rounded-2xl bg-secondary/35 p-4">
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-sidebar-primary text-xs font-bold text-sidebar-primary-foreground">{index + 1}</span>
                    <p className="mt-3 text-sm font-bold text-foreground">{label}</p>
                  </div>
                ))}
              </div>
              <CodeBlock>{`curl "${apiBase}/rates" \\
  -H "Authorization: Bearer $AMOTCX_API_KEY"`}</CodeBlock>
            </DocCard>

            <DocCard id="authentication" title="Authentication">
              <p>Send the sandbox secret as a bearer token from your backend. Never place secret keys in browser bundles, mobile applications, public repositories, or logs.</p>
              <CodeBlock>{`Authorization: Bearer amx_sandbox_sk_xxx`}</CodeBlock>
              <div className="flex items-start gap-3 rounded-2xl bg-amber-500/10 p-4 text-sm text-amber-700 dark:text-amber-200">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                Raw keys are shown once. Rotation immediately revokes the previous secret.
              </div>
            </DocCard>

            <DocCard id="rates" title="Rates API">
              <div className="flex flex-wrap items-center gap-2"><span className="rounded-lg bg-emerald-500/12 px-2 py-1 text-xs font-bold text-emerald-700 dark:text-emerald-300">GET</span><code className="text-sm text-foreground">/rates</code></div>
              <ExampleLabel>Description</ExampleLabel>
              <p>Returns the sandbox USD/INR rate and the asset-network combinations accepted by Quotes.</p>
              <ExampleLabel>Authentication Example</ExampleLabel>
              <CodeBlock>{`Authorization: Bearer amx_sandbox_sk_xxx`}</CodeBlock>
              <ExampleLabel>Request Example</ExampleLabel>
              <CodeTabs examples={rateExamples} />
              <ExampleLabel>Response Example</ExampleLabel>
              <CodeBlock>{`{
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
    "generatedAt": "..."
  },
  "requestId": "..."
}`}</CodeBlock>
              <ExampleLabel>Error Example</ExampleLabel>
              <CodeBlock>{`{
  "error": {
    "code": "authentication_error",
    "message": "Invalid or revoked API key."
  },
  "requestId": "..."
}`}</CodeBlock>
            </DocCard>

            <DocCard id="quotes" title="Quotes API">
              <div className="flex flex-wrap items-center gap-2"><span className="rounded-lg bg-blue-500/12 px-2 py-1 text-xs font-bold text-blue-700 dark:text-blue-300">POST</span><code className="text-sm text-foreground">/quotes</code></div>
              <ExampleLabel>Description</ExampleLabel>
              <p>Creates a five-minute, non-binding sandbox quote. AMOTCX calculates the INR amount server-side.</p>
              <ExampleLabel>Authentication Example</ExampleLabel>
              <CodeBlock>{`Authorization: Bearer amx_sandbox_sk_xxx
Content-Type: application/json`}</CodeBlock>
              <ExampleLabel>Request Example</ExampleLabel>
              <CodeTabs examples={quoteExamples} />
              <ExampleLabel>Response Example</ExampleLabel>
              <CodeBlock>{`{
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
    "binding": false,
    "expiresAt": "..."
  },
  "requestId": "..."
}`}</CodeBlock>
              <ExampleLabel>Error Example</ExampleLabel>
              <CodeBlock>{`{
  "error": {
    "code": "unsupported_asset_network",
    "message": "Use USDT on TRC20, BEP20, ERC20 or Solana, or USDC on Base."
  },
  "requestId": "..."
}`}</CodeBlock>
            </DocCard>

            <DocCard id="errors" title="Errors">
              <p>Errors use a stable machine-readable code, a safe message, and a request ID for support.</p>
              <CodeBlock>{`{
  "error": {
    "code": "unsupported_asset_network",
    "message": "Use USDT on TRC20, BEP20, ERC20 or Solana, or USDC on Base."
  },
  "requestId": "..."
}`}</CodeBlock>
              <div className="grid gap-2 sm:grid-cols-2">
                {['authentication_error · 401', 'invalid_request · 400', 'unsupported_asset_network · 400', 'rate_limit_exceeded · 429'].map((item) => <div key={item} className="rounded-xl bg-secondary/35 px-3 py-2 text-sm font-semibold text-foreground">{item}</div>)}
              </div>
            </DocCard>

            <DocCard id="rate-limits" title="Rate Limits">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-2xl bg-secondary/35 p-4"><Clock3 className="h-5 w-5 text-sidebar-primary" /><p className="mt-3 font-bold text-foreground">Rates</p><p className="text-sm">120 requests per minute per sandbox key, with additional IP abuse controls.</p></div>
                <div className="rounded-2xl bg-secondary/35 p-4"><Clock3 className="h-5 w-5 text-sidebar-primary" /><p className="mt-3 font-bold text-foreground">Quotes</p><p className="text-sm">60 requests per minute per sandbox key, with additional IP abuse controls.</p></div>
              </div>
            </DocCard>

            <DocCard id="security" title="Security">
              <div className="grid gap-3 sm:grid-cols-2">
                {['API secrets are stored only as hashes', 'Raw secrets are displayed once', 'Sandbox calls cannot access financial tables', 'All quote calculations run server-side'].map((item) => (
                  <div key={item} className="flex items-center gap-3 rounded-2xl bg-secondary/35 p-3"><ShieldCheck className="h-4 w-4 shrink-0 text-sidebar-primary" /><span className="text-sm font-bold text-foreground">{item}</span></div>
                ))}
              </div>
            </DocCard>

            <DocCard id="production" title="Production Access">
              <p>When sandbox testing is complete, submit the production request in the portal with your company, website, expected monthly volume, compliance contact, and integration use case.</p>
              <div className="grid gap-3 sm:grid-cols-3">
                {['Request submitted', 'AMOTCX review', 'Production key unlocked'].map((item, index) => <div key={item} className="rounded-2xl bg-secondary/35 p-4"><span className="text-xs font-bold text-sidebar-primary">STEP {index + 1}</span><p className="mt-2 text-sm font-bold text-foreground">{item}</p></div>)}
              </div>
            </DocCard>

            <DocCard id="future" title="Future APIs">
              <div className="rounded-2xl border border-dashed border-border bg-secondary/20 p-4">
                <p className="font-bold text-foreground">Coming in Partner Integration Phase</p>
                <p className="mt-1 text-sm">Orders, live settlement, payouts, and outbound webhooks are not active in Phase 1.5. Documentation will be published only when those systems are production-ready.</p>
              </div>
            </DocCard>

            <section className="rounded-[1.75rem] border border-border/75 bg-[#071019] p-6 text-white sm:p-8">
              <div className="flex items-center gap-2 text-sm font-bold uppercase tracking-[0.16em] text-emerald-300"><Code2 className="h-4 w-4" />Ready to test</div>
              <h2 className="mt-4 text-2xl font-extrabold sm:text-3xl">Run your first authenticated request.</h2>
              <p className="mt-3 max-w-2xl text-white/60">Generate a sandbox key in the portal, then use the Playground without installing an SDK.</p>
              <Button asChild className="mt-6 h-12 rounded-2xl bg-white text-[#071019] hover:bg-white/90"><Link href="/developers/portal"><TerminalSquare className="h-4 w-4" />Open Developer Portal</Link></Button>
            </section>
          </div>
        </div>
      </section>
      <Footer />
    </main>
  )
}
