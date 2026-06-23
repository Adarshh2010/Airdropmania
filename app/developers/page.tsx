import Link from "next/link";
import {
  Activity,
  ArrowRight,
  Banknote,
  CheckCircle2,
  Code2,
  CreditCard,
  FileCode2,
  KeyRound,
  RadioTower,
  ShieldCheck,
  Webhook,
} from "lucide-react";
import { Navbar } from "@/components/navbar";
import { Footer } from "@/components/footer";
import { Button } from "@/components/ui/button";
import {
  AnimatedNetworkMap,
  ApiCodePanel,
  ScrollReveal,
  TrustPill,
} from "@/components/developers/premium-developer-visuals";

const heroTrust = [
  "Sandbox Available",
  "Production Review Workflow",
  "API Key Authentication",
  "Request Tracking",
  "Developer Support",
] as const;

const apiSurface = [
  ["Rates API", "Read authenticated sandbox USD/INR rates and supported routes.", Activity],
  ["Quotes API", "Create non-binding sandbox quotes for INR withdrawal experiences.", CreditCard],
  ["API Keys", "Generate, rotate, and revoke sandbox credentials safely.", KeyRound],
  ["Webhooks", "Signed status notifications for production integrations.", Webhook],
  ["Docs", "Use examples for Node.js, Python, Go, PHP, and cURL.", FileCode2],
  ["Production Review", "Submit company and integration details before going live.", ShieldCheck],
] as const;

const integrationSteps = [
  ["User taps Sell Crypto", "Your product starts the off-ramp journey."],
  ["Backend requests quote", "Your server calls AMOTCX with a sandbox key."],
  ["User confirms details", "Show amount, route, quote, and payout method."],
  ["Workflow is reviewed", "Production settlement remains approval-gated."],
  ["Status returns", "Use request IDs and signed notifications when enabled."],
] as const;

const supportedAssets = [
  ["USDT", ["TRC20", "ERC20", "BEP20"]],
  ["USDC", ["ERC20", "Base"]],
] as const;

const partnerChips = [
  "Wallets",
  "Exchanges",
  "OTC desks",
  "Telegram bots",
  "Trading tools",
  "Fintech apps",
  "Broker dashboards",
  "Treasury teams",
] as const;

const proofItems = [
  ["Hashed API keys", "Secrets are shown once and stored hashed.", KeyRound],
  ["Stable errors", "Predictable API responses for integration handling.", ShieldCheck],
  ["Request IDs", "Every response carries traceable support context.", RadioTower],
  ["Server-side quotes", "INR quote calculations stay on AMOTCX systems.", Banknote],
] as const;

const quoteCode = `const quote = await fetch("/api/developers/quotes", {
  method: "POST",
  headers: {
    Authorization: "Bearer amx_sandbox_sk_...",
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    amount: 1000,
    asset: "USDT",
    network: "trc20",
    payoutMethod: "BANK"
  })
})

const { data, requestId } = await quote.json()`;

const responseCode = `{
  "data": {
    "id": "quote_sandbox_...",
    "asset": "USDT",
    "network": "trc20",
    "rate": 98.7,
    "receiveAmountInr": 98700,
    "binding": false,
    "expiresAt": "..."
  },
  "requestId": "req_..."
}`;

export default function DevelopersPage() {
  return (
    <main className="editorial-shell min-h-screen overflow-hidden bg-background text-foreground">
      <Navbar />

      <section className="relative px-4 pb-12 pt-24 sm:px-6 lg:px-8 lg:pb-20 lg:pt-32">
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(circle_at_50%_0%,rgba(90,176,218,0.16),transparent_30%),radial-gradient(circle_at_8%_18%,rgba(118,184,148,0.14),transparent_28%),linear-gradient(180deg,rgba(148,163,184,0.08),transparent_56%)]" />
        <div className="mx-auto grid max-w-7xl gap-8 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
          <ScrollReveal>
            <div className="inline-flex items-center gap-2 rounded-full border border-border/80 bg-background/78 px-3 py-1.5 text-xs font-bold uppercase tracking-[0.14em] text-muted-foreground shadow-sm">
              <Code2 className="h-4 w-4 text-sidebar-primary" />
              AMOTCX Developers
            </div>
            <h1 className="mt-5 max-w-4xl font-display text-[2.45rem] font-[760] leading-[1.02] tracking-[-0.03em] text-foreground sm:mt-6 sm:text-6xl sm:tracking-[-0.035em] lg:text-[4.4rem]">
              Add Crypto → INR Off-Ramps To Your Product
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-7 text-muted-foreground sm:mt-6 sm:text-xl sm:leading-8">
              Integrate sandbox rates, non-binding INR quotes, request tracking, and a production review path for wallets, exchanges, OTC desks, bots, and fintech apps.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Button asChild className="h-12 w-full rounded-2xl bg-sidebar-primary px-6 text-base font-bold hover:bg-sidebar-primary/90 sm:w-auto">
                <Link href="/developers/portal">
                  Start Building
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
              <Button asChild variant="outline" className="h-12 w-full rounded-2xl border-border/80 bg-background/70 px-6 text-base font-bold sm:w-auto">
                <Link href="/developers/docs">Read Documentation</Link>
              </Button>
            </div>
            <div className="mt-7 flex flex-wrap gap-2">
              {heroTrust.map((item) => (
                <span key={item} className="inline-flex items-center gap-2 rounded-full border border-border/70 bg-background/72 px-2.5 py-1.5 text-[11px] font-bold text-muted-foreground shadow-sm sm:px-3 sm:text-xs">
                  <CheckCircle2 className="h-3.5 w-3.5 text-sidebar-primary" />
                  {item}
                </span>
              ))}
            </div>
          </ScrollReveal>

          <ScrollReveal delay={0.08}>
            <AnimatedNetworkMap />
          </ScrollReveal>
        </div>
      </section>

      <section className="px-4 py-12 sm:px-6 lg:px-8 lg:py-20">
        <div className="mx-auto max-w-7xl">
          <ScrollReveal className="max-w-3xl">
            <p className="text-sm font-bold uppercase tracking-[0.16em] text-sidebar-primary">Sandbox API surface</p>
            <h2 className="mt-3 font-display text-[2rem] font-[760] leading-[1.06] tracking-[-0.028em] sm:text-5xl">
              The primitives partners need before production money movement.
            </h2>
            <p className="mt-4 text-base leading-7 text-muted-foreground sm:text-lg sm:leading-8">
              Keep the integration simple: authenticate, read rates, create quotes, trace requests, and submit for production review.
            </p>
          </ScrollReveal>
          <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {apiSurface.map(([title, text, Icon], index) => (
              <ScrollReveal key={title} delay={index * 0.02}>
                <div className="flex h-full gap-3 rounded-[1rem] border border-border/75 bg-background/90 p-4 shadow-sm transition-colors duration-200 hover:border-sidebar-primary/30 hover:bg-secondary/18 sm:block sm:rounded-[1.15rem] sm:p-5">
                  <Icon className="mt-0.5 h-5 w-5 shrink-0 text-sidebar-primary sm:mt-0" />
                  <div>
                  <h3 className="font-display text-lg font-[720] tracking-[-0.018em] sm:mt-4 sm:text-xl">{title}</h3>
                  <p className="mt-2 text-sm leading-6 text-muted-foreground">{text}</p>
                  </div>
                </div>
              </ScrollReveal>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-[linear-gradient(180deg,rgba(148,163,184,0.09),rgba(148,163,184,0.02))] px-4 py-12 sm:px-6 lg:px-8 lg:py-20">
        <div className="mx-auto grid max-w-7xl gap-9 lg:grid-cols-[0.72fr_1fr] lg:items-start">
          <ScrollReveal>
            <p className="text-sm font-bold uppercase tracking-[0.16em] text-sidebar-primary">How integration works</p>
            <h2 className="mt-3 font-display text-[2rem] font-[760] leading-[1.06] tracking-[-0.028em] sm:text-5xl">
              A clean backend flow for off-ramp products.
            </h2>
            <p className="mt-4 text-base leading-7 text-muted-foreground sm:text-lg sm:leading-8">
              AMOTCX gives partners a sandbox path first. Production access is enabled only after review.
            </p>
            <Button asChild variant="outline" className="mt-7 h-11 w-full rounded-2xl bg-background/72 sm:w-auto">
              <Link href="/developers/docs">Read Documentation</Link>
            </Button>
          </ScrollReveal>
          <div className="overflow-hidden rounded-[1.1rem] border border-border/75 bg-background/70 sm:rounded-none sm:border-x-0">
            {integrationSteps.map(([title, text], index) => (
              <ScrollReveal key={title} delay={index * 0.025}>
                <div className="grid grid-cols-[42px_1fr] gap-3 border-b border-border/75 p-4 last:border-b-0 sm:grid-cols-[56px_1fr] sm:gap-4 sm:p-5 sm:items-start">
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-sidebar-primary text-sm font-extrabold text-sidebar-primary-foreground sm:h-11 sm:w-11">
                    {index + 1}
                  </span>
                  <div>
                    <h3 className="font-display text-lg font-[720] tracking-[-0.018em] sm:text-xl">{title}</h3>
                    <p className="mt-1 text-sm leading-6 text-muted-foreground">{text}</p>
                  </div>
                </div>
              </ScrollReveal>
            ))}
          </div>
        </div>
      </section>

      <section className="px-4 py-12 sm:px-6 lg:px-8 lg:py-20">
        <div className="mx-auto grid max-w-7xl gap-8 lg:grid-cols-[0.92fr_1fr] lg:items-start">
          <ScrollReveal>
            <p className="text-sm font-bold uppercase tracking-[0.16em] text-sidebar-primary">Assets and partner fit</p>
            <h2 className="mt-3 font-display text-[2rem] font-[760] leading-[1.06] tracking-[-0.028em] sm:text-5xl">
              Built for focused INR withdrawal journeys.
            </h2>
            <p className="mt-4 text-base leading-7 text-muted-foreground sm:text-lg sm:leading-8">
              Start with supported stablecoin routes, then expand eligibility through the production review workflow.
            </p>
          </ScrollReveal>
          <div className="grid gap-4">
            <div className="grid gap-3 sm:grid-cols-2">
              {supportedAssets.map(([asset, networks]) => (
                <ScrollReveal key={asset}>
                  <div className="rounded-[1.15rem] border border-border/75 bg-background p-5 shadow-sm">
                    <p className="text-xs font-bold uppercase tracking-[0.16em] text-muted-foreground">Asset</p>
                    <h3 className="mt-2 font-display text-3xl font-[760] tracking-[-0.028em]">{asset}</h3>
                    <div className="mt-5 flex flex-wrap gap-2">
                      {networks.map((network) => (
                        <span key={network} className="inline-flex items-center gap-2 rounded-full border border-border/80 bg-secondary/35 px-3 py-2 text-sm font-bold">
                          <span className="h-2 w-2 rounded-full bg-sidebar-primary" />
                          {network}
                        </span>
                      ))}
                    </div>
                  </div>
                </ScrollReveal>
              ))}
            </div>
            <ScrollReveal>
              <div className="rounded-[1.15rem] border border-border/75 bg-secondary/20 p-5">
                <p className="text-sm font-bold text-muted-foreground">Additional assets available after production review.</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  {partnerChips.map((item) => (
                    <span key={item} className="rounded-full border border-border/75 bg-background/78 px-3 py-1.5 text-xs font-bold text-foreground">
                      {item}
                    </span>
                  ))}
                </div>
              </div>
            </ScrollReveal>
          </div>
        </div>
      </section>

      <section className="px-4 py-10 sm:px-6 lg:px-8 lg:py-20">
        <div className="mx-auto grid max-w-7xl min-w-0 gap-6 sm:gap-8 lg:grid-cols-[0.8fr_minmax(0,1.2fr)] lg:items-start">
          <ScrollReveal>
            <p className="text-sm font-bold uppercase tracking-[0.16em] text-sidebar-primary">Developer proof</p>
            <h2 className="mt-3 font-display text-[2rem] font-[760] leading-[1.06] tracking-[-0.028em] sm:text-5xl">
              Copy the request. Inspect the response. Keep live access gated.
            </h2>
            <p className="mt-4 text-base leading-7 text-muted-foreground sm:text-lg sm:leading-8">
              Sandbox APIs help teams prototype safely. Production terms, webhooks, and settlement workflows are finalized during review.
            </p>
            <div className="mt-6 grid gap-2.5 sm:mt-7 sm:gap-3">
              {proofItems.map(([title, text, Icon]) => (
                <div key={title} className="flex gap-3 rounded-xl border border-border/75 bg-secondary/22 p-3.5 sm:p-4">
                  <Icon className="mt-0.5 h-5 w-5 shrink-0 text-sidebar-primary" />
                  <div>
                    <p className="text-sm font-extrabold">{title}</p>
                    <p className="mt-1 text-sm leading-6 text-muted-foreground">{text}</p>
                  </div>
                </div>
              ))}
            </div>
          </ScrollReveal>
          <div className="grid min-w-0 max-w-full gap-3 sm:gap-4">
            <ScrollReveal delay={0.05}>
              <ApiCodePanel code={quoteCode} />
            </ScrollReveal>
            <ScrollReveal delay={0.1}>
              <ApiCodePanel title="response.json" code={responseCode} />
            </ScrollReveal>
            <ScrollReveal delay={0.12}>
              <div className="rounded-[1rem] border border-white/10 bg-[#071019] p-4 text-white shadow-[0_34px_110px_-80px_rgba(0,0,0,0.82)] sm:rounded-[1.15rem] sm:p-5">
                <div className="flex flex-wrap gap-2">
                  <TrustPill label="Sandbox Available" active />
                  <TrustPill label="No live funds in sandbox" />
                  <TrustPill label="Production Review Workflow" active />
                </div>
                <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                  <Button asChild className="h-12 w-full rounded-2xl bg-white px-6 text-base font-bold text-[#071019] hover:bg-white/90 sm:w-auto">
                    <Link href="/developers/portal">Submit Production Review</Link>
                  </Button>
                  <Button asChild variant="outline" className="h-12 w-full rounded-2xl border-white/15 bg-white/5 px-6 text-base font-bold text-white hover:bg-white/10 sm:w-auto">
                    <Link href="/developers/docs">Read Documentation</Link>
                  </Button>
                </div>
              </div>
            </ScrollReveal>
          </div>
        </div>
      </section>

      <Footer />
    </main>
  );
}
