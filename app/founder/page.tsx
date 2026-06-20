import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowUpRight,
  CheckCircle2,
  Globe2,
  Linkedin,
  MessageCircle,
  PenLine,
  ShieldCheck,
} from "lucide-react";
import { BrandMark } from "@/components/brand-mark";

const focusAreas = [
  "Crypto settlements",
  "USDT-INR conversions",
  "Reliable payouts",
  "OTC infrastructure",
  "Financial accessibility",
  "Real-world crypto utility",
];

const journey = [
  "Entered crypto ecosystem",
  "Gained experience in OTC settlement flows",
  "Observed real user pain points",
  "Started building solutions",
  "Founded AMOTCX",
  "Continuing to build practical crypto infrastructure",
];

const links = [
  {
    label: "AMOTCX Website",
    href: "https://amotcx.com",
    icon: Globe2,
  },
  {
    label: "LinkedIn",
    href: "https://www.linkedin.com/in/adarshupadhyayy/",
    icon: Linkedin,
  },
  {
    label: "X (Twitter)",
    href: "https://x.com/amotcx",
    icon: MessageCircle,
  },
  {
    label: "Medium",
    href: "https://medium.com/@adarshupadhyay2955/how-it-went-from-manual-usdt-inr-trading-to-building-amotcx-4fa53f422989",
    icon: PenLine,
  },
];

export const metadata: Metadata = {
  title: "Adarsh Upadhyay - Founder & CEO of AMOTCX",
  description:
    "Learn about Adarsh Upadhyay, Indian Web3 entrepreneur and founder of AMOTCX, building practical crypto infrastructure for USDT-INR conversions, crypto settlements, and real-world crypto utility.",
  alternates: {
    canonical: "/founder",
  },
  keywords: [
    "Adarsh Upadhyay",
    "Founder of AMOTCX",
    "AMOTCX founder",
    "Indian Web3 entrepreneur",
    "crypto settlements",
    "USDT-INR conversions",
    "crypto infrastructure",
    "real-world crypto utility",
    "OTC infrastructure",
    "reliable crypto payouts",
  ],
  openGraph: {
    title: "Adarsh Upadhyay - Founder & CEO, AMOTCX",
    description:
      "Founder profile of Adarsh Upadhyay, Indian Web3 entrepreneur building AMOTCX for practical crypto settlements and payout infrastructure.",
    url: "https://amotcx.com/founder",
    siteName: "AMOTCX",
    type: "profile",
    images: [
      {
        url: "/og-banner.webp",
        width: 1200,
        height: 630,
        alt: "Adarsh Upadhyay, Founder & CEO of AMOTCX",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Adarsh Upadhyay - Founder & CEO, AMOTCX",
    description:
      "Indian Web3 entrepreneur focused on real-world crypto utility, USDT-INR conversions, and crypto settlement infrastructure.",
    images: ["/og-banner.webp"],
  },
};

export default function FounderPage() {
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "Person",
    "@id": "https://amotcx.com/founder#adarsh-upadhyay",
    name: "Adarsh Upadhyay",
    jobTitle: "Founder & CEO",
    nationality: "Indian",
    description:
      "Adarsh Upadhyay is an Indian Web3 entrepreneur and founder of AMOTCX, focused on practical crypto infrastructure, USDT-INR conversions, crypto settlements, and real-world crypto utility.",
    url: "https://amotcx.com/founder",
    worksFor: {
      "@type": "Organization",
      name: "AMOTCX",
      url: "https://amotcx.com",
    },
    founder: {
      "@type": "Organization",
      name: "AMOTCX",
      url: "https://amotcx.com",
    },
    sameAs: [
      "https://www.linkedin.com/in/adarshupadhyayy/",
      "https://x.com/amotcx",
      "https://medium.com/@adarshupadhyay2955/how-it-went-from-manual-usdt-inr-trading-to-building-amotcx-4fa53f422989",
    ],
  };

  return (
    <main className="min-h-screen overflow-hidden bg-background text-foreground">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
      />

      <section className="relative isolate px-4 py-5 sm:px-6 lg:px-8">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 -z-10"
          style={{
            background:
              "radial-gradient(circle at 50% 0%, var(--glow), transparent 34%), linear-gradient(180deg, var(--dashboard-bg), var(--background))",
          }}
        />

        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4">
          <Link
            href="/"
            className="group inline-flex items-center gap-3 rounded-2xl border border-[var(--dashboard-panel-border)] bg-[var(--dashboard-panel-bg)] px-3 py-2 shadow-[var(--dashboard-panel-shadow)] transition duration-200 hover:border-sidebar-primary/35"
          >
            <BrandMark size="sm" />
            <span className="text-sm font-bold tracking-[-0.02em]">AMOTCX</span>
          </Link>
          <span className="rounded-full border border-[var(--dashboard-panel-border)] bg-[var(--dashboard-panel-bg)] px-3 py-2 text-xs font-bold uppercase tracking-[0.14em] text-muted-foreground">
            Founder
          </span>
        </div>

        <div className="mx-auto mt-8 grid max-w-6xl gap-5 lg:mt-12 lg:grid-cols-[0.92fr_1.08fr] lg:items-stretch">
          <div className="rounded-[2rem] border border-[var(--dashboard-panel-border)] bg-[var(--dashboard-panel-bg)] p-4 shadow-[var(--dashboard-panel-shadow)] sm:p-5">
            <div className="aspect-[4/5] overflow-hidden rounded-[1.5rem] border border-[var(--dashboard-border-soft)] bg-[linear-gradient(145deg,var(--dashboard-panel-bg-strong),var(--dashboard-chip-bg))]">
              <div className="flex h-full flex-col justify-between p-5 sm:p-6">
                <div className="flex items-center justify-between">
                  <span className="rounded-full bg-sidebar-primary/12 px-3 py-1 text-xs font-bold uppercase tracking-[0.12em] text-sidebar-primary">
                    Founder Profile
                  </span>
                  <ShieldCheck className="h-5 w-5 text-sidebar-primary" />
                </div>
                <div className="mx-auto flex h-32 w-32 items-center justify-center rounded-[2rem] border border-[var(--dashboard-panel-border)] bg-[var(--dashboard-card-surface)] text-5xl font-[780] tracking-[-0.065em] text-foreground shadow-[var(--dashboard-panel-shadow)] sm:h-40 sm:w-40 sm:text-6xl">
                  AU
                </div>
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.16em] text-muted-foreground">
                    Founder image placeholder
                  </p>
                  <p className="mt-2 text-sm leading-6 text-muted-foreground">
                    Professional portrait area for Adarsh Upadhyay.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-col justify-center rounded-[2rem] border border-[var(--dashboard-panel-border)] bg-[var(--dashboard-panel-bg)] p-6 shadow-[var(--dashboard-panel-shadow)] sm:p-8 lg:p-10">
            <p className="text-sm font-bold uppercase tracking-[0.16em] text-sidebar-primary">
              Adarsh Upadhyay
            </p>
            <h1 className="mt-4 text-[2.6rem] font-[780] leading-[0.96] tracking-[-0.048em] text-foreground sm:text-6xl lg:text-7xl">
              Building Real-World Crypto Utility
            </h1>
            <p className="mt-5 max-w-2xl text-lg font-semibold tracking-[-0.02em] text-foreground sm:text-xl">
              Founder & CEO, AMOTCX
            </p>
            <p className="mt-4 max-w-2xl text-base leading-7 text-muted-foreground sm:text-lg">
              Entrepreneur focused on solving real-world settlement and payout
              challenges through practical crypto infrastructure.
            </p>
            <div className="mt-7 flex flex-wrap gap-2">
              {["Indian Web3 entrepreneur", "Founder of AMOTCX", "USDT-INR settlements"].map(
                (item) => (
                  <span
                    key={item}
                    className="rounded-full border border-[var(--dashboard-chip-border)] bg-[var(--dashboard-chip-bg)] px-3 py-2 text-sm font-semibold text-foreground/80"
                  >
                    {item}
                  </span>
                ),
              )}
            </div>
          </div>
        </div>
      </section>

      <section className="px-4 pb-16 sm:px-6 lg:px-8">
        <div className="mx-auto grid max-w-6xl gap-5 lg:grid-cols-[1.05fr_0.95fr]">
          <article className="rounded-[2rem] border border-[var(--dashboard-panel-border)] bg-[var(--dashboard-panel-bg)] p-6 shadow-[var(--dashboard-panel-shadow)] sm:p-8">
            <SectionLabel>About</SectionLabel>
            <div className="mt-4 space-y-5 text-base leading-7 text-muted-foreground">
              <p>
                Adarsh Upadhyay is an Indian Web3 entrepreneur and founder of
                AMOTCX.
              </p>
              <p>
                After spending years around USDT-INR trading and OTC
                settlements, he identified a recurring problem: moving value
                between crypto and traditional financial systems remained
                unnecessarily complex, slow, and trust-dependent.
              </p>
              <p>
                To address these challenges, he founded AMOTCX, a platform
                focused on reliable crypto settlements, payout infrastructure,
                and real-world crypto utility.
              </p>
              <p>
                Rather than chasing hype, his focus is on building practical
                solutions that help users interact with crypto more efficiently
                and confidently.
              </p>
            </div>
          </article>

          <section className="rounded-[2rem] border border-[var(--dashboard-panel-border)] bg-[var(--dashboard-panel-bg)] p-6 shadow-[var(--dashboard-panel-shadow)] sm:p-8">
            <SectionLabel>Mission</SectionLabel>
            <h2 className="mt-4 text-3xl font-[760] tracking-[-0.038em] text-foreground sm:text-4xl">
              Making Crypto Useful Beyond Trading
            </h2>
            <div className="mt-6 grid gap-2">
              {focusAreas.map((area) => (
                <div
                  key={area}
                  className="flex items-center gap-3 rounded-2xl border border-[var(--dashboard-border-soft)] bg-[var(--dashboard-chip-bg)] px-4 py-3"
                >
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-sidebar-primary" />
                  <span className="text-sm font-semibold text-foreground/85">
                    {area}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>

        <div className="mx-auto mt-5 grid max-w-6xl gap-5 lg:grid-cols-[0.9fr_1.1fr]">
          <section className="rounded-[2rem] border border-[var(--dashboard-panel-border)] bg-[var(--dashboard-panel-bg)] p-6 shadow-[var(--dashboard-panel-shadow)] sm:p-8">
            <SectionLabel>Founder Journey</SectionLabel>
            <div className="mt-6 space-y-4">
              {journey.map((item, index) => (
                <div key={item} className="flex gap-4">
                  <div className="flex flex-col items-center">
                    <div className="flex h-8 w-8 items-center justify-center rounded-full border border-sidebar-primary/20 bg-sidebar-primary/12 text-xs font-bold text-sidebar-primary">
                      {index + 1}
                    </div>
                    {index < journey.length - 1 && (
                      <div className="mt-2 h-full min-h-6 w-px bg-[var(--dashboard-border-soft)]" />
                    )}
                  </div>
                  <p className="pt-1 text-sm font-semibold leading-6 text-foreground/85">
                    {item}
                  </p>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-[2rem] border border-[var(--dashboard-panel-border)] bg-[var(--dashboard-panel-bg)] p-6 shadow-[var(--dashboard-panel-shadow)] sm:p-8">
            <SectionLabel>Vision</SectionLabel>
            <blockquote className="mt-4 text-2xl font-[760] leading-tight tracking-[-0.038em] text-foreground sm:text-4xl">
              &ldquo;I believe the future of crypto adoption will be driven by products
              that solve real problems for real users.&rdquo;
            </blockquote>
            <div className="mt-6 space-y-5 text-base leading-7 text-muted-foreground">
              <p>
                The next generation of financial infrastructure should make
                moving between digital assets and traditional finance seamless,
                reliable, and accessible.
              </p>
              <p>That is the vision behind AMOTCX.</p>
            </div>
          </section>
        </div>

        <section className="mx-auto mt-5 max-w-6xl rounded-[2rem] border border-[var(--dashboard-panel-border)] bg-[var(--dashboard-panel-bg)] p-6 shadow-[var(--dashboard-panel-shadow)] sm:p-8">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <SectionLabel>Links</SectionLabel>
              <h2 className="mt-3 text-3xl font-[760] tracking-[-0.038em] text-foreground">
                Connect with Adarsh Upadhyay
              </h2>
            </div>
            <p className="max-w-md text-sm leading-6 text-muted-foreground">
              Official channels for AMOTCX and founder updates.
            </p>
          </div>
          <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {links.map((item) => (
              <Link
                key={item.label}
                href={item.href}
                target="_blank"
                rel="noreferrer"
                className="group flex min-h-24 flex-col justify-between rounded-2xl border border-[var(--dashboard-border-soft)] bg-[var(--dashboard-chip-bg)] p-4 transition duration-200 hover:-translate-y-0.5 hover:border-sidebar-primary/35"
              >
                <div className="flex items-center justify-between gap-3">
                  <item.icon className="h-5 w-5 text-sidebar-primary" />
                  <ArrowUpRight className="h-4 w-4 text-muted-foreground transition duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-sidebar-primary" />
                </div>
                <span className="mt-5 text-sm font-bold text-foreground">
                  {item.label}
                </span>
              </Link>
            ))}
          </div>
        </section>
      </section>
    </main>
  );
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-xs font-bold uppercase tracking-[0.16em] text-sidebar-primary">
      {children}
    </p>
  );
}
