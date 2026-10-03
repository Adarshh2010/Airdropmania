"use client";

import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";
import Link from "next/link";
import Image from "next/image";
import { motion, useInView, useReducedMotion, type Variants } from "framer-motion";
import {
  ArrowRight,
  Headphones,
  CheckCircle,
  CheckCircle2,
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
  Send,
} from "lucide-react";
import { LiveSettlements } from "@/components/live-settlements";
import { LiveRatePreview, LiveRateText } from "@/components/live-rate-text";
import { SwpHomeSection } from "@/components/swp-home-section";
import { TELEGRAM_SUPPORT_URL } from "@/lib/support-links";
import { APP_ROUTES } from "@/lib/domain";

/* ────────────────────────────────────────────────────────────────
   MOTION VARIANTS
   Optimized: compositor-only reveal animation with shorter mobile travel.
──────────────────────────────────────────────────────────────── */

const fadeUp: Variants = {
  hidden: { opacity: 0, y: 16, transition: { duration: 0.3, ease: [0.22, 1, 0.36, 1] } },
  visible: (i = 0) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1], delay: i * 0.05 },
  }),
};

const fadeIn: Variants = {
  hidden: { opacity: 0, scale: 0.97, transition: { duration: 0.3, ease: [0.22, 1, 0.36, 1] } },
  visible: (i = 0) => ({
    opacity: 1,
    scale: 1,
    transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1], delay: i * 0.05 },
  }),
};

const slideLeft: Variants = {
  hidden: { opacity: 0, x: -16, transition: { duration: 0.3, ease: [0.22, 1, 0.36, 1] } },
  visible: (i = 0) => ({
    opacity: 1,
    x: 0,
    transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1], delay: i * 0.06 },
  }),
};

const mobileRevealContainer: Variants = {
  hidden: { opacity: 0, y: 10 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.28, ease: [0.22, 1, 0.36, 1], staggerChildren: 0.035 },
  },
};

/* ────────────────────────────────────────────────────────────────
   SCROLL-REVEAL WRAPPER
──────────────────────────────────────────────────────────────── */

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
  const [isMobile, setIsMobile] = useState(false);
  const inView = useInView(ref, {
    once: isMobile,
    margin: isMobile ? "-24px" : "-40px",
  });

  useEffect(() => {
    const media = window.matchMedia("(max-width: 767px)");
    const update = () => setIsMobile(media.matches);

    update();
    media.addEventListener("change", update);

    return () => media.removeEventListener("change", update);
  }, []);

  return (
    <motion.div
      ref={ref}
      initial="hidden"
      animate={inView ? "visible" : "hidden"}
      variants={
        isMobile
          ? mobileRevealContainer
          : stagger
          ? { visible: { transition: { staggerChildren: 0.06 } } }
          : undefined
      }
      className={className}
    >
      {children}
    </motion.div>
  );
}

/* ────────────────────────────────────────────────────────────────
   SHARED PRIMITIVES — exact match to original hero
──────────────────────────────────────────────────────────────── */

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

/* ────────────────────────────────────────────────────────────────
   ORIGINAL HERO INTERNALS — zero changes
──────────────────────────────────────────────────────────────── */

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
  delay = 0,
  yOffset = 10,
}: {
  className: string;
  icon: ReactNode;
  label: string;
  sublabel: string;
  delay?: number;
  yOffset?: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: yOffset }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1], delay }}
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
    </motion.div>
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
        delay={0.2}
      />
      <RailBadge
        className="right-2 top-20 hidden sm:block rotate-3"
        icon={<Smartphone className="h-5 w-5" />}
        label="UPI"
        sublabel="Instant"
        delay={0.4}
        yOffset={-10}
      />
      <RailBadge
        className="bottom-20 right-8 hidden sm:block -rotate-3"
        icon={<BadgeIndianRupee className="h-5 w-5" />}
        label="INR"
        sublabel="Payout"
        delay={0.6}
        yOffset={15}
      />

      <motion.div
        initial={{ opacity: 0, y: 20, scale: 0.95 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-10 w-[142px] rotate-[5deg] rounded-[1.75rem] border-[7px] border-neutral-950 bg-neutral-950 shadow-[0_35px_80px_-35px_rgba(19,16,48,0.65)] sm:w-[230px] sm:rounded-[2rem]"
      >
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

          <div className="mx-auto mt-2 w-fit rounded-full border border-sidebar-primary/25 bg-sidebar-primary/5 px-2 py-0.5 text-[9px] font-bold text-sidebar-primary sm:mt-4 sm:px-3 sm:py-1 sm:text-[10px]">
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
      </motion.div>
    </div>
  );
}

/* ────────────────────────────────────────────────────────────────
   ██████  HERO SECTION — original, zero changes  ██████
──────────────────────────────────────────────────────────────── */

function HeroSection() {
  return (
    <section className="relative min-h-[100svh] flex items-center justify-center overflow-hidden pt-28 pb-8 sm:pt-32 sm:pb-10">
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
              <span className="gradient-text">to Fiat</span> with
              <br />
              confidence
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
                <Button className="w-full bg-sidebar-primary hover:bg-sidebar-primary/90 text-white px-8 py-6 text-base rounded-2xl shadow-xl shadow-sidebar-primary/20 transition-all duration-200 group sm:w-auto">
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

            <div className="mt-5 grid grid-cols-2 gap-2.5 sm:hidden">
              {heroProofPoints.map((item) => (
                <div
                  key={item}
                  className="rounded-xl bg-white/80 dark:bg-[#111820]/80 p-2.5 text-left border border-border dark:border-white/10 shadow-sm backdrop-blur-sm"
                >
                  <CheckCircle className="mb-1.5 h-3.5 w-3.5 text-accent" />
                  <p className="text-[11px] font-bold leading-tight text-foreground">
                    {item}
                  </p>
                </div>
              ))}
            </div>

            <div className="mt-7 grid grid-cols-5 gap-2.5 sm:gap-4 max-w-md sm:max-w-xl mx-auto lg:mx-0">
              {trustStats.map((stat) => (
                <div key={stat.label} className="flex flex-col items-center gap-2 group">
                  <div className="flex h-11 w-11 sm:h-14 sm:w-14 items-center justify-center rounded-2xl bg-white/80 dark:bg-[#111820]/80 border border-border dark:border-white/10 shadow-sm backdrop-blur-sm transition-all duration-200 group-hover:-translate-y-0.5 group-hover:shadow-md">
                    <Image
                      src={stat.image}
                      alt={stat.label}
                      width={28}
                      height={28}
                      className="h-6 w-6 sm:h-8 sm:w-8 object-contain"
                    />
                  </div>
                  <p className="max-w-full truncate text-center text-[0.62rem] sm:text-xs font-bold tracking-tight text-muted-foreground group-hover:text-foreground transition-colors leading-tight">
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

/* ────────────────────────────────────────────────────────────────
   1. SETTLEMENT FLOW
──────────────────────────────────────────────────────────────── */

/* ────────────────────────────────────────────────────────────────
   1. SETTLEMENT FLOW STEP GRAPHICS (Matching Reference Image 1)
──────────────────────────────────────────────────────────────── */

function DepositUsdtGraphic() {
  return (
    <div className="mt-5 relative w-full h-24 rounded-xl bg-[#f0faf4] dark:bg-emerald-950/20 border border-[#dcfce7] dark:border-emerald-900/30 p-3 flex items-center justify-center overflow-hidden">
      <div className="absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-[#dcfce7]/80 to-transparent dark:from-emerald-900/40" />
      <div className="relative flex items-center justify-center">
        <div className="w-16 h-12 bg-[#34d399]/90 dark:bg-emerald-600 rounded-xl border border-emerald-400 dark:border-emerald-500 shadow-xs flex items-center justify-end pr-2">
          <div className="w-4 h-6 bg-[#059669] rounded-l-md border-l border-t border-b border-emerald-400 flex items-center justify-center">
            <div className="w-1.5 h-1.5 rounded-full bg-white shadow-xs" />
          </div>
        </div>
        <div className="absolute -top-2 -right-2 w-8 h-8 rounded-full bg-[#16a34a] text-white font-bold text-xs flex items-center justify-center shadow-md border-2 border-white dark:border-neutral-900">
          ₮
        </div>
      </div>
    </div>
  );
}

function DepositCreditGraphic() {
  return (
    <div className="mt-5 relative w-full h-24 rounded-xl bg-[#f0faf4] dark:bg-emerald-950/20 border border-[#dcfce7] dark:border-emerald-900/30 p-3 flex flex-col items-center justify-center gap-2 overflow-hidden">
      <div className="absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-[#dcfce7]/80 to-transparent dark:from-emerald-900/40" />
      <div className="relative w-10 h-10 bg-white dark:bg-neutral-900 rounded-xl border border-emerald-200 dark:border-emerald-800 flex items-center justify-center shadow-xs">
        <div className="w-7 h-7 rounded-lg bg-[#16a34a] text-white flex items-center justify-center shadow-xs">
          <CheckCircle2 className="w-4 h-4" />
        </div>
      </div>
      <div className="w-24 h-4 rounded-full bg-white dark:bg-neutral-900 border border-emerald-200 dark:border-emerald-800 px-2 flex items-center justify-between shadow-xs">
        <div className="flex items-center gap-1">
          <div className="w-1.5 h-1.5 rounded-full bg-[#16a34a]" />
          <div className="w-8 h-1 rounded-full bg-emerald-200 dark:bg-emerald-800" />
        </div>
        <span className="text-[8px] font-bold text-[#16a34a]">✓</span>
      </div>
    </div>
  );
}

function CreateOrderGraphic() {
  return (
    <div className="mt-5 relative w-full h-24 rounded-xl bg-[#f0faf4] dark:bg-emerald-950/20 border border-[#dcfce7] dark:border-emerald-900/30 p-3 flex flex-col justify-between overflow-hidden">
      <div className="flex items-center gap-1 mb-1">
        <div className="w-1.5 h-1.5 rounded-full bg-emerald-300 dark:bg-emerald-700" />
        <div className="w-1.5 h-1.5 rounded-full bg-emerald-300 dark:bg-emerald-700" />
        <div className="w-1.5 h-1.5 rounded-full bg-emerald-300 dark:bg-emerald-700" />
      </div>
      <div className="space-y-1.5">
        <div className="w-3/4 h-2 rounded-full bg-emerald-200/80 dark:bg-emerald-800/50" />
        <div className="w-1/2 h-2 rounded-full bg-emerald-200/60 dark:bg-emerald-800/40" />
      </div>
      <div className="flex justify-between items-end mt-1">
        <div className="w-6 h-6 rounded-lg bg-white dark:bg-neutral-900 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center shadow-xs">
          <CheckCircle2 className="w-3.5 h-3.5 text-[#16a34a]" />
        </div>
        <div className="w-12 h-4 rounded-md bg-[#16a34a] text-white text-[8px] font-bold flex items-center justify-center shadow-xs">
          Order
        </div>
      </div>
    </div>
  );
}

function ReceiveInrGraphic() {
  return (
    <div className="mt-5 relative w-full h-24 rounded-xl bg-[#f0faf4] dark:bg-emerald-950/20 border border-[#dcfce7] dark:border-emerald-900/30 p-3 flex flex-col justify-between overflow-hidden">
      <div className="flex items-center gap-1 mb-1">
        <div className="w-1.5 h-1.5 rounded-full bg-emerald-300 dark:bg-emerald-700" />
        <div className="w-1.5 h-1.5 rounded-full bg-emerald-300 dark:bg-emerald-700" />
        <div className="w-1.5 h-1.5 rounded-full bg-emerald-300 dark:bg-emerald-700" />
      </div>
      <div className="space-y-1.5">
        <div className="w-4/5 h-2 rounded-full bg-emerald-200/80 dark:bg-emerald-800/50" />
        <div className="w-3/5 h-2 rounded-full bg-emerald-200/60 dark:bg-emerald-800/40" />
      </div>
      <div className="flex justify-end items-center mt-1">
        <div className="w-6 h-6 rounded-full bg-[#16a34a] text-white flex items-center justify-center shadow-xs">
          <CheckCircle2 className="w-3.5 h-3.5" />
        </div>
      </div>
    </div>
  );
}

const flowSteps = [
  {
    num: "01",
    icon: Wallet2,
    title: "Deposit USDT",
    desc: "Add USDT to your AMOTCX wallet.",
    Graphic: DepositUsdtGraphic,
  },
  {
    num: "02",
    icon: Shield,
    title: "Deposit credit",
    desc: "Network confirmation is checked.",
    Graphic: DepositCreditGraphic,
  },
  {
    num: "03",
    icon: FileTextIcon,
    title: "Create order",
    desc: "Enter amount. Preview rate instantly.",
    Graphic: CreateOrderGraphic,
  },
  {
    num: "04",
    icon: Send,
    title: "Receive payments",
    desc: "Track payout to your account.",
    Graphic: ReceiveInrGraphic,
  },
];

function SettlementFlow() {
  return (
    <section id="features" className="home-section home-section-soft home-section-divider relative scroll-mt-24 py-16 sm:py-24 overflow-hidden">
      <div className="absolute inset-0 mesh-bg opacity-60" />
      <GridTexture />
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[200px] bg-accent/10 rounded-full blur-[56px] pointer-events-none" />

      <div className="relative z-10 w-full max-w-7xl mx-auto px-5 sm:px-6 lg:px-8">
        <Reveal className="text-center mb-12 sm:mb-16">
          <motion.h2
            variants={fadeUp}
            custom={1}
            className="font-display text-[1.9rem] sm:text-4xl lg:text-5xl font-[760] text-foreground tracking-[-0.028em] leading-[1.06]"
          >
            Settlement in{" "}
            <span className="text-[#16a34a] font-bold">four clean steps</span>
          </motion.h2>
          <motion.p
            variants={fadeUp}
            custom={2}
            className="mt-3 text-base sm:text-lg text-muted-foreground max-w-lg mx-auto leading-[1.6]"
          >
            A clear path from deposit to payout.
          </motion.p>
          <motion.div
            variants={fadeUp}
            custom={3}
            className="w-10 h-1 bg-[#16a34a] rounded-full mx-auto mt-3"
          />
        </Reveal>

        <Reveal stagger className="relative">
          <div className="absolute top-[4.5rem] left-[10%] right-[10%] h-[2px] border-t-2 border-dashed border-emerald-200 dark:border-emerald-900/60 hidden lg:block z-0 pointer-events-none" />
          <div className="absolute top-[4.5rem] left-[31.25%] -translate-x-1/2 -translate-y-1/2 hidden lg:flex size-3.5 items-center justify-center rounded-full bg-[#16a34a] ring-4 ring-white dark:ring-[#111820]" />
          <div className="absolute top-[4.5rem] left-[56.25%] -translate-x-1/2 -translate-y-1/2 hidden lg:flex size-3.5 items-center justify-center rounded-full bg-[#16a34a] ring-4 ring-white dark:ring-[#111820]" />
          <div className="absolute top-[4.5rem] left-[81.25%] -translate-x-1/2 -translate-y-1/2 hidden lg:flex size-3.5 items-center justify-center rounded-full bg-[#16a34a] ring-4 ring-white dark:ring-[#111820]" />

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5 relative z-10">
            {flowSteps.map((step, i) => {
              const Icon = step.icon;
              const StepGraphic = step.Graphic;
              return (
                <motion.div
                  key={step.num}
                  variants={fadeIn}
                  custom={i}
                  className="group premium-card rounded-3xl p-6 sm:p-7 flex flex-col justify-between relative overflow-hidden hover:shadow-xl hover:-translate-y-1 transition-all duration-300"
                >
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <div className="w-11 h-11 rounded-full bg-[#e8f7ee] dark:bg-emerald-950/80 text-[#16a34a] dark:text-emerald-400 flex items-center justify-center shadow-xs ring-1 ring-emerald-200 dark:ring-emerald-900/60">
                        <Icon className="w-5 h-5" />
                      </div>
                      <span className="text-3xl sm:text-4xl font-extrabold font-display text-neutral-300 dark:text-emerald-900/50 select-none tracking-tight">
                        {step.num}
                      </span>
                    </div>

                    <div className="w-6 h-[3px] bg-[#16a34a] rounded-full my-3.5" />

                    <div>
                      <h3 className="font-bold text-foreground text-lg tracking-[-0.02em] leading-snug">
                        {step.title}
                      </h3>
                      <p className="mt-1.5 text-xs sm:text-sm text-muted-foreground leading-relaxed">
                        {step.desc}
                      </p>
                    </div>
                  </div>

                  <StepGraphic />
                </motion.div>
              );
            })}
          </div>

          {/* Designer Settlement Assurance Architecture Console */}
          <motion.div
            variants={fadeUp}
            custom={5}
            className="mt-12 sm:mt-16 w-full max-w-5xl mx-auto"
          >
            <div className="relative overflow-hidden rounded-[2rem] border border-border/80 bg-white/85 dark:bg-[#111820]/90 dark:border-white/10 p-6 sm:p-8 backdrop-blur-xl shadow-[0_24px_70px_-30px_rgba(15,23,42,0.18)] dark:shadow-[0_24px_70px_-30px_rgba(0,0,0,0.7)] hover:border-emerald-500/30 transition-all duration-300">
              {/* Subtle top hairline accent */}
              <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-emerald-500/80 to-transparent" />

              {/* Protocol Header Bar: Live Network Status & Execution Metric */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-border/60 dark:border-white/10">
                <div className="flex items-center gap-3">
                  <span className="relative flex size-2.5 items-center justify-center">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                    <span className="relative inline-flex size-2 rounded-full bg-[#16a34a]" />
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-mono font-bold tracking-[0.18em] uppercase text-foreground">
                      Protocol Settlement Architecture
                    </span>
                    <span className="hidden sm:inline-block text-[11px] text-muted-foreground/50">
                      /
                    </span>
                    <span className="hidden sm:inline-block text-[11px] font-mono text-muted-foreground">
                      Automated Ledger Clearing
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 self-start sm:self-auto">
                  <span className="inline-flex items-center rounded-full bg-emerald-50 dark:bg-emerald-950/50 px-3 py-1 text-[10px] font-mono font-bold tracking-wider uppercase text-[#16a34a] dark:text-emerald-400 border border-emerald-200/80 dark:border-emerald-800/60 shadow-xs">
                    Deterministic T+0 Execution
                  </span>
                </div>
              </div>

              {/* 3 Balanced Protocol Assurance Pillars (Pure Typographic Designer Layout) */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8 pt-6">
                {/* Pillar 1: Rate Integrity */}
                <div className="flex flex-col justify-between space-y-3">
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-muted-foreground">
                        01 // Rate Integrity
                      </span>
                      <span className="text-[10px] font-mono font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded">
                        0.00% Slip
                      </span>
                    </div>
                    <h4 className="mt-2 text-base font-bold text-foreground tracking-tight">
                      Quotation Rate Lock
                    </h4>
                    <p className="mt-1.5 text-xs text-muted-foreground leading-relaxed">
                      The conversion rate agreed at order initiation remains permanently locked throughout block confirmation and payout dispatch.
                    </p>
                  </div>
                  <div className="pt-2 text-[10px] font-mono text-muted-foreground/75 tracking-tight border-t border-border/40 dark:border-white/5">
                    SLIPPAGE POLICY: ABSOLUTE ZERO
                  </div>
                </div>

                {/* Pillar 2: Verification Engine */}
                <div className="flex flex-col justify-between space-y-3 md:border-x md:border-border/60 md:dark:border-white/10 md:px-6">
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-muted-foreground">
                        02 // Verification
                      </span>
                      <span className="text-[10px] font-mono font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded">
                        5 Networks
                      </span>
                    </div>
                    <h4 className="mt-2 text-base font-bold text-foreground tracking-tight">
                      Direct Node Consensus
                    </h4>
                    <p className="mt-1.5 text-xs text-muted-foreground leading-relaxed">
                      Deposits are confirmed directly via automated node observation across BNB, Base, TRON, Ethereum, and Solana networks.
                    </p>
                  </div>
                  <div className="pt-2 text-[10px] font-mono text-muted-foreground/75 tracking-tight border-t border-border/40 dark:border-white/5">
                    CONSENSUS: MULTI-CHAIN OBSERVED
                  </div>
                </div>

                {/* Pillar 3: Finality */}
                <div className="flex flex-col justify-between space-y-3">
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-muted-foreground">
                        03 // Finality
                      </span>
                      <span className="text-[10px] font-mono font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded">
                        &lt; 90s Avg
                      </span>
                    </div>
                    <h4 className="mt-2 text-base font-bold text-foreground tracking-tight">
                      Direct Rail Disbursement
                    </h4>
                    <p className="mt-1.5 text-xs text-muted-foreground leading-relaxed">
                      Payouts disburse immediately to verified domestic banking destinations and UPI addresses with full transactional reconciliation.
                    </p>
                  </div>
                  <div className="pt-2 text-[10px] font-mono text-muted-foreground/75 tracking-tight border-t border-border/40 dark:border-white/5">
                    DISBURSEMENT: VERIFIED RECONCILED
                  </div>
                </div>
              </div>

              {/* Bottom Telemetry Strip */}
              <div className="mt-6 pt-5 border-t border-border/60 dark:border-white/10 flex flex-wrap items-center justify-between gap-3 text-[11px] text-muted-foreground">
                <div className="flex items-center gap-4">
                  <span className="flex items-center gap-1.5 font-medium">
                    <span className="size-1.5 rounded-full bg-emerald-500" />
                    Settlement Engine Online
                  </span>
                  <span className="hidden sm:inline text-muted-foreground/40">•</span>
                  <span className="hidden sm:inline font-mono text-[10px] text-muted-foreground/80">
                    AUDITED TRANSACTION TRAIL
                  </span>
                </div>
                <div className="flex items-center gap-3 font-mono text-[10px] text-muted-foreground/90">
                  <span>BNB</span>
                  <span>•</span>
                  <span>BASE</span>
                  <span>•</span>
                  <span>TRON</span>
                  <span>•</span>
                  <span>ETH</span>
                  <span>•</span>
                  <span>SOL</span>
                </div>
              </div>
            </div>
          </motion.div>
        </Reveal>
      </div>
    </section>
  );
}

/* ────────────────────────────────────────────────────────────────
   3. INFRA VISUAL
──────────────────────────────────────────────────────────────── */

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
              <div className="relative z-10 overflow-hidden rounded-2xl border border-foreground/10 bg-white p-5 shadow-[0_24px_80px_-58px_rgba(15,23,42,0.45)] dark:border-white/10 dark:bg-white/[0.05]">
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

/* ────────────────────────────────────────────────────────────────
   4. TRUST ROUTE
──────────────────────────────────────────────────────────────── */

const trustMetrics = [
  { value: 2, suffix: "", label: "settlement assets" },
  { value: 4, suffix: "", label: "payment channels" },
  { value: 1, suffix: "", label: "status trail" },
  { value: 0, suffix: "", label: "hidden fees" },
] as const;

const tokenFlow = [
  { label: "USDT", mark: "₮", className: "bg-emerald-400 text-[#05130d]", delay: 0, review: false },
  { label: "USDC", mark: "$", className: "bg-sky-300 text-[#04111d]", delay: 0.28, review: false },
] as const;

function CountUp({
  value,
  prefix = "",
  suffix = "",
  decimals = 0,
  durationMs = 1600,
  steps,
  className = "",
}: {
  value: number;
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
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    if (reduceMotion) {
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
  }, [decimals, durationMs, inView, reduceMotion, steps, value]);

  return (
    <span ref={ref} className={className}>
      {prefix}
      {decimals > 0 ? display.toFixed(decimals) : display}
      {suffix}
    </span>
  );
}

const proofNumbers = [
  { value: 800, prefix: "", suffix: "+", decimals: 0, durationMs: 2800, steps: [0, 200, 400, 600, 800], label: "clients", detail: "repeat OTC users", Icon: UsersRound },
  { value: 400, prefix: "$", suffix: "k+", decimals: 0, durationMs: 2800, steps: [0, 100, 200, 300, 400], label: "transaction volume", detail: "settlement history", Icon: BadgeIndianRupee },
  { value: 0, prefix: "", suffix: "", decimals: 0, durationMs: 0, steps: undefined, label: "payment issues", detail: "clean payment record", Icon: Shield },
  { value: 99.8, prefix: "", suffix: "%", decimals: 1, durationMs: 2800, steps: undefined, label: "payment accuracy", detail: "tracked operations", Icon: Wallet2 },
] as const;

function ProofNumberRail() {
  return (
    <section className="home-section home-section-light home-section-divider relative overflow-hidden py-6 sm:py-10">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-sidebar-primary/25 to-transparent" />
      <div className="mx-auto w-full max-w-7xl px-5 sm:px-6 lg:px-8">
        <Reveal stagger>
          <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
            {proofNumbers.map(({ value, prefix, suffix, decimals, durationMs, steps, label, detail, Icon }, index) => (
              <motion.div
                key={label}
                variants={fadeIn}
                custom={index}
                className="relative overflow-hidden rounded-xl border border-border/70 bg-background/80 p-3 sm:p-5 shadow-sm dark:border-white/10 dark:bg-white/[0.045]"
              >
                <motion.span
                  aria-hidden
                  className="absolute -right-5 -top-6 h-16 w-16 rounded-full bg-sidebar-primary/8"
                  initial={{ scale: 0.7, opacity: 0 }}
                  whileInView={{ scale: 1, opacity: 1 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.22, delay: index * 0.03 }}
                />
                <div className="relative z-10 flex min-w-0 items-start justify-between gap-2.5 sm:gap-3">
                  <div className="min-w-0">
                    <CountUp
                      value={value}
                      prefix={prefix}
                      suffix={suffix}
                      decimals={decimals}
                      durationMs={durationMs}
                      steps={steps}
                      className="financial-nums block font-display text-xl sm:text-3xl lg:text-4xl font-extrabold leading-none tracking-[-0.03em] text-foreground"
                    />
                    <p className="mt-1.5 text-[9px] font-extrabold uppercase leading-tight tracking-[0.08em] text-sidebar-primary sm:text-xs sm:mt-2">{label}</p>
                    <p className="mt-0.5 text-[9px] font-semibold leading-tight text-muted-foreground sm:text-xs sm:leading-relaxed">{detail}</p>
                  </div>
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-sidebar-primary/8 text-sidebar-primary sm:h-9 sm:w-9 sm:rounded-xl">
                    <Icon className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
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

  return (
    <div className="relative overflow-hidden rounded-[1.75rem] bg-[#07130f] p-5 sm:p-8 text-white shadow-[0_34px_110px_-78px_rgba(0,0,0,0.86)] ring-1 ring-white/10">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(118,184,148,0.15),transparent_40%),radial-gradient(circle_at_80%_80%,rgba(63,143,184,0.15),transparent_40%)]" />
      <div className="absolute inset-0 opacity-[0.04]" style={{
        backgroundImage: "linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)",
        backgroundSize: "32px 32px",
      }} />

      <div className="relative z-10 flex items-center justify-between mb-8 sm:mb-12">
        <div>
          <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-emerald-200/60">
            Route engine
          </p>
          <p className="mt-1 font-display text-xl sm:text-2xl font-[760] tracking-[-0.02em]">
            Crypto in. INR out.
          </p>
        </div>
        <span className="rounded-full bg-emerald-300/10 px-3 py-1.5 text-[10px] sm:text-xs font-bold text-emerald-100 ring-1 ring-emerald-200/20">
          Live rate
        </span>
      </div>

      <div className="relative z-10 flex flex-col items-center justify-center gap-6 sm:gap-8 pb-4">
        <div className="relative flex w-full max-w-sm items-center justify-between">
          <div className="absolute left-[10%] right-[10%] top-[45%] h-[2px] -translate-y-1/2 bg-white/10" />

          {!reduceMotion && (
            <>
              <motion.div
                className="absolute left-[10%] top-[45%] h-[2px] w-10 sm:w-16 -translate-y-1/2 bg-gradient-to-r from-transparent via-emerald-400 to-emerald-200 shadow-[0_0_12px_rgba(52,211,153,0.9)]"
                animate={{ left: ["10%", "35%"], opacity: [0, 1, 0] }}
                transition={{ duration: 1.5, repeat: Infinity, ease: "easeInOut" }}
              />
              <motion.div
                className="absolute left-[50%] top-[45%] h-[2px] w-10 sm:w-16 -translate-y-1/2 bg-gradient-to-r from-transparent via-emerald-400 to-emerald-200 shadow-[0_0_12px_rgba(52,211,153,0.9)]"
                animate={{ left: ["55%", "80%"], opacity: [0, 1, 0] }}
                transition={{ duration: 1.5, repeat: Infinity, ease: "easeInOut", delay: 1.5 }}
              />
            </>
          )}

          <div className="relative z-10 flex flex-col items-center gap-2">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/10 bg-white/5 backdrop-blur-md shadow-lg sm:h-16 sm:w-16">
              <span className="grid h-6 w-6 place-items-center rounded-full bg-emerald-400 text-xs font-black text-[#05130d] sm:h-8 sm:w-8 sm:text-sm">
                ₮
              </span>
            </div>
            <span className="text-[10px] font-bold text-white/60 sm:text-xs">USDT</span>
          </div>

          <div className="relative z-10 flex flex-col items-center gap-2">
            <div className="absolute inset-0 animate-pulse rounded-full bg-emerald-400/20 blur-xl" />
            <div className="flex h-16 w-16 items-center justify-center rounded-full border border-emerald-400/30 bg-[#061c14] shadow-[0_0_32px_rgba(52,211,153,0.2)] ring-4 ring-emerald-900/50 sm:h-20 sm:w-20">
              <span className="font-display text-sm font-black text-emerald-50 sm:text-base">AMOTCX</span>
            </div>
            <span className="text-[9px] font-bold uppercase tracking-widest text-emerald-400/80">Verify</span>
          </div>

          <div className="relative z-10 flex flex-col items-center gap-2">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/10 bg-white/5 backdrop-blur-md shadow-lg sm:h-16 sm:w-16">
              <span className="grid h-6 w-6 place-items-center rounded-full bg-white text-xs font-black text-[#07130f] sm:h-8 sm:w-8 sm:text-sm">
                ₹
              </span>
            </div>
            <span className="text-[10px] font-bold text-white/60 sm:text-xs">INR Payout</span>
          </div>
        </div>
      </div>

      <div className="relative z-10 mt-6 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-center text-[10px] leading-relaxed text-white/50 sm:text-[11px]">
        USDT and USDC are supported settlement assets. Additional assets stay review-gated.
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
                className="relative min-h-[140px] w-[72vw] shrink-0 snap-center overflow-hidden rounded-2xl border border-border/75 bg-background/88 p-4 shadow-sm dark:border-white/10 dark:bg-white/[0.045]"
              >
                <span className={`flex h-11 w-11 items-center justify-center rounded-2xl ${accent}`}>
                  <Icon className="h-5 w-5" />
                </span>
                <h3 className="mt-5 font-display text-lg font-[760] leading-tight tracking-[-0.02em] text-foreground sm:mt-6 sm:text-xl sm:tracking-[-0.025em]">{label}</h3>
                <p className="mt-3 inline-flex w-fit rounded-full border border-sidebar-primary/15 bg-sidebar-primary/8 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-[0.11em] text-sidebar-primary sm:text-[10px]">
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

/* ────────────────────────────────────────────────────────────────
   ██████  PAGE EXPORT  ██████
──────────────────────────────────────────────────────────────── */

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
