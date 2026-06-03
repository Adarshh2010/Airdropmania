"use client";

/**
 * hero.tsx — single file, home page
 *
 * Original Hero section preserved exactly (phone mockup, QrPattern, RailBadge,
 * DashboardMockup, LiveSettlements, LiveRateText, trust stat cards, both CTAs).
 *
 * Below-fold sections appended (Framer Motion scroll reveals):
 *   1. SettlementFlow  — 4-step process
 *   2. TrustStats      — 6 animated metric cards
 *   3. InfraVisual     — OTC explainer + rail card visual
 *   4. TrustPillars    — 6-pillar security grid
 *   5. JourneyTimeline — milestone roadmap
 *   6. CtaBlock        — final CTA
 *
 * Typography: untouched — font-serif extrabold tracking-[-0.055em] everywhere.
 * Mobile-first: useInView margin "-40px", stagger 60ms, no 3D transforms.
 */

import { useRef, type ComponentProps, type ReactNode } from "react";
import Link from "next/link";
import { motion, useInView, type Variants } from "framer-motion";
import {
  ArrowRight,
  Headphones,
  CheckCircle,
  BadgeCheck,
  Building2,
  Smartphone,
  BadgeIndianRupee,
  Wallet,
  Shield,
  Zap,
  Lock,
  Globe,
  Users,
  TrendingUp,
  Star,
  ChevronRight,
  FileTextIcon,
  SendIcon,
  Wallet2,
  BadgeIndianRupeeIcon,
} from "lucide-react";
import { LiveSettlements } from "@/components/live-settlements";
import { LiveRatePreview, LiveRateText } from "@/components/live-rate-text";
import { TELEGRAM_SUPPORT_URL } from "@/lib/support-links";
import { APP_ROUTES } from "@/lib/domain";

/* ─────────────────────────────────────────────────────────────────
   MOTION VARIANTS
───────────────────────────────────────────────────────────────── */

const fadeUp: Variants = {
  hidden: { opacity: 0, y: 24 },
  visible: (i = 0) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1], delay: i * 0.06 },
  }),
};

const fadeIn: Variants = {
  hidden: { opacity: 0, scale: 0.96 },
  visible: (i = 0) => ({
    opacity: 1,
    scale: 1,
    transition: { duration: 0.42, ease: [0.22, 1, 0.36, 1], delay: i * 0.06 },
  }),
};

const slideLeft: Variants = {
  hidden: { opacity: 0, x: -20 },
  visible: (i = 0) => ({
    opacity: 1,
    x: 0,
    transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1], delay: i * 0.07 },
  }),
};

/* ─────────────────────────────────────────────────────────────────
   SCROLL-REVEAL WRAPPER
───────────────────────────────────────────────────────────────── */

function Reveal({
  children,
  className = "",
  stagger = false,
}: {
  children: ReactNode;
  className?: string;
  stagger?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: "-40px" });
  return (
    <motion.div
      ref={ref}
      initial="hidden"
      animate={inView ? "visible" : "hidden"}
      variants={
        stagger
          ? { visible: { transition: { staggerChildren: 0.06 } } }
          : undefined
      }
      className={className}
    >
      {children}
    </motion.div>
  );
}

/* ─────────────────────────────────────────────────────────────────
   SHARED PRIMITIVES — exact match to original hero
───────────────────────────────────────────────────────────────── */

const Button = ({
  children,
  className = "",
  ...props
}: ComponentProps<"button">) => (
  <button
    type="button"
    className={`inline-flex items-center justify-center px-6 py-3 rounded-xl font-medium transition-all ${className}`}
    {...props}
  >
    {children}
  </button>
);

function SectionLabel({ children }: { children: ReactNode }) {
  return (
    <div className="inline-flex items-center gap-2.5 rounded-full bg-white/90 px-4 py-2.5 shadow-[0_16px_45px_-30px_rgba(20,35,45,0.45)] ring-1 ring-border/70 mb-5 sm:mb-6">
      <BadgeCheck className="w-4 h-4 shrink-0 text-accent" />
      <span className="text-sm text-muted-foreground font-semibold leading-snug">
        {children}
      </span>
    </div>
  );
}

function GridTexture() {
  return (
    <div
      className="absolute inset-0 opacity-[0.025] pointer-events-none"
      style={{
        backgroundImage: `
          linear-gradient(oklch(0.35 0.05 60) 1px, transparent 1px),
          linear-gradient(90deg, oklch(0.35 0.05 60) 1px, transparent 1px)
        `,
        backgroundSize: "60px 60px",
      }}
    />
  );
}

/* ─────────────────────────────────────────────────────────────────
   ORIGINAL HERO INTERNALS — zero changes
───────────────────────────────────────────────────────────────── */

const trustStats = [
  {
    label: "BNB Chain",
    image: "/chains/bnb.png",
  },
  {
    label: "Ethereum",
    image: "/chains/eth.svg",
  },
  {
    label: "TRC20",
    image: "/chains/trc.png",
  },
  {
    label: "Solana",
    image: "/chains/sol.svg",
  },
];
const qrCells = Array.from({ length: 121 }, (_, index) => {
  const row = Math.floor(index / 11);
  const col = index % 11;
  const finder =
    (row < 3 && col < 3) ||
    (row < 3 && col > 7) ||
    (row > 7 && col < 3);
  return finder || (row * 7 + col * 5 + row * col) % 4 === 0;
});

function QrPattern() {
  return (
    <div className="grid size-20 grid-cols-11 gap-0.5 rounded-2xl bg-white p-2.5 shadow-inner ring-1 ring-border/70 sm:size-28 sm:gap-1 sm:p-3">
      {qrCells.map((active, index) => (
        <span
          key={index}
          className={`rounded-[3px] ${active ? "bg-foreground" : "bg-transparent"}`}
        />
      ))}
    </div>
  );
}

function RailBadge({
  className,
  icon,
  label,
  sublabel,
}: {
  className: string;
  icon: ReactNode;
  label: string;
  sublabel: string;
}) {
  return (
    <div
      className={`absolute z-20 rounded-2xl border-2 border-foreground/80 bg-white px-5 py-3 shadow-[8px_8px_0_rgba(81,66,244,0.35)] ${className}`}
    >
      <div className="flex items-center gap-3">
        <span className="flex size-9 items-center justify-center rounded-full bg-[#f2f0ff] text-[#5142f4]">
          {icon}
        </span>
        <div>
          <p className="text-lg font-extrabold tracking-[-0.03em] text-foreground">
            {label}
          </p>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-muted-foreground">
            {sublabel}
          </p>
        </div>
      </div>
    </div>
  );
}

function DashboardMockup() {
  return (
    <div className="relative mx-auto flex min-h-[220px] w-full max-w-xl items-center justify-center sm:min-h-[500px]">
      <div className="absolute inset-x-10 top-8 h-40 rounded-full bg-[#5142f4]/12 blur-3xl sm:top-20 sm:h-80" />
      <div className="absolute h-[190px] w-[190px] rounded-full border-2 border-[#5142f4]/45 sm:h-[360px] sm:w-[360px]" />
      <div className="absolute h-[140px] w-[140px] rounded-full border border-dashed border-[#5142f4]/35 sm:h-[270px] sm:w-[270px]" />

      <RailBadge
        className="left-0 top-28 hidden sm:block -rotate-6"
        icon={<Building2 className="h-5 w-5" />}
        label="IMPS"
        sublabel="Bank"
      />
      <RailBadge
        className="right-2 top-20 hidden sm:block rotate-3"
        icon={<Smartphone className="h-5 w-5" />}
        label="UPI"
        sublabel="Instant"
      />
      <RailBadge
        className="bottom-20 right-8 hidden sm:block -rotate-3"
        icon={<BadgeIndianRupee className="h-5 w-5" />}
        label="INR"
        sublabel="Payout"
      />

      <div className="relative z-10 w-[142px] rotate-[5deg] rounded-[1.75rem] border-[7px] border-neutral-950 bg-neutral-950 shadow-[0_35px_80px_-35px_rgba(19,16,48,0.65)] sm:w-[230px] sm:rounded-[2.4rem] sm:border-[10px]">
        <div className="rounded-[1.3rem] bg-white p-2.5 sm:rounded-[1.8rem] sm:p-4">
          <div className="mx-auto mb-2 h-3.5 w-14 rounded-full bg-neutral-950 sm:mb-4 sm:h-5 sm:w-20" />
          <div className="text-center">
            <p className="text-sm font-extrabold tracking-[-0.03em] text-foreground sm:text-lg">
              Scan & Sell
            </p>
            <p className="mt-1 text-[10px] font-semibold text-muted-foreground sm:text-xs">
              USDT to INR settlement
            </p>
          </div>

          <div className="mt-3 flex justify-center sm:mt-5">
            <QrPattern />
          </div>

          <div className="mx-auto mt-2 w-fit rounded-full border border-[#5142f4]/25 px-2 py-0.5 text-[9px] font-extrabold text-[#5142f4] sm:mt-4 sm:px-3 sm:py-1 sm:text-xs">
            Upload TX hash
          </div>

          <div className="mt-3 hidden space-y-1.5 rounded-2xl bg-secondary/70 p-2.5 sm:mt-6 sm:block sm:space-y-3 sm:p-4">
            <div className="flex items-center justify-between text-[10px] sm:text-xs">
              <span className="font-semibold text-muted-foreground">You sell</span>
              <span className="font-extrabold text-foreground">1,000 USDT</span>
            </div>
            <div className="flex items-center justify-between text-[10px] sm:text-xs">
              <span className="font-semibold text-muted-foreground">Rate</span>
              <LiveRateText className="font-extrabold text-foreground" />
            </div>
            <div className="h-px bg-border" />
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-muted-foreground">
                You receive
              </span>
              <LiveRatePreview className="text-sm font-extrabold text-accent sm:text-lg" />
            </div>
          </div>

          <div className="mt-3 flex h-8 items-center justify-center rounded-xl bg-[#5142f4] text-[11px] font-extrabold text-white shadow-lg shadow-[#5142f4]/20 sm:mt-4 sm:h-11 sm:text-sm">
            Confirm payout
          </div>
        </div>
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────────
   ██████  HERO SECTION — original, zero changes  ██████
───────────────────────────────────────────────────────────────── */

function HeroSection() {
  return (
    <section className="relative min-h-[100svh] flex items-center justify-center overflow-hidden pt-16 pb-8 sm:pt-24 sm:pb-10">
      <div className="absolute inset-0 mesh-bg" />

      <div
        className="absolute inset-0 opacity-[0.025]"
        style={{
          backgroundImage: `
            linear-gradient(oklch(0.35 0.05 60) 1px, transparent 1px),
            linear-gradient(90deg, oklch(0.35 0.05 60) 1px, transparent 1px)
          `,
          backgroundSize: "60px 60px",
        }}
      />

      <div className="absolute top-1/4 -left-40 w-[500px] h-[500px] bg-accent/20 rounded-full blur-[48px] pointer-events-none" />
      <div className="absolute bottom-1/4 -right-40 w-[600px] h-[600px] bg-primary/10 rounded-full blur-[56px] pointer-events-none" />
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[400px] bg-accent/10 rounded-full blur-[56px] pointer-events-none" />

      <div className="relative z-10 w-full max-w-7xl mx-auto px-5 sm:px-6 lg:px-8">
        <div className="grid lg:grid-cols-[1.05fr_0.95fr] gap-7 lg:gap-14 items-center">
          <div className="text-center lg:text-left">
            <div className="inline-flex max-w-full items-center justify-center gap-2.5 rounded-full bg-white/90 px-4 py-2.5 shadow-[0_16px_45px_-30px_rgba(20,35,45,0.45)] ring-1 ring-border/70 mb-5 sm:mb-6">
              <BadgeCheck className="w-4 h-4 shrink-0 text-accent" />
              <span className="text-sm text-muted-foreground font-semibold leading-snug">
                Trusted OTC settlement for{" "}
                <strong className="text-foreground">800+</strong> Indian clients
              </span>
            </div>

            <h1 className="font-serif text-[2.8rem] sm:text-5xl lg:text-6xl xl:text-[4.6rem] font-extrabold text-foreground leading-[0.98] tracking-[-0.055em]">
              Sell USDT
              <br />
              <span className="gradient-text">to INR</span> with
              <br />
              trusted payouts
            </h1>

            <p className="mt-5 hidden text-lg text-muted-foreground max-w-xl mx-auto leading-[1.65] sm:block lg:mx-0">
              OTC settlement so clean it feels like a product, not a chat
              thread. Three years of dealing experience, zero transaction fees,
              and fast INR payouts through CDM, UPI, IMPS, and bank rails.
            </p>
            <p className="mx-auto mt-5 max-w-sm text-[1.02rem] leading-[1.6] text-muted-foreground sm:hidden">
              Three years of dealing experience, zero fees, safe INR payouts,
              and refund support if anything goes wrong.
            </p>

            <div className="mt-5 hidden flex-wrap justify-center gap-2.5 sm:flex lg:justify-start">
              {[
                "100% safe payment process",
                "No bank-freeze worries",
                "Start with just 30$",
                "Gas fee covered by us",
              ].map((item) => (
                <span
                  key={item}

                  className="inline-flex items-center gap-1.5 rounded-full bg-white/75 px-3 py-1.5 text-sm text-muted-foreground ring-1 ring-border/70 shadow-sm"
                >
                  <CheckCircle className="w-3.5 h-3.5 text-accent" />
                  {item}
                </span>
              ))}
            </div>

            <div className="mt-3 lg:hidden">
              <DashboardMockup />
            </div>

            <div className="mt-4 flex flex-col sm:flex-row items-center justify-center lg:mt-7 lg:justify-start gap-3.5">
              <Link
                href={APP_ROUTES.register}
                className="w-full sm:w-auto"
              >
                <Button className="w-full bg-[#5142f4] hover:bg-[#4435e8] text-white px-8 py-6 text-base rounded-2xl shadow-xl shadow-[#5142f4]/20 transition-all duration-200 group hover:-translate-y-0.5 sm:w-auto">
                  Start Selling USDT
                  <ArrowRight className="ml-2 w-5 h-5 group-hover:translate-x-1 transition-transform" />
                </Button>
              </Link>
              <Link
                href={TELEGRAM_SUPPORT_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full sm:w-auto"
              >
                <Button className="w-full px-8 py-6 text-base rounded-2xl border border-border bg-white/90 hover:bg-white transition-all duration-200 group shadow-sm sm:w-auto">
                  <Headphones className="mr-2 w-5 h-5" />
                  Talk to Support
                </Button>
              </Link>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3 sm:hidden">
              {[
                "100% safe payments",
                "No bank-freeze worries",
                "Highest rates always",
                "Gas fee covered",
              ].map((item) => (
                <div
                  key={item}
                  className="rounded-2xl bg-white/92 p-3 text-left shadow-[0_14px_36px_-28px_rgba(20,35,45,0.55)] ring-1 ring-border/70"
                >
                  <CheckCircle className="mb-2 h-4 w-4 text-accent" />
                  <p className="text-sm font-bold leading-snug text-foreground">
                    {item}
                  </p>
                </div>
              ))}
            </div>

            <div className="mt-7 grid grid-cols-4 gap-2 sm:mt-9 sm:gap-4">
              {trustStats.map((stat) => (
                <div key={stat.label} className="flex min-w-0 flex-col items-center gap-2 sm:gap-3">
                  <img
                    src={stat.image}
                    alt={stat.label}
                    className="h-8 w-8 object-contain sm:h-10 sm:w-10"
                  />

                  <p className="max-w-full truncate text-center text-[0.7rem] font-semibold leading-tight text-foreground sm:text-sm">
                    {stat.label}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="relative hidden flex-col items-center gap-4 lg:flex">
            <DashboardMockup />
            <LiveSettlements />
            <div className="w-full max-w-md premium-card rounded-2xl p-3.5 flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-blue-50 flex items-center justify-center flex-shrink-0">
                <Wallet className="w-4 h-4 text-blue-600" />
              </div>
              <div className="flex-1">
                <p className="text-sm font-bold text-foreground">
                  CDM recommended for primary settlement
                </p>
                <p className="text-xs text-muted-foreground">
                  UPI, IMPS, and bank rails remain available
                </p>
              </div>
              <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 opacity-90" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ─────────────────────────────────────────────────────────────────
   1. SETTLEMENT FLOW
───────────────────────────────────────────────────────────────── */

const flowSteps = [
  {
    num: "01",
    icon: FileTextIcon,
    title: "Create order",
    desc: "Pick your amount. Rate locks in immediately — no surprises.",
    accent: "bg-[#e8fff1] text-[#16c964] border border-[#b6f3cc]",
    
  },
  {
    num: "02",
    icon: SendIcon,
    title: "Deposit USDT",
    desc: "Add funds to dedicated wallet and upload the TX hash. and get funds added in your otc account.",
    accent: "bg-blue-50 text-blue-600",
    
  },
  {
    num: "03",
    icon: Wallet2,
    title: "We verify",
    desc: "Blockchain confirmation triggers automatic payout preparation",
    accent: "bg-emerald-50 text-emerald-600",
    
  },
  {
    num: "04",
    icon: BadgeIndianRupeeIcon,
    title: "Receive INR",
    desc: "INR lands in your account via UPI, IMPS, CDM, or bank transfer.",
    accent: "bg-amber-50 text-amber-600",
    
  },
];

function SettlementFlow() {
  return (
    <section className="relative py-16 sm:py-24 overflow-hidden">
      <div className="absolute inset-0 mesh-bg opacity-60" />
      <GridTexture />
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[200px] bg-accent/10 rounded-full blur-[56px] pointer-events-none" />

      <div className="relative z-10 w-full max-w-7xl mx-auto px-5 sm:px-6 lg:px-8">
        <Reveal className="text-center mb-10 sm:mb-14">
          <motion.div variants={fadeUp} custom={0}>
           
          </motion.div>
          <motion.h2
            variants={fadeUp}
            custom={1}
            className="font-serif text-[1.9rem] sm:text-4xl lg:text-5xl font-extrabold text-foreground tracking-[-0.045em] leading-[1.05]"
          >
            Settlement in{" "}
            <span className="gradient-text">four clean steps</span>
          </motion.h2>
          <motion.p
            variants={fadeUp}
            custom={2}
            className="mt-3 text-base sm:text-lg text-muted-foreground max-w-xl mx-auto leading-[1.65]"
          >
            No back-and-forth DMs. No rate renegotiation. A single flow that
            works every time.
          </motion.p>
        </Reveal>

        <Reveal stagger className="relative">
          {/* Desktop connector line */}
          <div className="absolute top-[3.25rem] left-[12.5%] right-[12.5%] h-px bg-border hidden lg:block" />

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {flowSteps.map((step, i) => {
              const Icon = step.icon;
              return (
                <motion.div
                  key={step.num}
                  variants={fadeIn}
                  custom={i}
                  className="group premium-card hover-lift rounded-2xl p-4 sm:p-6 flex flex-col gap-4 relative overflow-hidden"
                >
                  <span className="absolute top-3 right-4 text-5xl font-extrabold font-serif text-foreground/[0.04] select-none leading-none pointer-events-none">
                    {step.num}
                  </span>
                  <div className="relative">
                    <span
                      className="w-12 h-12 rounded-2xl bg-accent/10 flex items-center justify-center ring-1 ring-accent/15 group-hover:bg-accent/20 transition-colors">
                    
                      <Icon className="w-5 h-5" />
                    </span>
                    <span
                      className="absolute -bottom-[1.85rem] left-1/2 hidden size-3 -translate-x-1/2 rounded-full ring-4 ring-background lg:flex"
                    />
                  </div>
                  <div className="mt-2">
                    <p className="font-extrabold text-foreground tracking-[-0.03em] leading-snug">
                      {step.title}
                    </p>
                    <p className="mt-1.5 text-sm text-muted-foreground leading-[1.6]">
                      {step.desc}
                    </p>
                  </div>
                  <div className="mt-auto flex items-center gap-1 text-xs font-bold text-accent opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                    Step {i + 1} <ChevronRight className="w-3.5 h-3.5" />
                  </div>
                </motion.div>
              );
            })}
          </div>
        </Reveal>
            </div>
  </section>
  );
}

/* ─────────────────────────────────────────────────────────────────
   2. TRUST STATS
───────────────────────────────────────────────────────────────── */

const metrics = [
  { value: "3", suffix: " yrs", label: "Dealing experience", icon: Star },
  { value: "₹4cr", suffix: "+", label: "Volume settled", icon: TrendingUp },
  { value: "800", suffix: "+", label: "Clients served", icon: Users },
  { value: "0", suffix: " fee", label: "Platform charge", icon: Zap },
  { value: "100", suffix: "%", label: "Safety guarantee", icon: Shield },
  { value: "<15", suffix: "m", label: "Avg settlement", icon: Zap },
];

function TrustStats() {
  return (
    <section className="relative py-16 sm:py-20 overflow-hidden">
      <div className="absolute bottom-0 -right-40 w-[500px] h-[400px] bg-primary/10 rounded-full blur-[56px] pointer-events-none" />

      <div className="relative z-10 w-full max-w-7xl mx-auto px-5 sm:px-6 lg:px-8">
        <Reveal className="text-center mb-10">
          <motion.div variants={fadeUp} custom={0}>
            <SectionLabel>By the numbers</SectionLabel>
          </motion.div>
          <motion.h2
            variants={fadeUp}
            custom={1}
            className="font-serif text-[1.9rem] sm:text-4xl lg:text-5xl font-extrabold text-foreground tracking-[-0.045em] leading-[1.05]"
          >
            Years of doing this{" "}
            <span className="gradient-text">right</span>
          </motion.h2>
        </Reveal>

        <Reveal
          stagger
          className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4"
        >
          {metrics.map((m, i) => {
            const Icon = m.icon;
            return (
              <motion.div
                key={m.label}
                variants={fadeIn}
                custom={i}
                className="premium-card hover-lift rounded-2xl p-4 sm:p-5 flex flex-col items-center text-center gap-1.5"
              >
                <span className="flex size-8 items-center justify-center rounded-xl bg-[#f2f0ff] text-[#5142f4] mb-0.5">
                  <Icon className="w-4 h-4" />
                </span>
                <p className="font-serif text-2xl sm:text-3xl font-extrabold text-foreground tracking-[-0.04em] leading-none">
                  {m.value}
                  <span className="text-accent">{m.suffix}</span>
                </p>
                <p className="text-[11px] text-muted-foreground font-semibold leading-snug">
                  {m.label}
                </p>
              </motion.div>
            );
          })}
        </Reveal>
      </div>
    </section>
  );
}

/* ─────────────────────────────────────────────────────────────────
   3. INFRA VISUAL
───────────────────────────────────────────────────────────────── */

function InfraVisual() {
  return (
    <section className="relative py-16 sm:py-24 overflow-hidden">
      <div className="absolute inset-0 mesh-bg opacity-50" />
      <GridTexture />
      <div className="absolute top-1/2 -left-40 w-[500px] h-[500px] bg-accent/15 rounded-full blur-[48px] pointer-events-none" />

      <div className="relative z-10 w-full max-w-7xl mx-auto px-5 sm:px-6 lg:px-8">
        <div className="grid lg:grid-cols-2 gap-10 lg:gap-20 items-center">
          <Reveal>
            <motion.div variants={fadeUp} custom={0} >
              <SectionLabel>Flexible payments</SectionLabel>
            </motion.div>
            <motion.h2
              variants={fadeUp}
              custom={1}
              className="font-serif text-[1.9rem] sm:text-4xl lg:text-5xl font-extrabold text-foreground tracking-[-0.045em] leading-[1.05]"
            >
              Multiple payout methods, 
              <br />
              <span className="gradient-text">One seamless experience</span>
            </motion.h2>
           
            <motion.div
              variants={fadeUp}
              custom={3}
              className="mt-5 space-y-3 gap-4"
            >
              {[
                "Choose UPI, IMPS, CDM or bank transfer",
                "Rate locked on order creation — no last-minute changes",
                "Fast processing with verified bank-side handling",
                "Full refund if settlement fails on our end",
                
              ].map((item) => (
                <div key={item} className="flex items-start gap-3">
                  <CheckCircle className="w-4 h-4 text-accent shrink-0 mt-0.5" />
                  <p className="text-sm font-semibold text-foreground">{item}</p>
                </div>
              ))}
            </motion.div>
          </Reveal>

          <Reveal>
            <motion.div
              variants={fadeIn}
              custom={1}
              className="relative w-full max-w-sm mx-auto"
            >
              <div
                className="absolute -top-3 -right-3 w-full rounded-2xl border-2 border-foreground/10 bg-white/50 h-full"
                style={{ zIndex: 0 }}
              />
              <div className="relative z-10 rounded-2xl border-2 border-foreground/80 bg-white p-5 shadow-[8px_8px_0_rgba(81,66,244,0.35)]">
                <div className="flex items-center gap-3 mb-5">
                  <span className="flex size-10 items-center justify-center rounded-full bg-[#f2f0ff] text-[#5142f4]">
                    <Shield className="w-5 h-5" />
                  </span>
                  <div>
                    <p className="text-[1.15rem] sm:text-[1.45rem] font-[650] tracking-[-0.035em] leading-[1.05]">
                       Secure settlements
                    </p>
                    <p className="text-xs font-bold uppercase tracking-[0.14em] text-muted-foreground">
                      Every order protected
                    </p>
                  </div>
                </div>

                <div className="space-y-2.5">
                  {[
                    { rail: "UPI", time: "~ instant", color: "bg-emerald-500", icon: Smartphone },
                    { rail: "IMPS", time: "~5 min", color: "bg-blue-500", icon: Building2 },
                    { rail: "Bank Transfer", time: "~10 min", color: "bg-amber-500", icon: Wallet },
                    { rail: "CDM", time: "~45 min", color: "bg-violet-500", icon: BadgeIndianRupee },
                    
                  ].map(({ rail, time, color, icon: RailIcon }, idx) => (
                    <motion.div
                      key={rail}
                      variants={slideLeft}
                      custom={idx + 2}
                      className="flex items-center justify-between rounded-xl bg-secondary/60 px-4 py-2.5"
                    >
                      <div className="flex items-center gap-2.5">
                        <span className={`w-2 h-2 rounded-full ${color} shrink-0`} />
                        <RailIcon className="w-3.5 h-3.5 text-muted-foreground" />
                        <span className="text-sm font-bold text-foreground">
                          {rail}
                        </span>
                      </div>
                      <span className="text-xs font-semibold text-muted-foreground">
                        {time}
                      </span>
                    </motion.div>
                  ))}
                </div>

                <motion.div
                  variants={fadeUp}
                  custom={6}
                  className="mt-4 flex items-center gap-2 rounded-xl bg-[#f2f0ff] px-4 py-3"
                >
                  <BadgeCheck className="w-4 h-4 text-[#5142f4] shrink-0" />
                  <p className="text-xs font-bold text-[#5142f4]">
                     Get hassle free payouts
                  </p>
                </motion.div>
              </div>
            </motion.div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

/* ─────────────────────────────────────────────────────────────────
   4. TRUST PILLARS
───────────────────────────────────────────────────────────────── */

const pillars = [
  {
    icon: Shield,
    title: "100% refund guarantee",
    desc: "If we fail to settle, you get every rupee back. No exceptions, no fine print.",
    accent: "text-[#5142f4] bg-[#f2f0ff]",
  },
  {
    icon: Lock,
    title: "Protected payouts",
    desc: "All payouts route through accounts built specifically for OTC settlement.",
    accent: "text-emerald-600 bg-emerald-50",
  },
  {
    icon: TrendingUp,
    title: "Best rates always",
    desc: "Real time live INR rates. Benchmarked through our servers.",
    accent: "text-blue-600 bg-blue-50",
  },
  
  {
    icon: Star,
    title: "Reputation-backed",
    desc: "Zero defaults. Our reputation is the product — we protect it fiercely.",
    accent: "text-rose-600 bg-rose-50",
  },
];

function TrustPillars() {
  return (
    <section className="relative py-16 sm:py-24 overflow-hidden">
      <div className="absolute top-1/2 -right-40 w-[500px] h-[600px] bg-accent/10 rounded-full blur-[56px] pointer-events-none" />

      <div className="relative z-10 w-full max-w-7xl mx-auto px-5 sm:px-6 lg:px-8">
        <Reveal className="text-center mb-10">
          <motion.div variants={fadeUp} custom={0}>
            <SectionLabel>Why traders trust us</SectionLabel>
          </motion.div>
          <motion.h2
            variants={fadeUp}
            custom={1}
            className="font-serif text-[1.9rem] sm:text-4xl lg:text-5xl font-extrabold text-foreground tracking-[-0.045em] leading-[1.05]"
          >
            Security{" "}
            <span className="gradient-text">baked in</span>,
            <br className="hidden sm:block" /> not bolted on
          </motion.h2>
        </Reveal>

        <Reveal stagger className="grid grid-cols-2 gap-3 sm:grid-cols-2 lg:grid-cols-3 sm:gap-4 leading-tight">
          {pillars.map((p, i) => {
            const Icon = p.icon;
            return (
              <motion.div
                key={p.title}
                variants={fadeIn}
                custom={i}
                className="premium-card hover-lift rounded-2xl p-5 sm:p-8 flex flex-col gap-3.5"
              >
                <span
                  className={`flex size-9 sm:size-11 items-center justify-center rounded-xl sm:rounded-2xl ${p.accent}`}
                >
                  <Icon className="w-5 h-5" />
                </span>
                <div>
                  <p className="text-[1.1rem] sm:text-[1.45rem] font-[650] tracking-[-0.035em] leading-[1.05]">
                    {p.title}
                  </p>
                  <p className="mt-1.5 text-sm text-muted-foreground leading-[1.6]">
                    {p.desc}
                  </p>
                </div>
              </motion.div>
            );
          })}
        </Reveal>
      </div>
    </section>
  );
}

/* ─────────────────────────────────────────────────────────────────
   5. JOURNEY TIMELINE
───────────────────────────────────────────────────────────────── */

const milestones = [
  {
    period: "2022",
    title: "First trade settled",
    desc: "Started with a handful of clients, manual verification, and a commitment to zero platform fees.",
    status: "done" as const,
  },
  {
    period: "2023",
    title: "₹1cr volume milestone",
    desc: "Crossed ₹1 crore settled. Added IMPS and CDM alongside UPI to serve more clients.",
    status: "done" as const,
  },
  {
    period: "Early 2024",
    title: "Several new clients onboarded",
    desc: "Built self-serve order dashboard, live rate preview, and secured transaction flow.",
    status: "done" as const,
  },
  {
    period: "2024",
    title: "₹4cr+ total volume",
    desc: "Launched refund guarantee policy, expanded settlement capacity and added human support.",
    status: "done" as const,
  },
  {
    period: "Now",
    title: "Full product launch",
    desc: "Automated on-chain verification, real-time rate locking, and the dashboard you're using today.",
    status: "current" as const,
  },
  {
    period: "2025–26",
    title: "Institutional rails",
    desc: "RTGS support, API access for high-volume traders, and multi-asset settlement coming soon.",
    status: "upcoming" as const,
  },
];

function JourneyTimeline() {
  return (
    <section className="relative py-16 sm:py-24 overflow-hidden">
      <div className="absolute inset-0 mesh-bg opacity-60" />
      <GridTexture />
      <div className="absolute bottom-0 left-1/3 w-[400px] h-[300px] bg-primary/10 rounded-full blur-[48px] pointer-events-none" />

      <div className="relative z-10 w-full max-w-4xl mx-auto px-5 sm:px-6 lg:px-8">
        <Reveal className="text-center mb-12">
          <motion.div variants={fadeUp} custom={0}>
            <SectionLabel>Our journey</SectionLabel>
          </motion.div>
          <motion.h2
            variants={fadeUp}
            custom={1}
            className="font-serif text-[1.9rem] sm:text-4xl lg:text-5xl font-extrabold text-foreground tracking-[-0.045em] leading-[1.05]"
          >
            Built slowly,{" "}
            <span className="gradient-text">deliberately</span>
          </motion.h2>
          <motion.p
            variants={fadeUp}
            custom={2}
            className="mt-3 text-base sm:text-lg text-muted-foreground max-w-xl mx-auto leading-[1.65]"
          >
            Three years of compounding trust — one settlement at a time.
          </motion.p>
        </Reveal>

        <div className="relative">
          <div className="absolute left-[18px] sm:left-[22px] top-2 bottom-2 w-px bg-border" />
          <div className="space-y-5 sm:space-y-6">
            {milestones.map((m, i) => (
              <Reveal key={m.period}>
                <motion.div
                  variants={slideLeft}
                  custom={i}
                  className="flex gap-5 sm:gap-7"
                >
                  <div className="relative flex-shrink-0 flex items-start pt-1">
                    <span
                      className={`relative z-10 flex size-[14px] sm:size-4 rounded-full mt-0.5 ring-4 ring-background ${
                        m.status === "done"
                          ? "bg-accent"
                          : m.status === "current"
                          ? "bg-white border-2 border-accent shadow-[0_0_0_4px_rgba(81,66,244,0.18)]"
                          : "bg-white border-2 border-border"
                      }`}
                    />
                  </div>
                  <div
                    className={`flex-1 rounded-2xl p-4 sm:p-5 border-2 ${
                      m.status === "current"
                        ? "border-[#5142f4]/60 bg-white shadow-[4px_4px_0_rgba(81,66,244,0.2)]"
                        : m.status === "upcoming"
                        ? "border-border/50 bg-white/60 opacity-70"
                        : "border-border/40 bg-white/90"
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-1.5">
                      <span
                        className={`text-[10px] font-bold uppercase tracking-[0.14em] rounded-full px-2.5 py-0.5 ${
                          m.status === "current"
                            ? "bg-[#5142f4] text-white"
                            : m.status === "upcoming"
                            ? "bg-secondary text-muted-foreground"
                            : "bg-accent/10 text-accent"
                        }`}
                      >
                        {m.status === "current"
                          ? "Now"
                          : m.status === "upcoming"
                          ? "Upcoming"
                          : m.period}
                      </span>
                    </div>
                    <p className="text-[1.15rem] sm:text-[1.45rem] font-[650] tracking-[-0.035em] leading-[1.05]">
                      {m.title}
                    </p>
                    <p className="mt-1 text-xs sm:text-sm text-muted-foreground leading-[1.6]">
                      {m.desc}
                    </p>
                  </div>
                </motion.div>
              </Reveal>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/* ─────────────────────────────────────────────────────────────────
   ██████  PAGE EXPORT  ██████
───────────────────────────────────────────────────────────────── */

export function Hero() {
  return (
    <>
      <HeroSection />
      <SettlementFlow />
      <TrustStats />
      <InfraVisual />
      <TrustPillars />
      <JourneyTimeline />
      
    </>
  );
}
