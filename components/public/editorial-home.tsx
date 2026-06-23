"use client";

import { useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  Banknote,
  Building2,
  Clock3,
  Code2,
  FileCheck2,
  Headphones,
  Landmark,
  RadioTower,
  ScanLine,
  ShieldCheck,
  Smartphone,
  WalletCards,
} from "lucide-react";
import { motion, useReducedMotion, useScroll, useTransform } from "framer-motion";
import { Button } from "@/components/ui/button";
import { LiveRateText } from "@/components/live-rate-text";
import { DashboardMockup } from "@/components/hero";
import { APP_ROUTES } from "@/lib/domain";
import { TELEGRAM_SUPPORT_URL } from "@/lib/support-links";

const networks = [
  ["TRC20", "/chains/trc.png"],
  ["BEP20", "/chains/bnb.png"],
  ["ERC20", "/chains/eth.svg"],
  ["Solana", "/chains/sol.svg"],
  ["Base", "/chains/base.svg"],
] as const;

const steps = [
  ["01", "Create an order", "Enter the amount and review the live INR rate before proceeding.", FileCheck2],
  ["02", "Send supported funds", "Use the asset and network shown in the order workspace.", WalletCards],
  ["03", "Track verification", "AMOTCX records the transfer and keeps the status visible.", ScanLine],
  ["04", "Receive INR", "Follow payout progress to your selected destination.", Landmark],
] as const;

function Eyebrow({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-sidebar-primary">
      <span className="h-px w-6 bg-sidebar-primary" />
      {children}
    </p>
  );
}

function Reveal({ children, className = "", delay = 0 }: { children: React.ReactNode; className?: string; delay?: number }) {
  const reduceMotion = useReducedMotion();
  return (
    <motion.div
      initial={reduceMotion ? false : { opacity: 0, y: 14 }}
      whileInView={reduceMotion ? undefined : { opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-70px" }}
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1], delay }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

function SettlementRouteScene() {
  const reduceMotion = useReducedMotion();
  return (
    <div className="relative min-h-[420px] overflow-hidden border-y editorial-rule bg-[#0b1512] text-white lg:min-h-[620px] lg:border">
      <div className="editorial-grid absolute inset-0 opacity-35" />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_58%_48%,rgba(74,154,184,0.18),transparent_32%),radial-gradient(circle_at_20%_20%,rgba(62,145,109,0.16),transparent_30%)]" />
      <svg aria-hidden="true" className="absolute inset-0 h-full w-full" viewBox="0 0 800 620" preserveAspectRatio="xMidYMid slice">
        <path d="M70 180 C220 180 230 310 390 310 S570 190 750 190" fill="none" stroke="rgba(112,185,155,.28)" strokeWidth="1.5" />
        <path d="M80 450 C230 450 250 330 390 330 S570 445 740 445" fill="none" stroke="rgba(112,184,213,.25)" strokeWidth="1.5" />
        <motion.circle
          className="hidden sm:block"
          cx="70" cy="180" r="5" fill="#70b99b"
          animate={reduceMotion ? undefined : { offsetDistance: ["0%", "100%"] }}
          style={{ offsetPath: "path('M70 180 C220 180 230 310 390 310 S570 190 750 190')" }}
          transition={{ duration: 6, repeat: Infinity, ease: "linear" }}
        />
      </svg>

      <div className="absolute left-5 top-8 border border-white/12 bg-white/[0.06] px-4 py-3 backdrop-blur-sm sm:left-8 sm:top-10">
        <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-white/45">Input rail</p>
        <p className="mt-1 font-display text-lg font-semibold">USDT / USDC</p>
      </div>
      <div className="absolute bottom-8 right-5 border border-white/12 bg-white/[0.06] px-4 py-3 backdrop-blur-sm sm:bottom-10 sm:right-8">
        <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-white/45">Payout rail</p>
        <p className="mt-1 font-display text-lg font-semibold">INR / Bank</p>
      </div>

      <div className="absolute inset-0 z-10 flex items-center justify-center px-5 pt-8 sm:px-8">
        <div className="w-full max-w-2xl scale-[0.92] sm:scale-100">
          <DashboardMockup />
        </div>
      </div>

      <div className="absolute bottom-5 left-5 z-20 hidden border border-white/12 bg-[#101d19]/92 px-4 py-3 backdrop-blur-sm sm:block">
        <p className="font-mono text-[10px] uppercase tracking-[0.15em] text-emerald-200/60">Current rate</p>
        <LiveRateText className="mt-1 block font-mono text-sm font-semibold text-white" />
      </div>
    </div>
  );
}

export function EditorialHero() {
  return (
    <section className="relative overflow-hidden border-b editorial-rule pt-24 lg:pt-28">
      <div className="editorial-grid absolute inset-0 opacity-55" />
      <div className="relative mx-auto max-w-7xl px-4 pb-14 sm:px-6 lg:px-8 lg:pb-20">
        <div className="max-w-4xl pt-10 lg:pt-16">
          <Reveal>
            <Eyebrow>Stablecoin settlement for India</Eyebrow>
            <h1 className="mt-5 max-w-4xl font-display text-[2.8rem] font-semibold leading-[0.98] tracking-[-0.045em] text-foreground sm:text-6xl lg:text-[4.8rem]">
              Move USDT to INR with confidence.
            </h1>
            <p className="mt-6 max-w-2xl text-base leading-7 text-muted-foreground sm:text-xl sm:leading-8">
              Preview the rate, add supported stablecoins to your wallet, follow verification, and track INR payout from one clear workspace.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Button asChild className="h-12 rounded-lg bg-sidebar-primary px-6 text-base font-bold hover:bg-sidebar-primary/90">
                <Link href={APP_ROUTES.register}>Start settlement <ArrowRight className="h-4 w-4" /></Link>
              </Button>
              <Button asChild variant="outline" className="h-12 rounded-lg bg-background/72 px-6 text-base font-bold">
                <Link href={TELEGRAM_SUPPORT_URL} target="_blank" rel="noreferrer"><Headphones className="h-4 w-4" />Talk to support</Link>
              </Button>
            </div>
          </Reveal>
        </div>
      </div>
      <div className="relative mx-auto max-w-[96rem] lg:px-8"><SettlementRouteScene /></div>

      <div className="border-t editorial-rule bg-background/55">
        <div className="mx-auto grid max-w-7xl divide-y editorial-rule px-4 sm:px-6 md:grid-cols-[1fr_1fr] md:divide-x md:divide-y-0 lg:px-8">
          <div className="py-8 md:pr-10">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.15em] text-muted-foreground">Supported networks</p>
            <div className="mt-4 flex flex-wrap gap-5">
              {networks.map(([label, src]) => <div key={label} className="flex items-center gap-2 text-sm font-semibold"><Image src={src} alt="" width={24} height={24} className="h-6 w-6 object-contain" />{label}</div>)}
            </div>
          </div>
          <div className="py-8 md:pl-10">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.15em] text-muted-foreground">Payout destinations</p>
            <div className="mt-4 flex flex-wrap gap-x-6 gap-y-3 text-sm font-semibold">
              <span className="flex items-center gap-2"><Smartphone className="h-4 w-4 text-sidebar-primary" />UPI</span>
              <span className="flex items-center gap-2"><Building2 className="h-4 w-4 text-sidebar-primary" />IMPS</span>
              <span className="flex items-center gap-2"><Banknote className="h-4 w-4 text-sidebar-primary" />Bank transfer</span>
              <span className="flex items-center gap-2"><Landmark className="h-4 w-4 text-sidebar-primary" />CDM</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export function SettlementStory() {
  const target = useRef<HTMLElement>(null);
  const reduceMotion = useReducedMotion();
  const { scrollYProgress } = useScroll({ target, offset: ["start 70%", "end 45%"] });
  const scaleX = useTransform(scrollYProgress, [0, 1], [0, 1]);
  return (
    <section ref={target} id="features" className="border-b editorial-rule px-4 py-16 sm:px-6 lg:px-8 lg:py-28">
      <div className="mx-auto max-w-7xl">
        <Reveal className="grid gap-5 lg:grid-cols-[0.7fr_1fr] lg:items-end">
          <div><Eyebrow>How it works</Eyebrow><h2 className="mt-4 font-display text-3xl font-semibold tracking-[-0.035em] sm:text-5xl">Four states. One visible settlement.</h2></div>
          <p className="max-w-2xl text-base leading-7 text-muted-foreground lg:justify-self-end lg:text-lg">The interface keeps amount, network, verification, and payout status readable throughout the process.</p>
        </Reveal>
        <div className="relative mt-12 grid border-y editorial-rule lg:grid-cols-4 lg:divide-x">
          <motion.div aria-hidden className="absolute inset-x-0 top-0 hidden h-0.5 origin-left bg-sidebar-primary lg:block" style={{ scaleX: reduceMotion ? 1 : scaleX }} />
          {steps.map(([num, title, text, Icon], index) => (
            <Reveal key={num} delay={index * 0.03} className="border-b editorial-rule p-6 last:border-b-0 lg:border-b-0 lg:p-7">
              <div className="flex items-center justify-between"><span className="font-mono text-xs text-muted-foreground">{num}</span><Icon className="h-5 w-5 text-sidebar-primary" /></div>
              <h3 className="mt-12 font-display text-xl font-semibold tracking-[-0.025em]">{title}</h3>
              <p className="mt-3 text-sm leading-6 text-muted-foreground">{text}</p>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

const capabilities = [
  ["Rate clarity", "Review the current conversion rate before creating an order.", Clock3],
  ["Network verification", "Keep the selected asset, network, and transfer reference together.", ShieldCheck],
  ["Payout tracking", "Follow operational status instead of relying on disconnected messages.", RadioTower],
  ["Human support", "Reach the support team when a transfer requires manual review.", Headphones],
] as const;

export function CapabilityBand() {
  return (
    <section className="border-y editorial-rule bg-[#0b1512] px-4 py-16 text-white sm:px-6 lg:px-8 lg:py-28">
      <div className="mx-auto max-w-7xl">
        <Reveal className="grid gap-8 lg:grid-cols-[0.8fr_1.2fr]">
          <div><Eyebrow>Operational clarity</Eyebrow><h2 className="mt-4 max-w-xl font-display text-3xl font-semibold tracking-[-0.035em] sm:text-5xl">Built around the moments where trust matters.</h2></div>
          <div className="divide-y divide-white/12 border-y border-white/12">
            {capabilities.map(([title, text, Icon]) => <div key={title} className="grid gap-3 py-5 sm:grid-cols-[48px_180px_1fr] sm:items-center"><Icon className="h-5 w-5 text-emerald-200" /><h3 className="font-display text-lg font-semibold">{title}</h3><p className="text-sm leading-6 text-white/55">{text}</p></div>)}
          </div>
        </Reveal>
      </div>
    </section>
  );
}

export function DeveloperBridge() {
  return (
    <section className="border-y editorial-rule bg-secondary/20 px-4 py-10 sm:px-6 lg:px-8">
      <Reveal className="mx-auto flex max-w-7xl flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex max-w-3xl items-start gap-4">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center border editorial-rule bg-background text-sidebar-primary"><Code2 className="h-5 w-5" /></span>
          <div>
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.15em] text-sidebar-primary">For product teams</p>
            <h2 className="mt-1 font-display text-xl font-semibold tracking-[-0.025em] sm:text-2xl">Building a wallet, exchange, broker, bot, or fintech app?</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">Test authenticated rates and non-binding quotes in the AMOTCX developer sandbox.</p>
          </div>
        </div>
        <Button asChild variant="outline" className="h-11 shrink-0 rounded-lg bg-background"><Link href="/developers">Explore developers <ArrowRight className="h-4 w-4" /></Link></Button>
      </Reveal>
    </section>
  );
}
