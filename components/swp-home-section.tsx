"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CalendarDays,
  Check,
  Landmark,
  RefreshCw,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import {
  motion,
  useInView,
  useMotionValue,
  useReducedMotion,
  useSpring,
  type Variants,
} from "framer-motion";
import { APP_ROUTES } from "@/lib/domain";

const reveal: Variants = {
  hidden: { opacity: 0, y: 18 },
  visible: (delay = 0) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.22, ease: [0.22, 1, 0.36, 1], delay },
  }),
};

const cardReveal: Variants = {
  hidden: { opacity: 0, y: 16 },
  visible: (index = 0) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.22, ease: [0.22, 1, 0.36, 1], delay: index * 0.05 },
  }),
};

const swpAmounts = [10000, 25000, 50000];
const calendarDates = [5, 10, 15];

function formatInr(value: number) {
  return value.toLocaleString("en-IN");
}

function AnimatedNumber({
  value,
  prefix = "",
  suffix = "",
  className,
}: {
  value: number;
  prefix?: string;
  suffix?: string;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: false, margin: "-80px" });
  const reduceMotion = useReducedMotion();
  const [display, setDisplay] = useState(value);
  const displayRef = useRef(value);

  useEffect(() => {
    if (!inView || reduceMotion) {
      setDisplay(value);
      displayRef.current = value;
      return;
    }

    let frame = 0;
    const startValue = displayRef.current;
    const distance = value - startValue;
    const startTime = performance.now();
    const duration = 420;

    const tick = (time: number) => {
      const progress = Math.min((time - startTime) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      const nextValue = Math.round(startValue + distance * eased);
      displayRef.current = nextValue;
      setDisplay(nextValue);
      if (progress < 1) frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [inView, reduceMotion, value]);

  return (
    <span ref={ref} className={className}>
      {prefix}
      {formatInr(display)}
      {suffix}
    </span>
  );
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

function FeatureBadge() {
  const reduceMotion = useReducedMotion();

  return (
    <motion.div
      variants={reveal}
      custom={0}
      className="mx-auto inline-flex items-center gap-2 rounded-full border border-sidebar-primary/20 bg-sidebar-primary/8 px-3.5 py-2 text-[11px] font-bold uppercase tracking-[0.18em] text-sidebar-primary shadow-[0_12px_34px_-28px_rgba(12,94,55,0.36)]"
    >
      <motion.span
        className="h-2 w-2 rounded-full bg-sidebar-primary"
        animate={reduceMotion ? undefined : { opacity: [0.55, 1, 0.55], scale: [1, 1.12, 1] }}
        transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}
      />
      Smart Withdrawal Plan
    </motion.div>
  );
}

function ThreeStepFlow() {
  const reduceMotion = useReducedMotion();
  const [amountIndex, setAmountIndex] = useState(0);
  const [dateIndex, setDateIndex] = useState(0);

  useEffect(() => {
    if (reduceMotion) return;
    const interval = window.setInterval(() => {
      setAmountIndex((current) => (current + 1) % swpAmounts.length);
      setDateIndex((current) => (current + 1) % calendarDates.length);
    }, 1800);

    return () => window.clearInterval(interval);
  }, [reduceMotion]);

  const steps = [
    {
      icon: Wallet,
      label: "Wallet Balance",
      title: "Choose an amount",
      text: "Select how much you want withdrawn monthly.",
      visual: (
        <div className="rounded-2xl border border-sidebar-border/70 bg-white/70 p-4 shadow-sm dark:bg-white/[0.04]">
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-muted-foreground">
            Monthly amount
          </p>
          <AnimatedNumber
            value={swpAmounts[amountIndex]}
            prefix="₹"
            className="financial-nums mt-2 block text-3xl font-[760] tracking-[-0.044em] text-foreground"
          />
          <div className="mt-3 grid grid-cols-3 gap-1.5">
            {swpAmounts.map((amount, index) => (
              <span
                key={amount}
                className={`financial-nums rounded-full px-2 py-1 text-center text-[10px] font-bold transition-colors duration-200 ${
                  index === amountIndex
                    ? "bg-sidebar-primary text-sidebar-primary-foreground"
                    : "bg-secondary text-muted-foreground"
                }`}
              >
                ₹{formatInr(amount)}
              </span>
            ))}
          </div>
        </div>
      ),
    },
    {
      icon: CalendarDays,
      label: "Smart Automation",
      title: "Set your schedule",
      text: "Choose the day. We handle the rest.",
      visual: (
        <div>
          <div className="grid grid-cols-3 gap-2">
            {calendarDates.map((date, index) => (
              <motion.div
                key={date}
                animate={
                  index === dateIndex && !reduceMotion
                    ? { y: [0, -4, 0], rotateX: [0, 8, 0] }
                    : { y: 0, rotateX: 0 }
                }
                transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                className={`rounded-2xl border p-3 text-center shadow-sm transition-colors duration-200 ${
                  index === dateIndex
                    ? "border-sidebar-primary/40 bg-sidebar-primary/10"
                    : "border-sidebar-border/70 bg-white/70 dark:bg-white/[0.04]"
                }`}
              >
                <span className="block text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
                  Day
                </span>
                <span className="financial-nums mt-1 block text-2xl font-[760] tracking-[-0.044em] text-foreground">
                  {date}
                </span>
              </motion.div>
            ))}
          </div>
          <div className="mt-2 flex items-center justify-center gap-2 rounded-full bg-secondary px-3 py-2 text-[11px] font-bold text-muted-foreground">
            <RefreshCw className="h-3.5 w-3.5 text-sidebar-primary" />
            Monthly automation
          </div>
        </div>
      ),
    },
    {
      icon: Landmark,
      label: "Bank Deposit",
      title: "Receive directly to bank",
      text: "Automatic monthly payouts without manual withdrawals.",
      visual: (
        <div className="rounded-2xl border border-sidebar-border/70 bg-white/70 p-4 shadow-sm dark:bg-white/[0.04]">
          <div className="flex items-center justify-between gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-secondary text-muted-foreground">
              <Wallet className="h-5 w-5" />
            </span>
            <div className="relative h-1 flex-1 overflow-hidden rounded-full bg-border">
              <motion.span
                className="absolute inset-y-0 left-0 w-10 rounded-full bg-sidebar-primary"
                animate={reduceMotion ? undefined : { x: ["-60%", "260%"] }}
                transition={{ duration: 1.7, repeat: Infinity, ease: "easeInOut" }}
              />
            </div>
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-sidebar-primary text-sidebar-primary-foreground">
              <Landmark className="h-5 w-5" />
            </span>
          </div>
          <div className="mt-4 rounded-2xl border border-sidebar-border/70 bg-background/70 p-3">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-muted-foreground">
              Bank credit
            </p>
            <p className="financial-nums mt-1 text-lg font-[760] tracking-[-0.035em] text-foreground">
              ₹50,000 scheduled
            </p>
          </div>
        </div>
      ),
    },
  ];

  return (
    <SectionReveal className="mt-12">
      <div className="relative">
        <div className="absolute left-7 top-12 bottom-12 hidden w-px bg-border lg:left-1/2 lg:block lg:h-px lg:w-auto lg:-translate-x-1/2 lg:translate-y-0 lg:top-[5.5rem] lg:right-7" />
        <div className="grid gap-3 lg:grid-cols-3 lg:gap-4">
          {steps.map((step, index) => {
            const Icon = step.icon;

            return (
              <motion.article
                key={step.title}
                variants={cardReveal}
                custom={index}
                className="premium-card relative overflow-hidden rounded-[1.6rem] p-4 sm:p-5 lg:p-6"
              >
                <div className="relative z-10 flex h-full flex-col gap-4">
                  <div className="flex items-center gap-3">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-sidebar-primary/10 text-sidebar-primary ring-1 ring-sidebar-primary/15">
                      <Icon className="h-5 w-5" />
                    </span>
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-muted-foreground">
                        {step.label}
                      </p>
                      <h3 className="mt-1 text-xl font-[760] tracking-[-0.038em] text-foreground">
                        {step.title}
                      </h3>
                    </div>
                  </div>
                  <p className="text-sm leading-[1.65] text-muted-foreground">{step.text}</p>
                  <div className="mt-auto">{step.visual}</div>
                </div>
              </motion.article>
            );
          })}
        </div>
      </div>
    </SectionReveal>
  );
}

function ProductShowcase() {
  const reduceMotion = useReducedMotion();
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  const rotateX = useSpring(mouseY, { stiffness: 140, damping: 24, mass: 0.4 });
  const rotateY = useSpring(mouseX, { stiffness: 140, damping: 24, mass: 0.4 });

  const indicators = useMemo(
    () => [
      { label: "Active Plan", className: "left-0 top-6 sm:left-4" },
      { label: "₹50,000 Monthly", className: "right-0 top-24 sm:right-6" },
      { label: "Next payout in 5 days", className: "left-2 bottom-20 sm:left-8" },
      { label: "Funds secured", className: "right-4 bottom-8 sm:right-10" },
    ],
    []
  );

  return (
    <SectionReveal className="mt-12">
      <div
        className="relative min-h-[560px] overflow-hidden rounded-[2rem] border border-sidebar-border/70 bg-[linear-gradient(145deg,rgba(255,255,255,0.82),rgba(246,249,247,0.62))] p-4 shadow-[0_26px_80px_-56px_rgba(18,25,32,0.36)] dark:bg-[linear-gradient(145deg,rgba(24,30,37,0.88),rgba(10,15,21,0.88))] sm:min-h-[540px] sm:p-8 lg:p-10"
        onMouseMove={(event) => {
          if (reduceMotion) return;
          const rect = event.currentTarget.getBoundingClientRect();
          const x = (event.clientX - rect.left) / rect.width - 0.5;
          const y = (event.clientY - rect.top) / rect.height - 0.5;
          mouseX.set(x * 7);
          mouseY.set(y * -7);
        }}
        onMouseLeave={() => {
          mouseX.set(0);
          mouseY.set(0);
        }}
      >
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_18%,rgba(12,94,55,0.12),transparent_32%),radial-gradient(circle_at_80%_78%,rgba(63,143,184,0.11),transparent_30%)] dark:bg-[radial-gradient(circle_at_50%_18%,rgba(63,143,184,0.16),transparent_32%),radial-gradient(circle_at_80%_78%,rgba(118,184,148,0.09),transparent_30%)]" />
        {indicators.map((indicator, index) => (
          <motion.div
            key={indicator.label}
            variants={cardReveal}
            custom={index}
            className={`absolute z-20 hidden items-center gap-2 rounded-full border border-sidebar-border/70 bg-white/85 px-3 py-2 text-xs font-bold text-foreground shadow-[0_18px_44px_-30px_rgba(18,25,32,0.36)] backdrop-blur dark:bg-white/[0.08] sm:flex ${indicator.className}`}
          >
            <Check className="h-3.5 w-3.5 text-sidebar-primary" />
            {indicator.label}
          </motion.div>
        ))}

        <motion.div
          style={reduceMotion ? undefined : { rotateX, rotateY, transformPerspective: 900 }}
          animate={reduceMotion ? undefined : { y: [-4, 4, -4] }}
          transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
          className="relative z-10 mx-auto flex w-full max-w-sm transform-gpu flex-col rounded-[2.1rem] border border-white/70 bg-white/84 p-4 shadow-[0_34px_90px_-54px_rgba(18,25,32,0.62)] backdrop-blur dark:border-white/10 dark:bg-white/[0.075] sm:p-5"
        >
          <div className="mb-5 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-muted-foreground">
                Smart Withdrawal Plan
              </p>
              <h3 className="mt-1 text-2xl font-[760] tracking-[-0.044em] text-foreground">
                Monthly payout
              </h3>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-sidebar-primary/10 px-2.5 py-1 text-xs font-bold text-sidebar-primary ring-1 ring-sidebar-primary/15">
              <span className="h-1.5 w-1.5 rounded-full bg-sidebar-primary" />
              Active
            </span>
          </div>

          <div className="rounded-[1.6rem] border border-sidebar-border/70 bg-background/74 p-4 shadow-sm dark:bg-black/18">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-muted-foreground">
              You receive
            </p>
            <p className="financial-nums mt-2 text-4xl font-[760] tracking-[-0.05em] text-foreground">
              ₹50,000
            </p>
            <p className="mt-1 text-sm font-semibold text-muted-foreground">Every month on Day 5</p>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className="rounded-2xl border border-sidebar-border/70 bg-background/70 p-3 dark:bg-white/[0.035]">
              <CalendarDays className="h-4 w-4 text-sidebar-primary" />
              <p className="mt-3 text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
                Next payout
              </p>
              <p className="mt-1 text-sm font-bold text-foreground">5 days</p>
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
            <div className="flex items-center justify-between text-xs font-bold text-muted-foreground">
              <span>Today</span>
              <span>Next payout</span>
            </div>
            <div className="relative mt-3 h-2 overflow-hidden rounded-full bg-border">
              <motion.span
                className="absolute inset-y-0 left-0 rounded-full bg-sidebar-primary"
                initial={{ width: "0%" }}
                whileInView={{ width: "74%" }}
                viewport={{ once: true }}
                transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
              />
            </div>
          </div>
        </motion.div>

        <div className="relative z-20 mt-4 grid grid-cols-2 gap-2 sm:hidden">
          {indicators.map((indicator) => (
            <div
              key={indicator.label}
              className="flex items-center gap-2 rounded-2xl border border-sidebar-border/70 bg-white/80 px-3 py-2 text-[11px] font-bold text-foreground shadow-sm dark:bg-white/[0.06]"
            >
              <Check className="h-3.5 w-3.5 shrink-0 text-sidebar-primary" />
              <span className="min-w-0 leading-tight">{indicator.label}</span>
            </div>
          ))}
        </div>
      </div>
    </SectionReveal>
  );
}

function FinalCta() {
  return (
    <SectionReveal className="mt-12">
      <div className="relative overflow-hidden rounded-[2rem] border border-sidebar-border/70 bg-[linear-gradient(145deg,rgba(255,255,255,0.92),rgba(246,249,247,0.72))] p-6 shadow-[0_28px_90px_-62px_rgba(18,25,32,0.42)] dark:bg-[linear-gradient(145deg,rgba(24,30,37,0.94),rgba(12,18,25,0.9))] sm:p-8 lg:p-10">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_82%_20%,rgba(12,94,55,0.12),transparent_30%)] dark:bg-[radial-gradient(circle_at_82%_20%,rgba(63,143,184,0.15),transparent_30%)]" />
        <div className="relative z-10 flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h3 className="text-3xl font-[760] tracking-[-0.05em] text-foreground sm:text-4xl lg:text-5xl">
              Let your crypto work on a schedule.
            </h3>
            <p className="mt-3 max-w-2xl text-base leading-[1.7] text-muted-foreground sm:text-lg">
              Set your plan once.
              <br />
              Get paid automatically every month.
            </p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row lg:shrink-0">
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
      <div className="relative z-10 mx-auto w-full max-w-7xl px-5 sm:px-6 lg:px-8">
        <SectionReveal className="mx-auto max-w-3xl text-center">
          <FeatureBadge />
          <motion.h2
            variants={reveal}
            custom={0.04}
            className="mt-5 font-serif text-[2.3rem] font-[780] leading-[0.99] tracking-[-0.052em] text-foreground sm:text-5xl lg:text-6xl"
          >
            Turn your crypto into a monthly{" "}
            <span className="text-sidebar-primary">paycheck</span>.
          </motion.h2>
          <motion.p
            variants={reveal}
            custom={0.08}
            className="mx-auto mt-5 max-w-2xl text-base leading-[1.75] text-muted-foreground sm:text-lg"
          >
            Set a withdrawal amount once.
            <br className="hidden sm:block" /> AMOTCX automatically converts and delivers funds to
            your bank account every month.
          </motion.p>
        </SectionReveal>

        <ThreeStepFlow />
        <ProductShowcase />
        <FinalCta />
      </div>
    </section>
  );
}
