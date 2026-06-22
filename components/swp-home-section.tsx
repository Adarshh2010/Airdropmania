"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CalendarDays,
  Clock3,
  Gauge,
  IndianRupee,
  Landmark,
  RefreshCw,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import { motion, useInView, useReducedMotion, type Variants } from "framer-motion";
import { APP_ROUTES } from "@/lib/domain";

const reveal: Variants = {
  hidden: { opacity: 0, y: 16 },
  visible: (delay = 0) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.22, ease: [0.22, 1, 0.36, 1], delay },
  }),
};

function formatInr(value: number) {
  return value.toLocaleString("en-IN");
}

function SectionReveal({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: "-60px" });

  return (
    <motion.div
      ref={ref}
      initial="hidden"
      animate={inView ? "visible" : "hidden"}
      className={className}
    >
      {children}
    </motion.div>
  );
}

function AnimatedNumber({
  value,
  prefix = "",
  className,
}: {
  value: number;
  prefix?: string;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: "-80px" });
  const reduceMotion = useReducedMotion();
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    if (!inView || reduceMotion) {
      setDisplay(value);
      return;
    }

    const startTime = performance.now();
    const duration = 1200;
    let frame = 0;

    const tick = (time: number) => {
      const progress = Math.min((time - startTime) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(value * eased));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [inView, reduceMotion, value]);

  return (
    <span ref={ref} className={className}>
      {prefix}
      {formatInr(display)}
    </span>
  );
}

const swpProof = [
  { label: "Set once", detail: "amount + day", Icon: CalendarDays },
  { label: "Runs safely", detail: "only if funded", Icon: ShieldCheck },
  { label: "Track payout", detail: "visible status", Icon: Gauge },
] as const;

function SwpProductWindow() {
  const reduceMotion = useReducedMotion();
  const [amount, setAmount] = useState(50000);

  return (
    <SectionReveal>
      <div className="relative overflow-hidden rounded-[1.75rem] border border-sidebar-border/70 bg-[linear-gradient(145deg,rgba(255,255,255,0.9),rgba(246,249,247,0.7))] p-4 shadow-[0_28px_90px_-62px_rgba(18,25,32,0.42)] dark:bg-[linear-gradient(145deg,rgba(24,30,37,0.94),rgba(12,18,25,0.9))] sm:p-6">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_18%_12%,rgba(12,94,55,0.12),transparent_30%),radial-gradient(circle_at_88%_80%,rgba(63,143,184,0.1),transparent_30%)]" />

        <div className="relative z-10 rounded-[1.35rem] border border-white/70 bg-white/86 p-4 shadow-[0_30px_80px_-58px_rgba(18,25,32,0.64)] backdrop-blur dark:border-white/10 dark:bg-white/[0.075] sm:p-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-muted-foreground">
                Smart Withdrawal Plan
              </p>
              <h3 className="mt-1 font-display text-2xl font-[760] tracking-[-0.025em] text-foreground">
                Monthly payout
              </h3>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-sidebar-primary/10 px-2.5 py-1 text-xs font-bold text-sidebar-primary ring-1 ring-sidebar-primary/15">
              <span className="h-1.5 w-1.5 rounded-full bg-sidebar-primary" />
              Active
            </span>
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-[1fr_0.72fr]">
            <div className="rounded-[1.35rem] border border-sidebar-border/70 bg-background/74 p-4 dark:bg-black/18">
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
                You receive
              </p>
              <AnimatedNumber
                value={amount}
                prefix="₹"
                className="financial-nums mt-2 block text-4xl font-[760] tracking-[-0.035em] text-foreground"
              />
              <p className="mt-1 text-sm font-semibold text-muted-foreground">
                Monthly plan
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-1">
              <div className="rounded-2xl border border-sidebar-border/70 bg-sidebar-primary/8 p-3">
                <CalendarDays className="h-4 w-4 text-sidebar-primary" />
                <p className="mt-2 text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">Day</p>
                <p className="financial-nums text-2xl font-black text-foreground">05</p>
              </div>
              <div className="rounded-2xl border border-sidebar-border/70 bg-background/70 p-3 dark:bg-white/[0.035]">
                <Clock3 className="h-4 w-4 text-sidebar-primary" />
                <p className="mt-2 text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">Next</p>
                <p className="financial-nums text-2xl font-black text-foreground">5d</p>
              </div>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className="rounded-2xl border border-sidebar-border/70 bg-background/70 p-3 dark:bg-white/[0.035]">
              <IndianRupee className="h-4 w-4 text-sidebar-primary" />
              <label htmlFor="swp-demo-amount" className="mt-3 block text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
                Amount
              </label>
              <div className="mt-1 flex items-center gap-1 text-sm font-bold text-foreground">
                <span>₹</span>
                <input
                  id="swp-demo-amount"
                  inputMode="numeric"
                  value={amount}
                  onChange={(event) => {
                    const next = Number(event.target.value.replace(/\D/g, ""));
                    setAmount(Number.isFinite(next) ? Math.min(Math.max(next, 1000), 500000) : 1000);
                  }}
                  className="min-w-0 flex-1 bg-transparent font-bold outline-none"
                  aria-label="SWP demo amount"
                />
              </div>
            </div>
            <div className="rounded-2xl border border-sidebar-border/70 bg-background/70 p-3 dark:bg-white/[0.035]">
              <ShieldCheck className="h-4 w-4 text-sidebar-primary" />
              <p className="mt-3 text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
                Balance rule
              </p>
              <p className="mt-1 text-sm font-bold text-foreground">Only if funded</p>
            </div>
          </div>

          <div className="mt-4 rounded-2xl border border-sidebar-border/70 bg-background/70 p-3 dark:bg-white/[0.035]">
            <div className="flex items-center justify-between gap-3 text-xs font-bold text-muted-foreground">
              <span>Wallet</span>
              <RefreshCw className="h-3.5 w-3.5 text-sidebar-primary" />
              <span>Bank</span>
            </div>
            <div className="mt-3 flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-secondary text-muted-foreground">
                <Wallet className="h-4 w-4" />
              </span>
              <div className="relative h-2 flex-1 rounded-full bg-border">
                <motion.span
                  className="absolute inset-y-0 left-0 rounded-full bg-sidebar-primary"
                  initial={reduceMotion ? false : { width: "0%" }}
                  animate={reduceMotion ? { width: "100%" } : { width: ["0%", "100%", "100%"] }}
                  transition={reduceMotion ? { duration: 0 } : { duration: 1.6, repeat: Infinity, ease: "easeInOut", repeatDelay: 0.6 }}
                />
                <motion.span
                  aria-hidden
                  className="absolute -top-2 grid h-6 w-6 -translate-x-full place-items-center rounded-full bg-sidebar-primary text-xs font-black text-sidebar-primary-foreground shadow-[0_12px_28px_-16px_rgba(12,94,55,0.72)]"
                  initial={reduceMotion ? false : { left: "0%", opacity: 0 }}
                  animate={reduceMotion ? { left: "100%", opacity: 1 } : { left: ["0%", "100%", "100%"], opacity: [0, 1, 0] }}
                  transition={reduceMotion ? { duration: 0 } : { duration: 1.6, repeat: Infinity, ease: "easeInOut", repeatDelay: 0.6 }}
                >
                  ₹
                </motion.span>
              </div>
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-sidebar-primary text-sidebar-primary-foreground">
                <Landmark className="h-4 w-4" />
              </span>
            </div>
          </div>
        </div>
      </div>
    </SectionReveal>
  );
}

export function SwpHomeSection() {
  return (
    <section id="swp-feature" className="home-section home-section-light home-section-divider relative overflow-hidden py-16 sm:py-24">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_12%_18%,rgba(12,94,55,0.08),transparent_28%),radial-gradient(circle_at_92%_44%,rgba(63,143,184,0.08),transparent_26%)] dark:bg-[radial-gradient(circle_at_12%_18%,rgba(63,143,184,0.11),transparent_28%),radial-gradient(circle_at_92%_44%,rgba(118,184,148,0.08),transparent_26%)]" />
      <div className="relative z-10 mx-auto grid w-full max-w-7xl gap-10 px-5 sm:px-6 lg:grid-cols-[0.88fr_1fr] lg:items-center lg:px-8">
        <SectionReveal>
          <motion.div
            variants={reveal}
            custom={0}
            className="inline-flex items-center gap-2 rounded-full border border-sidebar-primary/20 bg-sidebar-primary/8 px-3.5 py-2 text-[11px] font-bold uppercase tracking-[0.16em] text-sidebar-primary shadow-[0_12px_34px_-28px_rgba(12,94,55,0.36)]"
          >
            <span className="h-2 w-2 rounded-full bg-sidebar-primary" />
            Smart Withdrawal Plan
          </motion.div>
          <motion.h2
            variants={reveal}
            custom={0.04}
            className="mt-5 max-w-2xl font-display text-[2.15rem] font-[760] leading-[1.02] tracking-[-0.03em] text-foreground sm:text-5xl lg:text-[3.4rem]"
          >
            Monthly INR payouts without repeating the same steps.
          </motion.h2>
          <motion.p
            variants={reveal}
            custom={0.08}
            className="mt-4 max-w-lg text-base leading-7 text-muted-foreground sm:text-lg"
          >
            Pick amount, day, and destination once. AMOTCX keeps the plan state visible before each payout.
          </motion.p>

          <motion.div variants={reveal} custom={0.12} className="mt-7 grid grid-cols-3 gap-2 sm:gap-3">
            {swpProof.map(({ label, detail, Icon }) => (
              <div key={label} className="rounded-2xl border border-sidebar-border/70 bg-background/78 p-3 shadow-sm">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sidebar-primary/10 text-sidebar-primary">
                  <Icon className="h-4 w-4" />
                </span>
                <p className="mt-3 text-sm font-black tracking-[-0.018em] text-foreground">{label}</p>
                <p className="mt-1 text-[11px] font-semibold leading-4 text-muted-foreground">{detail}</p>
              </div>
            ))}
          </motion.div>

          <motion.div variants={reveal} custom={0.16} className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link
              href={APP_ROUTES.register}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-sidebar-primary px-5 text-sm font-bold text-sidebar-primary-foreground shadow-[0_20px_46px_-30px_rgba(12,94,55,0.62)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_24px_52px_-28px_rgba(12,94,55,0.68)] active:translate-y-0"
            >
              Create SWP Plan
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/how-it-works#swp"
              className="inline-flex min-h-12 items-center justify-center rounded-2xl border border-sidebar-border bg-white/70 px-5 text-sm font-bold text-foreground shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:bg-secondary active:translate-y-0 dark:bg-white/[0.05]"
            >
              Learn More
            </Link>
          </motion.div>
        </SectionReveal>

        <SwpProductWindow />
      </div>
    </section>
  );
}
