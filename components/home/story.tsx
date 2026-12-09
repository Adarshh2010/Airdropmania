"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowDown, Building2, Check, Landmark, Laptop, LineChart, Lock } from "lucide-react";
import { useRate } from "@/components/rate-provider";
import { QrAddress } from "@/components/wallet/qr-address";
import { DeviceFrame } from "@/components/home/device-frame";
import { Globe } from "@/components/home/globe";

const EXAMPLE_USDT = 1000;
const EASE = [0.22, 1, 0.36, 1] as const;

function inr(amount: number) {
  return `₹${amount.toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
}

/* ───────────────────────── Count-up when visible ───────────────────────── */

function useInView<T extends Element>(threshold = 0.35) {
  const ref = useRef<T>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!("IntersectionObserver" in window)) {
      setInView(true);
      return;
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setInView(true);
          io.disconnect();
        }
      },
      { threshold },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [threshold]);
  return { ref, inView };
}

function CountUp({ to, prefix = "", suffix = "", decimals = 0, start }: { to: number; prefix?: string; suffix?: string; decimals?: number; start: boolean }) {
  const reduce = useReducedMotion();
  const [value, setValue] = useState(reduce ? to : 0);
  useEffect(() => {
    if (!start || reduce) {
      if (reduce) setValue(to);
      return;
    }
    let raf = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - t0) / 1400);
      setValue(to * (1 - Math.pow(1 - t, 4)));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [start, to, reduce]);
  return (
    <>
      {prefix}
      {value.toLocaleString("en-IN", { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}
      {suffix}
    </>
  );
}

/* ───────────────────────── Network marquee ───────────────────────── */

const networks = [
  { label: "BNB Chain", image: "/chains/bnb.png" },
  { label: "Ethereum", image: "/chains/eth.svg" },
  { label: "Tron", image: "/chains/trc.png" },
  { label: "Solana", image: "/chains/sol.svg" },
  { label: "Base", image: "/chains/base.svg" },
];

export function HomeNetworks() {
  const row = [...networks, ...networks, ...networks];
  return (
    <section aria-label="Supported networks" className="py-6 sm:py-10">
      <div className="hp-marquee relative overflow-hidden">
        <ul className="hp-marquee-track flex w-max items-center gap-10 sm:gap-16">
          {[...row, ...row].map((n, i) => (
            <li key={`${n.label}-${i}`} className="flex shrink-0 items-center gap-2.5 text-[15px] font-medium text-[var(--hp-ink-2)]" aria-hidden={i >= networks.length}>
              <Image src={n.image} alt="" width={24} height={24} className="h-6 w-6 object-contain" />
              {n.label}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* ───────────────────────── Story screens ───────────────────────── */

function Phone({ children }: { children: ReactNode }) {
  return (
    <DeviceFrame className="max-w-[290px] sm:max-w-[310px]" screenClassName="h-[540px] sm:h-[580px]">
      <div className="px-4 pb-6 pt-4">{children}</div>
    </DeviceFrame>
  );
}

function ScreenDeposit({ play }: { play: boolean }) {
  // Sample address for illustration only.
  const sample = "0x7a3F9c2E5b8D41aC6e0F3b9D2c7A1e4B5f6C91e2";
  return (
    <div>
      <p className="text-[15px] font-semibold tracking-[-0.02em] text-[var(--hp-ink)]">Deposit USDT</p>
      <div className="mt-3 flex gap-1.5">
        {networks.slice(0, 4).map((n, i) => (
          <span
            key={n.label}
            className={`flex h-8 flex-1 items-center justify-center rounded-xl border ${i === 0 ? "border-[var(--hp-brand)] bg-[var(--hp-brand-soft)]" : "border-[var(--hp-line)] bg-[var(--hp-surface)]"}`}
          >
            <Image src={n.image} alt="" width={16} height={16} className="h-4 w-4 object-contain" />
          </span>
        ))}
      </div>
      <div className="mx-auto mt-5 w-fit rounded-2xl bg-white p-2.5 shadow-[0_12px_30px_-18px_rgba(0,0,0,0.35)] ring-1 ring-black/5">
        <QrAddress address={sample} size={176} logo="/chains/bnb.png" />
      </div>
      <p className="hp-num mt-3 text-center text-[11px] text-[var(--hp-muted)]">0x7a3F…C91e2 · BNB Chain</p>
      <motion.div
        initial={false}
        animate={play ? { y: 0, opacity: 1 } : { y: 24, opacity: 0 }}
        transition={{ duration: 0.6, ease: EASE, delay: play ? 0.5 : 0 }}
        className="mt-4 flex items-center gap-3 rounded-2xl bg-[var(--hp-surface)] p-3 ring-1 ring-[var(--hp-line)]"
      >
        <span className="relative flex h-9 w-9 items-center justify-center rounded-full bg-[var(--hp-brand-soft)] text-[var(--hp-brand)]">
          <ArrowDown className="h-4 w-4" />
          <span className="hp-ping absolute inset-0 rounded-full ring-2 ring-[var(--hp-brand)]" />
        </span>
        <div className="min-w-0">
          <p className="text-[12px] font-semibold text-[var(--hp-ink)]">Incoming 1,000 USDT</p>
          <p className="text-[10.5px] text-[var(--hp-muted)]">BNB Chain · detected</p>
        </div>
      </motion.div>
    </div>
  );
}

function ScreenVerified({ play }: { play: boolean }) {
  return (
    <div className="flex h-[470px] flex-col items-center justify-center text-center sm:h-[510px]">
      <svg viewBox="0 0 120 120" className="h-32 w-32">
        <circle cx="60" cy="60" r="52" fill="none" strokeWidth="6" className="stroke-[var(--hp-line-strong)]" />
        <motion.circle
          cx="60"
          cy="60"
          r="52"
          fill="none"
          strokeWidth="6"
          strokeLinecap="round"
          className="stroke-[var(--hp-brand)]"
          style={{ rotate: -90, transformOrigin: "50% 50%" }}
          initial={false}
          animate={{ pathLength: play ? 1 : 0 }}
          transition={{ duration: play ? 1.2 : 0, ease: [0.65, 0, 0.35, 1] }}
        />
        <motion.path
          d="M40 61l13 13 27-29"
          fill="none"
          strokeWidth="7"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="stroke-[var(--hp-brand)]"
          initial={false}
          animate={{ pathLength: play ? 1 : 0 }}
          transition={{ duration: play ? 0.4 : 0, delay: play ? 1.1 : 0 }}
        />
      </svg>
      <p className="mt-5 text-[13px] text-[var(--hp-muted)]">Verified on-chain</p>
      <p className="hp-num mt-1 text-[30px] font-semibold tracking-[-0.03em] text-[var(--hp-ink)]">
        +<CountUp to={EXAMPLE_USDT} decimals={2} start={play} /> <span className="text-[16px] text-[var(--hp-muted)]">USDT</span>
      </p>
      <p className="mt-1 text-[12px] text-[var(--hp-muted)]">Added to your balance</p>
    </div>
  );
}

function ScreenRate({ play }: { play: boolean }) {
  const { rate, loading } = useRate();
  return (
    <div>
      <p className="text-[15px] font-semibold tracking-[-0.02em] text-[var(--hp-ink)]">Sell USDT</p>
      <div className="mt-3 rounded-2xl bg-[var(--hp-surface)] p-3.5 ring-1 ring-[var(--hp-line)]">
        <p className="text-[10.5px] text-[var(--hp-muted)]">You sell</p>
        <p className="hp-num mt-1 text-[24px] font-semibold text-[var(--hp-ink)]">1,000 USDT</p>
      </div>
      <div className="relative z-10 -my-2 flex justify-center">
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--hp-paper)] text-[var(--hp-muted)] ring-1 ring-[var(--hp-line)]">
          <ArrowDown className="h-3.5 w-3.5" />
        </span>
      </div>
      <div className="rounded-2xl bg-[var(--hp-brand-soft)] p-3.5">
        <p className="text-[10.5px] text-[var(--hp-brand)]">You receive</p>
        <p className="hp-num mt-1 text-[26px] font-semibold text-[var(--hp-ink)]">
          {loading ? "₹—" : <CountUp to={Math.round(EXAMPLE_USDT * rate)} prefix="₹" start={play} />}
        </p>
      </div>
      <div className="mt-4 rounded-2xl bg-[var(--hp-surface)] p-3.5 ring-1 ring-[var(--hp-line)]">
        <div className="flex items-center justify-between text-[12px]">
          <span className="flex items-center gap-1.5 font-semibold text-[var(--hp-ink)]">
            <Lock className="h-3.5 w-3.5 text-[var(--hp-brand)]" /> Rate locked
          </span>
          <span className="hp-num text-[var(--hp-muted)]">{loading ? "—" : `₹${rate.toFixed(2)}`}</span>
        </div>
        <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-[var(--hp-sunken)]">
          <motion.div
            className="h-full rounded-full bg-[var(--hp-brand)]"
            initial={false}
            animate={{ width: play ? "0%" : "100%" }}
            transition={{ duration: play ? 50 : 0, ease: "linear" }}
          />
        </div>
        <p className="mt-2 text-[10.5px] text-[var(--hp-muted)]">The amount you see is the amount you get.</p>
      </div>
      <div className="mt-4 flex h-10 items-center justify-center rounded-xl bg-[var(--hp-brand)] text-[13px] font-semibold text-[var(--hp-on-brand)]">
        Confirm
      </div>
    </div>
  );
}

function ScreenPaid({ play }: { play: boolean }) {
  const { rate, loading } = useRate();
  const amount = loading ? "₹98,700" : inr(EXAMPLE_USDT * rate);
  return (
    <div className="relative h-[470px] sm:h-[510px]">
      <div className="absolute inset-x-0 top-10 text-center">
        <p className="hp-num text-[44px] font-light tracking-[-0.04em] text-[var(--hp-ink)]">9:42</p>
        <p className="text-[11px] text-[var(--hp-muted)]">Tuesday</p>
      </div>
      <motion.div
        initial={false}
        animate={play ? { y: 0, opacity: 1, scale: 1 } : { y: -30, opacity: 0, scale: 0.96 }}
        transition={{ type: "spring", stiffness: 260, damping: 24, delay: play ? 0.35 : 0 }}
        className="absolute inset-x-0 top-36 rounded-2xl bg-[var(--hp-surface)]/95 p-3 shadow-[0_18px_40px_-24px_rgba(0,0,0,0.35)] ring-1 ring-[var(--hp-line)] backdrop-blur"
      >
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0b3d91] text-white">
            <Landmark className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold text-[var(--hp-ink)]">Your bank</span>
              <span className="text-[var(--hp-muted)]">now</span>
            </div>
            <p className="text-[11.5px] leading-snug text-[var(--hp-ink-2)]">
              <span className="hp-num font-semibold text-[var(--hp-ink)]">{amount}</span> credited to a/c ••4821 via IMPS
            </p>
          </div>
        </div>
      </motion.div>
      <motion.div
        initial={false}
        animate={play ? { y: 0, opacity: 1 } : { y: 20, opacity: 0 }}
        transition={{ duration: 0.5, ease: EASE, delay: play ? 0.9 : 0 }}
        className="absolute inset-x-0 top-[17rem] flex items-center gap-2.5 rounded-2xl bg-[var(--hp-surface)]/95 p-3 ring-1 ring-[var(--hp-line)]"
      >
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--hp-brand)] text-white">
          <Check className="h-4 w-4" strokeWidth={3} />
        </span>
        <div className="text-[11.5px] leading-snug">
          <p className="font-semibold text-[var(--hp-ink)]">AMOTCX</p>
          <p className="text-[var(--hp-ink-2)]">Payout completed</p>
        </div>
      </motion.div>
    </div>
  );
}

const chapters = [
  {
    n: "01",
    title: "Send USDT or USDC",
    line: "Your own address on BNB Chain, Ethereum, Tron, Solana or Base. Or connect a wallet and pay in one tap.",
    Screen: ScreenDeposit,
  },
  {
    n: "02",
    title: "Verified in seconds",
    line: "We confirm the transfer on-chain and your balance updates on its own.",
    Screen: ScreenVerified,
  },
  {
    n: "03",
    title: "Lock your rate",
    line: "See the exact rupees before you confirm. No hidden fee, no slippage.",
    Screen: ScreenRate,
  },
  {
    n: "04",
    title: "INR in your bank",
    line: "Paid to your bank, UPI or cash deposit, tracked to the last step.",
    Screen: ScreenPaid,
  },
];

/* ───────────────────────── Story ───────────────────────── */

export function HomeStory() {
  const reduce = useReducedMotion();
  const [active, setActive] = useState(0);
  const refs = useRef<Array<HTMLDivElement | null>>([]);

  // The chapter crossing the middle of the screen is the one on stage.
  useEffect(() => {
    if (!("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActive(Number((entry.target as HTMLElement).dataset.index));
        }
      },
      { rootMargin: "-45% 0px -45% 0px", threshold: 0 },
    );
    refs.current.forEach((el) => el && io.observe(el));
    return () => io.disconnect();
  }, []);

  const Active = chapters[active].Screen;

  return (
    <section id="how-it-works" className="scroll-mt-20 py-16 sm:py-24">
      <div className="hp-container">
        <h2 className="hp-title hp-reveal mx-auto max-w-[40rem] text-center text-[2.1rem] text-[var(--hp-ink)] sm:text-[3.2rem]">
          From USDT to rupees in four moves.
        </h2>

        {/* Desktop: chapters scroll, the phone stays and changes screen. */}
        <div className="mt-16 hidden gap-16 lg:grid lg:grid-cols-[1fr_1fr]">
          <div>
            {chapters.map((c, i) => (
              <div
                key={c.n}
                ref={(el) => {
                  refs.current[i] = el;
                }}
                data-index={i}
                className="flex min-h-[78vh] flex-col justify-center"
              >
                <motion.div
                  animate={{ opacity: active === i ? 1 : 0.28, x: active === i ? 0 : -6 }}
                  transition={{ duration: reduce ? 0 : 0.45, ease: EASE }}
                >
                  <p className="hp-num text-[15px] font-semibold text-[var(--hp-brand)]">{c.n}</p>
                  <h3 className="hp-title mt-3 text-[2.6rem] text-[var(--hp-ink)]">{c.title}</h3>
                  <p className="hp-lede mt-4 max-w-[28rem] text-[18px]">{c.line}</p>
                </motion.div>
              </div>
            ))}
          </div>
          <div className="relative">
            <div className="sticky top-[calc(50vh-310px)]">
              <div className="mb-5 flex justify-center gap-1.5">
                {chapters.map((c, i) => (
                  <span
                    key={c.n}
                    className="h-1 rounded-full transition-all duration-500"
                    style={{ width: active === i ? 28 : 10, background: active >= i ? "var(--hp-brand)" : "var(--hp-line-strong)" }}
                  />
                ))}
              </div>
              <Phone>
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={active}
                    initial={reduce ? { opacity: 0 } : { opacity: 0, y: 16, filter: "blur(4px)" }}
                    animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                    exit={reduce ? { opacity: 0 } : { opacity: 0, y: -12, filter: "blur(4px)" }}
                    transition={{ duration: 0.35, ease: EASE }}
                  >
                    <Active play />
                  </motion.div>
                </AnimatePresence>
              </Phone>
            </div>
          </div>
        </div>

        {/* Phones and tablets: each chapter with its own screen. */}
        <div className="mt-12 space-y-14 lg:hidden">
          {chapters.map((c) => (
            <MobileChapter key={c.n} chapter={c} />
          ))}
        </div>
      </div>
    </section>
  );
}

function MobileChapter({ chapter }: { chapter: (typeof chapters)[number] }) {
  const { ref, inView } = useInView<HTMLDivElement>(0.4);
  const Screen = chapter.Screen;
  return (
    <div ref={ref} className="grid items-center gap-8 sm:grid-cols-2">
      <div className="text-center sm:text-left">
        <p className="hp-num text-[14px] font-semibold text-[var(--hp-brand)]">{chapter.n}</p>
        <h3 className="hp-title mt-2 text-[1.9rem] text-[var(--hp-ink)]">{chapter.title}</h3>
        <p className="hp-lede mx-auto mt-3 max-w-[26rem] text-[16px] sm:mx-0">{chapter.line}</p>
      </div>
      <motion.div
        initial={false}
        animate={inView ? { opacity: 1, y: 0 } : { opacity: 0, y: 24 }}
        transition={{ duration: 0.6, ease: EASE }}
      >
        <Phone>
          <Screen play={inView} />
        </Phone>
      </motion.div>
    </div>
  );
}

/* ───────────────────────── Proof numbers ───────────────────────── */

const proof = [
  { to: 800, suffix: "+", label: "Clients" },
  { to: 400, prefix: "$", suffix: "k+", label: "Converted to INR" },
  { to: 99.8, suffix: "%", decimals: 1, label: "Payment accuracy" },
  { to: 0, label: "Payment issues" },
];

const audience: Array<{ name: string; line: string; Icon: typeof Landmark }> = [
  { name: "Freelancers", line: "Paid in USDT? Get rupees.", Icon: Laptop },
  { name: "Businesses", line: "Stablecoin receipts, settled to your account.", Icon: Building2 },
  { name: "Traders", line: "Profits to INR at a rate you see first.", Icon: LineChart },
];

export function HomeNumbers() {
  const { ref, inView } = useInView<HTMLDivElement>(0.3);
  return (
    <section aria-label="Who AMOTCX is for" className="py-14 sm:py-20">
      <div className="hp-container grid items-center gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16">
        <div className="order-2 lg:order-1">
          <h2 className="hp-title hp-reveal text-[2.1rem] text-[var(--hp-ink)] sm:text-[3rem]">
            Your USDT, settled in INR.
            <br />
            <span className="text-[var(--hp-brand)]">For people who earn in crypto.</span>
          </h2>

          <ul className="mt-8 space-y-5">
            {audience.map(({ name, line, Icon }) => (
              <li key={name} className="hp-reveal flex gap-4">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[var(--hp-brand-soft)] text-[var(--hp-brand)]">
                  <Icon className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-[17px] font-semibold tracking-[-0.01em] text-[var(--hp-ink)]">{name}</p>
                  <p className="mt-0.5 text-[15px] leading-relaxed text-[var(--hp-ink-2)]">{line}</p>
                </div>
              </li>
            ))}
          </ul>

          <div ref={ref} className="mt-10 grid grid-cols-2 gap-x-6 gap-y-6 border-t border-[var(--hp-line)] pt-8 sm:grid-cols-4">
            {proof.map((p) => (
              <div key={p.label}>
                <p className="hp-num text-[1.9rem] font-semibold leading-none tracking-[-0.04em] text-[var(--hp-ink)] sm:text-[2.2rem]">
                  <CountUp to={p.to} prefix={p.prefix} suffix={p.suffix} decimals={p.decimals} start={inView} />
                </p>
                <p className="mt-2 text-[13px] text-[var(--hp-muted)]">{p.label}</p>
              </div>
            ))}
          </div>
        </div>
        <div className="order-1 mx-auto w-full max-w-[520px] lg:order-2">
          <Globe />
        </div>
      </div>
    </section>
  );
}
