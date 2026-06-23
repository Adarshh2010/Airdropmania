"use client";

import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";
import Link from "next/link";
import Image from "next/image";
import { motion, useInView, useReducedMotion, type Variants } from "framer-motion";
import {
  ArrowRight,
  Headphones,
  CheckCircle,
  BadgeCheck,
  Building2,
  Smartphone,
  BadgeIndianRupee,
  Shield,
  ChevronRight,
  FileTextIcon,
  Wallet2,
  BadgeIndianRupeeIcon,
  UsersRound,
  TrendingUp,
  Gift,
  BriefcaseBusiness,
  Store,
  WalletCards,
} from "lucide-react";
import { LiveSettlements } from "@/components/live-settlements";
import { LiveRatePreview, LiveRateText } from "@/components/live-rate-text";
import { SwpHomeSection } from "@/components/swp-home-section";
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
    transition: { duration: 0.24, ease: [0.22, 1, 0.36, 1], delay: i * 0.035 },
  }),
};

const fadeIn: Variants = {
  hidden: { opacity: 0, scale: 0.96 },
  visible: (i = 0) => ({
    opacity: 1,
    scale: 1,
    transition: { duration: 0.22, ease: [0.22, 1, 0.36, 1], delay: i * 0.035 },
  }),
};

const slideLeft: Variants = {
  hidden: { opacity: 0, x: -20 },
  visible: (i = 0) => ({
    opacity: 1,
    x: 0,
    transition: { duration: 0.24, ease: [0.22, 1, 0.36, 1], delay: i * 0.04 },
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
  const inView = useInView(ref, {
    once: false,
    amount: 0.18,
    margin: "0px 0px -16% 0px",
  });
  const reduceMotion = useReducedMotion();
  const [motionReady, setMotionReady] = useState(false);

  useEffect(() => {
    const frame = requestAnimationFrame(() => setMotionReady(true));
    return () => cancelAnimationFrame(frame);
  }, []);

  const visible = !motionReady || reduceMotion || inView;

  return (
    <motion.div
      ref={ref}
      initial={false}
      animate={visible ? "visible" : "hidden"}
      variants={{
        hidden: { opacity: 0, y: 24 },
        visible: {
          opacity: 1,
          y: 0,
          transition: {
            duration: 0.22,
            ease: [0.22, 1, 0.36, 1],
            staggerChildren: stagger ? 0.035 : 0,
          },
        },
      }}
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
  {
    label: "Base",
    image: "/chains/base.svg",
    imageClassName: "h-7 w-7 sm:h-8 sm:w-8",
  },
];

const heroProofPoints = [
  "Live rate preview",
  "Verified wallet deposits",
  "Payout tracking",
  "Instant support",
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
      className={`absolute z-20 rounded-2xl border border-foreground/10 bg-white px-5 py-3 shadow-[8px_8px_0_rgba(63,143,184,0.16),0_18px_42px_-30px_rgba(15,23,42,0.35)] ${className}`}
    >
      <div className="flex items-center gap-3">
        <span className="flex size-9 items-center justify-center rounded-full bg-sidebar-primary/10 text-sidebar-primary">
          {icon}
        </span>
        <div>
          <p className="text-lg font-bold tracking-[-0.025em] text-foreground">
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

export function DashboardMockup() {
  return (
    <div className="relative mx-auto flex min-h-[220px] w-full max-w-xl items-center justify-center sm:min-h-[500px]">
      <div className="absolute inset-x-10 top-8 h-40 rounded-full bg-sidebar-primary/10 blur-3xl sm:top-20 sm:h-80" />
      <div className="absolute h-[190px] w-[190px] rounded-full border border-sidebar-primary/25 sm:h-[360px] sm:w-[360px]" />
      <div className="absolute h-[140px] w-[140px] rounded-full border border-dashed border-sidebar-primary/20 sm:h-[270px] sm:w-[270px]" />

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
            <p className="text-sm font-bold tracking-[-0.025em] text-foreground sm:text-lg">
              Deposit USDT
            </p>
            <p className="mt-1 text-[10px] font-semibold text-muted-foreground sm:text-xs">
              USDT to INR settlement
            </p>
          </div>

          <div className="mt-3 flex justify-center sm:mt-5">
            <QrPattern />
          </div>

          <div className="mx-auto mt-2 w-fit rounded-full border border-sidebar-primary/25 bg-sidebar-primary/5 px-2 py-0.5 text-[9px] font-bold text-sidebar-primary sm:mt-4 sm:px-3 sm:py-1 sm:text-xs">
            Verify transfer
          </div>

          <div className="mt-3 hidden space-y-1.5 rounded-2xl bg-secondary/70 p-2.5 sm:mt-6 sm:block sm:space-y-3 sm:p-4">
            <div className="flex items-center justify-between text-[10px] sm:text-xs">
              <span className="font-semibold text-muted-foreground">You sell</span>
              <span className="financial-nums font-bold text-foreground">1,000 USDT</span>
            </div>
            <div className="flex items-center justify-between text-[10px] sm:text-xs">
              <span className="font-semibold text-muted-foreground">Rate</span>
              <LiveRateText className="financial-nums font-bold text-foreground" />
            </div>
            <div className="h-px bg-border" />
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-muted-foreground">
                You receive
              </span>
              <LiveRatePreview className="financial-nums text-sm font-bold text-accent sm:text-lg" />
            </div>
          </div>

          <div className="mt-3 flex h-8 items-center justify-center rounded-xl bg-sidebar-primary text-[11px] font-bold text-white shadow-lg shadow-sidebar-primary/15 sm:mt-4 sm:h-11 sm:text-sm">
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
                Secure stablecoin settlement platform
              </span>
            </div>

            <h1 className="font-serif text-[2.8rem] sm:text-5xl lg:text-6xl xl:text-[4.6rem] font-[780] text-foreground leading-[0.98] tracking-[-0.048em]">
              Move USDT
              <br />
              <span className="gradient-text">to Fiat</span> in
              <br />
              few clicks
            </h1>

            <p className="mt-5 hidden text-lg text-muted-foreground max-w-xl mx-auto leading-[1.65] sm:block lg:mx-0">
              Create an order, deposit USDT, and track payout from one
              secure AMOTCX workspace.
            </p>
            <p className="mx-auto mt-5 max-w-sm text-[1.02rem] leading-[1.6] text-muted-foreground sm:hidden">
              Deposit USDT. Track verification. Receive Fiat with clear status.
            </p>

            <div className="mt-5 hidden flex-wrap justify-center gap-2.5 sm:flex lg:justify-start">
              {heroProofPoints.map((item) => (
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
                <Button className="w-full bg-sidebar-primary hover:bg-sidebar-primary/90 text-white px-8 py-6 text-base rounded-2xl shadow-xl shadow-sidebar-primary/20 transition-all duration-200 group hover:-translate-y-0.5 sm:w-auto">
                  Start settlement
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
                  Talk to support
                </Button>
              </Link>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3 sm:hidden">
              {heroProofPoints.map((item) => (
                <div
                  key={item}
                  className="rounded-2xl bg-white/92 p-3 text-left shadow-[0_14px_36px_-28px_rgba(20,35,45,0.55)] ring-1 ring-border/70"
                >
                  <CheckCircle className="mb-2 h-4 w-4 text-accent" />
                  <p className="text-sm font-semibold leading-snug text-foreground">
                    {item}
                  </p>
                </div>
              ))}
            </div>

            <div className="mt-7 grid grid-cols-3 gap-2 sm:mt-9 sm:grid-cols-5 sm:gap-4">
              {trustStats.map((stat) => (
                <div key={stat.label} className="flex min-w-0 flex-col items-center gap-2 rounded-2xl p-2 transition-transform duration-200 hover:-translate-y-0.5 sm:gap-3">
                  <Image
                    src={stat.image}
                    alt={stat.label}
                    width={40}
                    height={40}
                    className={`${stat.imageClassName ?? "h-8 w-8 sm:h-10 sm:w-10"} object-contain`}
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
    desc: "Enter amount. Preview rate instantly.",
    accent: "bg-[#e8fff1] text-[#16c964] border border-[#b6f3cc]",
    
  },
  {
    num: "02",
    icon: Wallet2,
    title: "Deposit USDT",
    desc: "Add USDT to your AMOTCX wallet.",
    accent: "bg-blue-50 text-blue-600",
    
  },
  {
    num: "03",
    icon: Wallet2,
    title: "We verify",
    desc: "Network confirmation is checked.",
    accent: "bg-emerald-50 text-emerald-600",
    
  },
  {
    num: "04",
    icon: BadgeIndianRupeeIcon,
    title: "Receive payments",
    desc: "Track payout to your account.",
    accent: "bg-amber-50 text-amber-600",
    
  },
];

function SettlementFlow() {
  return (
    <section id="features" className="home-section home-section-soft home-section-divider relative scroll-mt-24 py-16 sm:py-24 overflow-hidden">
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
            className="font-display text-[1.9rem] sm:text-4xl lg:text-5xl font-[760] text-foreground tracking-[-0.028em] leading-[1.06]"
          >
            Settlement in{" "}
            <span className="gradient-text">four clean steps</span>
          </motion.h2>
          <motion.p
            variants={fadeUp}
            custom={2}
            className="mt-3 text-base sm:text-lg text-muted-foreground max-w-lg mx-auto leading-[1.6]"
          >
            A clear path from deposit to payout.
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
                  <span className="absolute top-3 right-4 text-5xl font-bold font-display text-foreground/[0.04] select-none leading-none pointer-events-none">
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
                    <p className="font-semibold text-foreground tracking-[-0.02em] leading-snug">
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
   3. INFRA VISUAL
───────────────────────────────────────────────────────────────── */

function InfraVisual() {
  return (
    <section className="home-section home-section-depth home-section-divider relative py-16 sm:py-24 overflow-hidden">
      <div className="absolute inset-0 mesh-bg opacity-50" />
      <GridTexture />
      <div className="absolute top-1/2 -left-40 w-[500px] h-[500px] bg-accent/15 rounded-full blur-[48px] pointer-events-none" />

      <div className="relative z-10 w-full max-w-7xl mx-auto px-5 sm:px-6 lg:px-8">
        <div className="grid lg:grid-cols-2 gap-10 lg:gap-20 items-center">
          <Reveal>
            <motion.div variants={fadeUp} custom={0} >
              <SectionLabel>Payout destinations</SectionLabel>
            </motion.div>
            <motion.h2
              variants={fadeUp}
              custom={1}
              className="font-display text-[1.9rem] sm:text-4xl lg:text-5xl font-[760] text-foreground tracking-[-0.028em] leading-[1.06]"
            >
              Pick a destination,
              <br />
              <span className="gradient-text">track it clearly</span>
            </motion.h2>
           
            <motion.div
              variants={fadeUp}
              custom={3}
              className="mt-5 grid grid-cols-2 gap-2 sm:max-w-md"
            >
              {[
                "Saved details",
                "Rate preview",
                "Visible status",
                "Support context",
                
              ].map((item) => (
                <div key={item} className="flex items-center gap-2 rounded-xl border border-border/70 bg-background/78 px-3 py-2 shadow-sm dark:border-white/10 dark:bg-white/[0.05]">
                  <CheckCircle className="h-4 w-4 shrink-0 text-accent" />
                  <p className="text-xs font-bold text-foreground">{item}</p>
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
              <div className="absolute -inset-3 rounded-[1.6rem] bg-sidebar-primary/8 blur-2xl" />
              <div className="relative z-10 overflow-hidden rounded-2xl border border-foreground/10 bg-white p-5 shadow-[0_24px_80px_-58px_rgba(15,23,42,0.45)] dark:border-white/10 dark:bg-white/[0.065]">
                <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-sidebar-primary via-accent to-sky-400" />
                <div className="flex items-center gap-3 mb-5">
                  <span className="flex size-10 items-center justify-center rounded-full bg-sidebar-primary/10 text-sidebar-primary">
                    <Shield className="w-5 h-5" />
                  </span>
                  <div>
                    <p className="text-[1.15rem] sm:text-[1.45rem] font-semibold tracking-[-0.028em] leading-[1.05]">
                      Payout control
                    </p>
                    <p className="text-xs font-bold uppercase tracking-[0.14em] text-muted-foreground">
                      Destination layer
                    </p>
                  </div>
                </div>

                <div className="space-y-2.5">
                  {[
                    { rail: "UPI ID", time: "saved", color: "bg-emerald-500", icon: Smartphone },
                    { rail: "Bank account", time: "verified", color: "bg-blue-500", icon: Building2 },
                    { rail: "Cash deposit", time: "reviewed", color: "bg-amber-500", icon: BadgeIndianRupee },
                    { rail: "Support review", time: "available", color: "bg-violet-500", icon: Shield },
                    
                  ].map(({ rail, time, color, icon: RailIcon }, idx) => (
                    <motion.div
                      key={rail}
                      variants={slideLeft}
                      custom={idx + 2}
                      className="flex items-center justify-between rounded-xl bg-secondary/60 px-4 py-2.5 dark:bg-white/[0.045]"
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
                  className="mt-4 flex items-center gap-2 rounded-xl bg-sidebar-primary/10 px-4 py-3"
                >
                  <BadgeCheck className="w-4 h-4 text-sidebar-primary shrink-0" />
                  <p className="text-xs font-semibold text-sidebar-primary">
                    Payout status stays visible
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
   4. TRUST ROUTE
───────────────────────────────────────────────────────────────── */

const trustMetrics = [
  { value: 2, suffix: "", label: "settlement assets" },
  { value: 4, suffix: "", label: "payment channels" },
  { value: 5, suffix: "", label: "networks" },
  { value: 0, suffix: "", label: "hidden fees" },
] as const;

const tokenFlow = [
  { label: "USDT", mark: "₮", className: "bg-emerald-400 text-[#05130d]", delay: 0, review: false },
  { label: "USDC", mark: "$", className: "bg-sky-300 text-[#04111d]", delay: 0.28, review: false },
] as const;

function CountUp({
  value,
  animate = true,
  prefix = "",
  suffix = "",
  decimals = 0,
  durationMs = 1600,
  steps,
  className = "",
}: {
  value: number;
  animate?: boolean;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  durationMs?: number;
  steps?: readonly number[];
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: "-80px" });
  const reduceMotion = useReducedMotion();
  const [display, setDisplay] = useState(animate ? 0 : value);

  useEffect(() => {
    if (!animate || reduceMotion) {
      setDisplay(value);
      return;
    }
    if (!inView) return;
    if (value === 0) {
      setDisplay(0);
      return;
    }

    let frame = 0;
    const start = performance.now();

    const tick = (time: number) => {
      const progress = Math.min((time - start) / durationMs, 1);
      if (steps?.length) {
        const stepIndex = Math.min(Math.floor(progress * steps.length), steps.length - 1);
        setDisplay(steps[stepIndex]);
      } else {
        const eased = 1 - Math.pow(1 - progress, 3);
        setDisplay(decimals > 0 ? Number((value * eased).toFixed(decimals)) : Math.round(value * eased));
      }
      if (progress < 1) frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [animate, decimals, durationMs, inView, reduceMotion, steps, value]);

  return (
    <span ref={ref} className={className}>
      {prefix}
      {decimals > 0 ? display.toFixed(decimals) : display}
      {suffix}
    </span>
  );
}

const proofNumbers = [
  { value: 800, animate: false, prefix: "", suffix: "+", decimals: 0, durationMs: 0, steps: undefined, label: "clients", detail: "repeat OTC users", Icon: UsersRound },
  { value: 400, animate: false, prefix: "$", suffix: "k+", decimals: 0, durationMs: 0, steps: undefined, label: "transaction volume", detail: "settlement history", Icon: BadgeIndianRupee },
  { value: 0, animate: false, prefix: "", suffix: "", decimals: 0, durationMs: 0, steps: undefined, label: "payment issues", detail: "clean payment record", Icon: Shield },
  { value: 99.8, animate: true, prefix: "", suffix: "%", decimals: 1, durationMs: 2800, steps: undefined, label: "payment accuracy", detail: "tracked operations", Icon: Wallet2 },
] as const;

function ProofNumberRail() {
  return (
    <section className="home-section home-section-light home-section-divider relative overflow-hidden py-6 sm:py-10">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-sidebar-primary/25 to-transparent" />
      <div className="mx-auto w-full max-w-7xl px-5 sm:px-6 lg:px-8">
        <Reveal stagger>
          <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
            {proofNumbers.map(({ value, animate, prefix, suffix, decimals, durationMs, steps, label, detail, Icon }, index) => (
              <motion.div
                key={label}
                variants={fadeIn}
                custom={index}
                className="relative min-h-[118px] overflow-hidden rounded-2xl border border-border/75 bg-background/88 p-3.5 shadow-sm dark:border-white/10 dark:bg-white/[0.055] sm:min-h-0 sm:p-5"
              >
                <motion.span
                  aria-hidden
                  className="absolute -right-5 -top-6 h-20 w-20 rounded-full bg-sidebar-primary/8"
                  initial={{ scale: 0.7, opacity: 0 }}
                  whileInView={{ scale: 1, opacity: 1 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.22, delay: index * 0.03 }}
                />
                <div className="relative z-10 flex min-w-0 items-start justify-between gap-2 sm:gap-3">
                  <div className="min-w-0">
                    <CountUp
                      value={value}
                      animate={animate}
                      prefix={prefix}
                      suffix={suffix}
                      decimals={decimals}
                      durationMs={durationMs}
                      steps={steps}
                      className="financial-nums block font-display text-[1.72rem] font-black leading-none tracking-[-0.04em] text-foreground sm:text-4xl"
                    />
                    <p className="mt-2 text-[10px] font-extrabold uppercase leading-4 tracking-[0.1em] text-sidebar-primary sm:text-xs sm:tracking-[0.12em]">{label}</p>
                    <p className="mt-1 text-[10px] font-semibold leading-4 text-muted-foreground sm:text-xs sm:leading-5">{detail}</p>
                  </div>
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-sidebar-primary/10 text-sidebar-primary sm:h-9 sm:w-9">
                    <Icon className="h-4 w-4" />
                  </span>
                </div>
              </motion.div>
            ))}
          </div>
        </Reveal>
      </div>
    </section>
  );
}

function TokenFlowVisual() {
  const reduceMotion = useReducedMotion();
  const incomingPath = [
    ["0vw", "18vw", "25vw"],
    ["0vw", "17vw", "24vw"],
  ];

  return (
    <div className="relative overflow-hidden rounded-[1.35rem] bg-[#06120d] p-3 text-white shadow-[0_34px_110px_-78px_rgba(0,0,0,0.86)] ring-1 ring-white/10 sm:rounded-[1.75rem] sm:bg-[#07130f] sm:p-6 lg:p-8">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_26%_36%,rgba(118,184,148,0.24),transparent_28%),radial-gradient(circle_at_82%_58%,rgba(63,143,184,0.18),transparent_30%)] sm:bg-[radial-gradient(circle_at_20%_20%,rgba(118,184,148,0.22),transparent_30%),radial-gradient(circle_at_84%_70%,rgba(63,143,184,0.2),transparent_32%)]" />
      <div className="absolute inset-0 opacity-[0.045] sm:opacity-[0.06]" style={{
        backgroundImage: "linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)",
        backgroundSize: "34px 34px",
      }} />

      <div className="relative z-10 flex items-center justify-between gap-3">
        <div>
          <p className="font-mono text-[9px] font-bold uppercase tracking-[0.18em] text-emerald-200/62 sm:text-[10px] sm:tracking-[0.16em]">
            Route engine
          </p>
          <p className="mt-1 font-display text-[1.55rem] font-[760] leading-none tracking-[-0.025em] sm:text-2xl">
            Crypto in. INR out.
          </p>
        </div>
        <span className="rounded-full bg-emerald-300/10 px-2.5 py-1.5 text-[11px] font-bold text-emerald-100 ring-1 ring-emerald-200/18 sm:px-3 sm:text-xs">
          Live rate
        </span>
      </div>

      <div className="relative z-10 mt-4 min-h-[230px] sm:mt-6 sm:min-h-[340px]">
        <div className="absolute left-3 right-3 top-1/2 h-px -translate-y-1/2 bg-gradient-to-r from-white/0 via-white/25 to-white/0" />
        <div className="absolute left-[16%] top-[18%] h-[60%] w-[62%] rounded-full border border-dashed border-white/10 sm:left-[18%] sm:h-[64%] sm:w-[64%]" />
        <div className="absolute left-[27%] top-[28%] h-[42%] w-[44%] rounded-full border border-white/10 sm:left-[27%] sm:top-[27%] sm:h-[46%] sm:w-[46%]" />

        <div className="absolute inset-x-0 top-0 flex gap-1.5 sm:hidden">
          {tokenFlow.map((token) => (
            <span
              key={`${token.label}-mobile`}
              className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.075] py-1 pl-1 pr-2 text-[10px] font-bold text-white/80 shadow-[0_12px_28px_-24px_rgba(0,0,0,0.75)] backdrop-blur"
            >
              <span className={`grid h-5 w-5 place-items-center rounded-full text-[10px] font-black ${token.className}`}>
                {token.mark}
              </span>
              {token.label}
            </span>
          ))}
        </div>

        <div className="absolute left-0 top-1/2 hidden -translate-y-1/2 flex-col gap-1.5 sm:flex sm:gap-2">
          {tokenFlow.map((token) => (
            <div
              key={token.label}
              className="flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.07] py-1 pl-1 pr-2 text-[10px] font-bold text-white/80 backdrop-blur sm:gap-2 sm:pr-3 sm:text-xs"
            >
              <span className={`grid h-6 w-6 place-items-center rounded-full text-xs font-black sm:h-7 sm:w-7 sm:text-sm ${token.className}`}>
                {token.mark}
              </span>
              {token.label}
              {token.review ? <span className="hidden text-[9px] uppercase tracking-[0.12em] text-white/35 sm:inline">review</span> : null}
            </div>
          ))}
        </div>

        {tokenFlow.map((token, index) => (
          <motion.div
            key={`${token.label}-motion`}
            aria-hidden
            className={`absolute left-[8%] top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-full text-[11px] font-black shadow-[0_16px_34px_-20px_rgba(0,0,0,0.8)] will-change-transform sm:left-[8%] sm:h-9 sm:w-9 sm:text-sm ${token.className}`}
            initial={reduceMotion ? false : { x: 0, y: (index - 0.5) * 26, opacity: 0.85, scale: 0.96 }}
            animate={reduceMotion ? undefined : { x: incomingPath[index], y: [(index - 0.5) * 24, 0, 0], opacity: [0, 1, 0], scale: [0.96, 1, 0.98] }}
            transition={{ duration: 4.8, repeat: Infinity, ease: "linear", delay: token.delay }}
          >
            {token.mark}
          </motion.div>
        ))}

        {[0, 0.34, 0.68].map((delay, index) => (
          <motion.div
            key={`inr-output-${delay}`}
            aria-hidden
            className="absolute left-[52%] top-1/2 z-10 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-full bg-emerald-200 text-sm font-black tracking-[-0.02em] text-[#07130f] shadow-[0_16px_34px_-20px_rgba(0,0,0,0.8)] will-change-transform sm:h-9 sm:w-9 sm:text-lg"
            initial={reduceMotion ? false : { y: (index - 1) * 18, opacity: 0 }}
            animate={reduceMotion ? undefined : { x: ["0vw", "13vw", "22vw"], y: [(index - 1) * 15, (index - 1) * 8, (index - 1) * 5], opacity: [0, 1, 0] }}
            transition={{ duration: 3.6, repeat: Infinity, ease: "linear", delay }}
          >
            ₹
          </motion.div>
        ))}

        <div className="absolute left-[40%] top-1/2 z-20 flex h-[5.1rem] w-[5.1rem] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-emerald-200/28 bg-emerald-300/14 shadow-[0_0_76px_rgba(110,231,183,0.3)] sm:left-1/2 sm:h-36 sm:w-36">
          <motion.div
            aria-hidden
            className="absolute inset-0 rounded-full border border-emerald-200/22"
            animate={reduceMotion ? undefined : { scale: [1, 1.16, 1], opacity: [0.7, 0.18, 0.7] }}
            transition={{ duration: 2.8, repeat: Infinity, ease: "easeInOut" }}
          />
          <div className="grid h-[3.85rem] w-[3.85rem] place-items-center rounded-full border border-emerald-950/10 bg-[#fbfffd] text-center text-[#06120c] shadow-[0_24px_70px_-26px_rgba(255,255,255,0.95)] ring-4 ring-emerald-200/12 dark:border-emerald-200/45 dark:bg-[#f8fffb] dark:text-[#06120c] sm:h-24 sm:w-24">
            <div>
              <p className="font-display text-[0.82rem] font-black tracking-[-0.04em] text-[#06120c] sm:text-xl">AMOTCX</p>
              <p className="mt-1 text-[8px] font-bold uppercase tracking-[0.14em] text-[#236b54] sm:text-[9px]">verify</p>
            </div>
          </div>
        </div>

        <div className="absolute right-0 top-1/2 z-10 -translate-y-1/2 rounded-[0.95rem] border border-white/12 bg-white/[0.12] p-3 shadow-[0_18px_44px_-28px_rgba(0,0,0,0.9)] backdrop-blur sm:rounded-[1.2rem] sm:p-4">
          <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-white/45">Payout</p>
          <p className="mt-1 financial-nums text-[2.65rem] font-black leading-none tracking-[-0.04em] text-emerald-200 sm:text-5xl">₹</p>
          <p className="mt-2 max-w-[92px] text-[10px] font-bold leading-4 text-white/66 sm:max-w-none sm:text-xs">CDM / RTGS / UPI</p>
        </div>
      </div>

      <div className="relative z-10 mt-2 rounded-xl border border-white/10 bg-white/[0.06] px-3 py-2 text-[10px] font-semibold leading-4 text-white/58 sm:mt-4 sm:px-4 sm:py-3 sm:text-xs sm:leading-5">
        USDT / USDC supported. More assets after review.
      </div>
    </div>
  );
}

function TrustPillars() {
  return (
    <section className="home-section home-section-muted home-section-divider relative overflow-hidden py-12 sm:py-20">
      <div className="absolute top-1/2 -right-40 h-[600px] w-[500px] rounded-full bg-accent/10 blur-[56px] pointer-events-none" />

      <div className="relative z-10 mx-auto grid w-full max-w-7xl gap-7 px-5 sm:px-6 lg:grid-cols-[0.78fr_1.22fr] lg:items-center lg:px-8">
        <Reveal>
          <motion.div variants={fadeUp} custom={0}>
            <SectionLabel>Trust layer</SectionLabel>
          </motion.div>
          <motion.h2
            variants={fadeUp}
            custom={1}
            className="font-display text-[2rem] font-[760] leading-[1.04] tracking-[-0.028em] text-foreground sm:text-5xl"
          >
            Secure flow of transactions.
          </motion.h2>
          <motion.p
            variants={fadeUp}
            custom={2}
            className="mt-4 max-w-xl text-base leading-7 text-muted-foreground sm:text-lg"
          >
            Asset checks, wallet funding, verification, payment channel, and support context stay visible in one route.
          </motion.p>

          <div className="mt-7 grid grid-cols-2 gap-2 sm:gap-3">
            {trustMetrics.map(({ value, suffix, label }, index) => (
              <motion.div
                key={label}
                variants={fadeIn}
                custom={index}
                className="rounded-2xl border border-border/75 bg-background/82 p-4 shadow-sm dark:border-white/10 dark:bg-white/[0.055]"
              >
                <CountUp
                  value={value}
                  suffix={suffix}
                  durationMs={1800}
                  className="financial-nums block font-display text-3xl font-black tracking-[-0.035em] text-foreground"
                />
                <p className="mt-1 text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground">
                  {label}
                </p>
              </motion.div>
            ))}
          </div>

          <motion.div variants={fadeUp} custom={0.16} className="mt-5 grid gap-2">
            {["Live rate before order", "Wallet funding visible", "Support-ready context"].map((item) => (
              <div key={item} className="flex items-center gap-2 text-sm font-bold text-foreground">
                <CheckCircle className="h-4 w-4 text-sidebar-primary" />
                {item}
              </div>
            ))}
          </motion.div>
        </Reveal>

        <Reveal>
          <TokenFlowVisual />
        </Reveal>
      </div>
    </section>
  );
}

const clientSegments = [
  { label: "Crypto traders", Icon: TrendingUp, accent: "bg-emerald-400/14 text-emerald-700 dark:text-emerald-200" },
  { label: "Airdrop hunters", Icon: Gift, accent: "bg-sky-400/14 text-sky-700 dark:text-sky-200" },
  { label: "Freelancers", Icon: BriefcaseBusiness, accent: "bg-amber-400/16 text-amber-700 dark:text-amber-200" },
  { label: "Business owners", Icon: Store, accent: "bg-indigo-400/14 text-indigo-700 dark:text-indigo-200" },
  { label: "Wallet teams", Icon: WalletCards, accent: "bg-sidebar-primary/12 text-sidebar-primary dark:text-emerald-200" },
] as const;

function JourneyTimeline() {
  return (
    <section className="home-section home-section-soft relative overflow-hidden py-12 sm:py-20">
      <div className="absolute inset-0 mesh-bg opacity-55" />
      <GridTexture />
      <div className="pointer-events-none absolute left-1/2 top-16 h-56 w-56 -translate-x-1/2 rounded-full bg-sidebar-primary/10 blur-3xl" />

      <div className="relative z-10 mx-auto w-full max-w-7xl px-5 sm:px-6 lg:px-8">
        <Reveal className="mb-10 grid gap-5 lg:grid-cols-[0.7fr_1fr] lg:items-end">
          <div>
            <motion.div variants={fadeUp} custom={0}>
              <SectionLabel>Built for real users</SectionLabel>
            </motion.div>
            <motion.h2
              variants={fadeUp}
              custom={1}
              className="font-display text-[1.9rem] font-[760] leading-[1.06] tracking-[-0.028em] text-foreground sm:text-4xl lg:text-5xl"
            >
              Made for the people moving crypto into INR.
            </motion.h2>
          </div>
          <motion.p
            variants={fadeUp}
            custom={2}
            className="max-w-2xl text-base leading-7 text-muted-foreground lg:justify-self-end lg:text-lg"
          >
            Built around the jobs people already do with crypto: trade, earn, collect rewards, and settle into INR when they need liquidity.
          </motion.p>
        </Reveal>

        <div className="no-scrollbar -mx-5 flex snap-x gap-3 overflow-x-auto px-5 pb-1 sm:mx-0 sm:grid sm:grid-cols-5 sm:overflow-visible sm:px-0">
          {clientSegments.map(({ label, Icon, accent }, index) => (
            <Reveal key={label}>
              <motion.article
                variants={fadeIn}
                custom={index}
                className="relative min-h-[140px] w-[72vw] shrink-0 snap-center overflow-hidden rounded-2xl border border-border/75 bg-background/88 p-4 shadow-sm dark:border-white/10 dark:bg-white/[0.055] sm:min-h-[150px] sm:w-auto"
              >
                <span className={`flex h-11 w-11 items-center justify-center rounded-2xl ${accent}`}>
                  <Icon className="h-5 w-5" />
                </span>
                <h3 className="mt-5 font-display text-lg font-[760] leading-tight tracking-[-0.02em] text-foreground sm:mt-6 sm:text-xl sm:tracking-[-0.025em]">{label}</h3>
                <p className="mt-3 inline-flex w-fit rounded-full border border-sidebar-primary/15 bg-sidebar-primary/8 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-[0.11em] text-sidebar-primary dark:border-cyan-300/18 dark:bg-cyan-300/10 dark:text-cyan-100">
                  INR path ready
                </p>
              </motion.article>
            </Reveal>
          ))}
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
      <ProofNumberRail />
      <SettlementFlow />
      <InfraVisual />
      <TrustPillars />
      <SwpHomeSection />
      <JourneyTimeline />
      
    </>
  );
}
