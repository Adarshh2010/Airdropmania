import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Headphones } from "lucide-react";
import { APP_ROUTES } from "@/lib/domain";
import { TELEGRAM_SUPPORT_URL } from "@/lib/support-links";
import { HeroPhone } from "@/components/home/hero-phone";

/* ───────────────────────── Hero ───────────────────────── */

const networks = [
  { label: "BNB Chain", image: "/chains/bnb.png" },
  { label: "Ethereum", image: "/chains/eth.svg" },
  { label: "TRC20", image: "/chains/trc.png" },
  { label: "Solana", image: "/chains/sol.svg" },
  { label: "Base", image: "/chains/base.svg" },
];

const proofPoints = ["Rate shown before you pay", "Deposits checked on-chain", "Track every payout", "Real people on support"];

export function HomeHero() {
  return (
    <section id="home" className="relative overflow-hidden pb-16 pt-28 sm:pb-24 sm:pt-36 lg:pb-28">
      <div className="hp-container grid items-center gap-14 lg:grid-cols-[1.1fr_0.9fr] lg:gap-10">
        <div>
          <p className="hp-kicker hp-rise">Secure stablecoin settlement platform</p>

          <h1 className="hp-display hp-rise hp-rise-1 mt-5 text-[2.9rem] text-[var(--hp-ink)] sm:text-[4.25rem] lg:text-[5.1rem]">
            Move USDT to Fiat
            <br />
            <span className="text-[var(--hp-brand)]">with confidence.</span>
          </h1>

          <p className="hp-lede hp-rise hp-rise-2 mt-6 max-w-[34rem] text-[17px] sm:text-[19px]">
            Sell USDT at a rate you see upfront and get INR in your bank, UPI or cash deposit. Every step is tracked, start to payout.
          </p>

          <div className="hp-rise hp-rise-3 mt-8 flex flex-col gap-3 sm:flex-row">
            <Link href={APP_ROUTES.register} className="hp-btn hp-btn-primary w-full sm:w-auto">
              Start settlement
              <ArrowRight className="hp-arrow h-4 w-4" />
            </Link>
            <Link
              href={TELEGRAM_SUPPORT_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="hp-btn hp-btn-ghost w-full sm:w-auto"
            >
              <Headphones className="h-4 w-4" />
              Talk to support
            </Link>
          </div>

          <ul className="hp-rise hp-rise-4 mt-8 grid grid-cols-2 gap-x-6 gap-y-2.5 text-[14px] text-[var(--hp-ink-2)] sm:flex sm:flex-wrap sm:gap-x-6">
            {proofPoints.map((item) => (
              <li key={item} className="flex items-center gap-2">
                <span className="h-px w-3 bg-[var(--hp-brand)]" aria-hidden />
                {item}
              </li>
            ))}
          </ul>

          <div className="hp-rise hp-rise-4 mt-10 border-t border-[var(--hp-line)] pt-5">
            <p className="text-[12px] font-medium text-[var(--hp-muted)]">Settle from any of 5 networks</p>
            <ul className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-3">
              {networks.map((network) => (
                <li key={network.label} className="flex items-center gap-2 text-[13px] font-medium text-[var(--hp-ink-2)]">
                  <Image src={network.image} alt="" width={20} height={20} className="h-5 w-5 object-contain" />
                  {network.label}
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="hp-rise hp-rise-2 relative">
          <div
            className="pointer-events-none absolute inset-x-6 top-10 bottom-0 rounded-[48px] bg-[var(--hp-brand-soft)] sm:inset-x-10"
            aria-hidden
          />
          <div className="relative py-6">
            <HeroPhone />
          </div>
        </div>
      </div>
    </section>
  );
}

/* ───────────────────────── Proof numbers ───────────────────────── */

const proof = [
  { value: "800+", label: "Clients", detail: "Repeat OTC users" },
  { value: "$400k+", label: "Transaction volume", detail: "Settlement history" },
  { value: "0", label: "Payment issues", detail: "Clean payment record" },
  { value: "99.8%", label: "Payment accuracy", detail: "Tracked operations" },
];

export function HomeProof() {
  return (
    <section aria-label="AMOTCX in numbers" className="border-y border-[var(--hp-line)] bg-[var(--hp-surface)]">
      <dl className="hp-container grid grid-cols-2 lg:grid-cols-4">
        {proof.map((item, index) => (
          <div
            key={item.label}
            className={[
              "py-7 sm:py-9",
              index % 2 === 1 ? "pl-5 sm:pl-8" : "pr-5 sm:pr-8",
              index % 2 === 1 ? "border-l border-[var(--hp-line)]" : "",
              index >= 2 ? "border-t border-[var(--hp-line)] lg:border-t-0" : "",
              index >= 1 ? "lg:border-l lg:pl-8" : "",
              "lg:pr-8",
            ].join(" ")}
          >
            <dt className="text-[13px] font-medium text-[var(--hp-muted)]">{item.label}</dt>
            <dd className="hp-num mt-2 text-[2rem] font-semibold leading-none text-[var(--hp-ink)] sm:text-[2.6rem]">
              {item.value}
            </dd>
            <dd className="mt-2 text-[13px] text-[var(--hp-muted)]">{item.detail}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/* ───────────────────────── Four steps ───────────────────────── */

const steps = [
  {
    title: "Deposit USDT",
    tag: "5 networks",
    desc: "Send USDT to your personal deposit address, or connect your wallet and pay in one tap.",
    meta: "EVM · TRC20 · SOL",
  },
  {
    title: "We confirm it",
    tag: "Automatic",
    desc: "We check your transfer on the blockchain and credit your balance automatically, usually within seconds.",
    meta: "Node confirmed",
  },
  {
    title: "Lock your rate",
    tag: "No surprises",
    desc: "See the exact INR amount before you place the order. The rate you lock is the rate you get.",
    meta: "0.00% slippage",
  },
  {
    title: "Get paid in INR",
    tag: "Payout",
    desc: "INR goes straight to your verified bank account, UPI ID or CDM cash deposit.",
    meta: "IMPS · UPI · CDM",
  },
];

export function HomeSteps() {
  return (
    <section id="how-it-works" className="scroll-mt-20 py-20 sm:py-28">
      <div className="hp-container">
        <div className="grid gap-6 lg:grid-cols-[1fr_1fr] lg:items-end">
          <div>
            <p className="hp-kicker">How it works</p>
            <h2 className="hp-title mt-4 text-[2.2rem] text-[var(--hp-ink)] sm:text-[3.2rem]">
              Four steps from USDT to INR.
            </h2>
          </div>
          <p className="hp-lede max-w-md text-[16px] lg:justify-self-end">
            No hidden steps and no guesswork. Here is exactly what happens to your money.
          </p>
        </div>

        <ol className="mt-12 grid gap-px overflow-hidden rounded-3xl border border-[var(--hp-line)] bg-[var(--hp-line)] sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((step, index) => (
            <li key={step.title} className="flex flex-col bg-[var(--hp-surface)] p-6 sm:p-7">
              <div className="flex items-center justify-between">
                <span className="hp-num text-[13px] font-semibold text-[var(--hp-brand)]">0{index + 1}</span>
                <span className="text-[12px] text-[var(--hp-muted)]">{step.tag}</span>
              </div>
              <h3 className="mt-5 text-[20px] sm:mt-8 font-semibold tracking-[-0.025em] text-[var(--hp-ink)]">{step.title}</h3>
              <p className="mt-2.5 flex-1 text-[14.5px] leading-[1.6] text-[var(--hp-ink-2)]">{step.desc}</p>
              <p className="hp-num mt-6 border-t border-[var(--hp-line)] pt-4 text-[12px] text-[var(--hp-muted)]">
                {step.meta}
              </p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/* ───────────────────────── Destinations + trust ───────────────────────── */

const destinations = [
  { rail: "UPI ID", state: "Saved", note: "Instant transfer to any UPI handle" },
  { rail: "Bank account", state: "Verified", note: "IMPS to your verified account" },
  { rail: "Cash deposit", state: "Reviewed", note: "CDM deposit after review" },
  { rail: "Support review", state: "Available", note: "A person checks unusual payouts" },
];


const trustMetrics = [
  { value: "2", label: "Settlement assets" },
  { value: "4", label: "Payment channels" },
  { value: "1", label: "Status trail" },
  { value: "0", label: "Hidden fees" },
];

export function HomeDestinations() {
  return (
    <section id="features" className="scroll-mt-20 pb-20 sm:pb-28">
      <div className="hp-container grid gap-6 lg:grid-cols-2">
        {/* Destinations */}
        <div className="hp-card flex flex-col rounded-3xl p-6 sm:p-9">
          <p className="hp-kicker">Payout destinations</p>
          <h2 className="hp-title mt-4 text-[1.9rem] text-[var(--hp-ink)] sm:text-[2.5rem]">
            Choose where your INR lands.
          </h2>
          <ul className="mt-8 divide-y divide-[var(--hp-line)] border-y border-[var(--hp-line)]">
            {destinations.map((item) => (
              <li key={item.rail} className="flex items-center justify-between gap-4 py-4">
                <div>
                  <p className="text-[16px] font-semibold tracking-[-0.02em] text-[var(--hp-ink)]">{item.rail}</p>
                  <p className="mt-0.5 text-[13px] text-[var(--hp-muted)]">{item.note}</p>
                </div>
                <span className="shrink-0 rounded-full bg-[var(--hp-brand-soft)] px-2.5 py-1 text-[12px] font-semibold text-[var(--hp-brand)]">
                  {item.state}
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-6 text-[14px] leading-6 text-[var(--hp-ink-2)]">
            Save your details once. See the rate before you confirm and the status of every payout after.
          </p>
        </div>

        {/* Trust */}
        <div className="flex flex-col overflow-hidden rounded-3xl border border-[var(--hp-dark-line)] bg-[var(--hp-dark)] p-6 text-white sm:p-9">
          <p className="hp-kicker !text-white/55">Trust layer</p>
          <h2 className="hp-title mt-4 text-[1.9rem] sm:text-[2.5rem]">Every transfer, checked and visible.</h2>
          <p className="mt-4 max-w-md text-[15px] leading-[1.65] text-white/65">
            We check the asset, confirm your deposit, verify the payout channel and keep support in the loop, all in one trail you can follow.
          </p>

          {/* Route */}
          <div className="mt-8 rounded-2xl border border-[var(--hp-dark-line)] bg-[var(--hp-dark-2)] p-5">
            <div className="flex items-center justify-between text-[12px] text-white/55">
              <span>Route engine</span>
              <span>Crypto in. INR out.</span>
            </div>
            <div className="mt-5 grid grid-cols-[auto_1fr_auto_1fr_auto] items-center gap-3">
              <RouteNode label="USDT" />
              <span className="hp-flow-line h-px bg-white/15" />
              <RouteNode label="Verify" strong />
              <span className="hp-flow-line h-px bg-white/15" />
              <RouteNode label="INR" />
            </div>
          </div>

          <dl className="mt-6 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-[var(--hp-dark-line)] bg-[var(--hp-dark-line)] sm:grid-cols-4">
            {trustMetrics.map((item) => (
              <div key={item.label} className="bg-[var(--hp-dark)] p-4">
                <dd className="hp-num text-[1.75rem] font-semibold leading-none">{item.value}</dd>
                <dt className="mt-2 text-[12px] text-white/55">{item.label}</dt>
              </div>
            ))}
          </dl>

          <ul className="mt-6 space-y-2 text-[14px] text-white/75">
            {["Rate shown before every order", "Wallet balance always visible", "Support sees the same trail you do"].map((item) => (
              <li key={item} className="flex items-center gap-2.5">
                <span className="h-px w-3 bg-[#3ecf96]" aria-hidden />
                {item}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

function RouteNode({ label, strong }: { label: string; strong?: boolean }) {
  return (
    <span
      className={[
        "flex h-11 min-w-11 items-center justify-center rounded-xl px-3 text-[12px] font-semibold",
        strong ? "bg-[#3ecf96] text-[#04130c]" : "border border-white/15 text-white/85",
      ].join(" ")}
    >
      {label}
    </span>
  );
}

/* ───────────────────────── Audience ───────────────────────── */

const audience = ["Crypto traders", "Airdrop hunters", "Freelancers", "Business owners", "Wallet teams"];

export function HomeAudience() {
  return (
    <section className="border-y border-[var(--hp-line)] py-20 sm:py-28">
      <div className="hp-container grid gap-10 lg:grid-cols-[0.9fr_1.1fr]">
        <div>
          <p className="hp-kicker">Built for real users</p>
          <h2 className="hp-title mt-4 text-[2.1rem] text-[var(--hp-ink)] sm:text-[3rem]">
            Made for the people moving crypto into INR.
          </h2>
          <p className="hp-lede mt-5 max-w-md text-[16px]">
            Built around the jobs people already do with crypto: trade, earn, collect rewards, and settle into INR when they need liquidity.
          </p>
          <p className="mt-6 text-[14px] font-medium text-[var(--hp-brand)]">Every path ends in INR.</p>
        </div>
        <ul className="self-end">
          {audience.map((item, index) => (
            <li
              key={item}
              className="group flex items-baseline justify-between gap-4 border-b border-[var(--hp-line)] py-4 first:border-t sm:py-5"
            >
              <span className="text-[1.6rem] font-semibold tracking-[-0.035em] text-[var(--hp-ink)] transition-colors group-hover:text-[var(--hp-brand)] sm:text-[2.1rem]">
                {item}
              </span>
              <span className="hp-num shrink-0 text-[13px] text-[var(--hp-muted)]">0{index + 1}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* ───────────────────────── Reviews ───────────────────────── */

const reviews = [
  {
    name: "Rajesh K.",
    location: "Mumbai",
    text: "Settlement is consistently on time, and the rate is clear before I fund my wallet.",
    amount: "₹2.5L+ converted",
  },
  {
    name: "Priya S.",
    location: "Bangalore",
    text: "The process feels transparent. Manual verification makes large transfers feel safer.",
    amount: "₹1.8L+ converted",
  },
  {
    name: "Amit D.",
    location: "Delhi",
    text: "Quick and professional. Support resolved my issue without making the process stressful.",
    amount: "₹4L+ converted",
  },
  {
    name: "Sneha R.",
    location: "Hyderabad",
    text: "The calculator shows exactly what I receive before I transfer. No surprises.",
    amount: "₹75K+ converted",
  },
];

export function HomeReviews() {
  return (
    <section id="support" className="scroll-mt-20 py-20 sm:py-28">
      <div className="hp-container">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="hp-kicker">What clients say</p>
            <h2 className="hp-title mt-4 text-[2.1rem] text-[var(--hp-ink)] sm:text-[3rem]">Trusted by repeat clients.</h2>
          </div>
          <p className="text-[14px] text-[var(--hp-muted)]">OTC clients across India</p>
        </div>

        <ul className="hp-rail -mx-5 mt-10 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-2 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 lg:grid-cols-4">
          {reviews.map((review) => (
            <li
              key={review.name}
              className="hp-card flex w-[82%] shrink-0 snap-start flex-col rounded-3xl p-6 sm:w-auto"
            >
              <p className="text-[13px] font-semibold tracking-[0.12em] text-[var(--hp-accent)]" aria-label="5 out of 5">
                ★★★★★
              </p>
              <blockquote className="mt-4 flex-1 text-[17px] font-medium leading-[1.5] tracking-[-0.015em] text-[var(--hp-ink)]">
                “{review.text}”
              </blockquote>
              <div className="mt-6 flex items-center justify-between border-t border-[var(--hp-line)] pt-4">
                <div>
                  <p className="text-[14px] font-semibold text-[var(--hp-ink)]">{review.name}</p>
                  <p className="text-[12px] text-[var(--hp-muted)]">{review.location}</p>
                </div>
                <p className="hp-num text-[12px] font-semibold text-[var(--hp-brand)]">{review.amount}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* ───────────────────────── Developers ───────────────────────── */

export function HomeDevelopers() {
  return (
    <section className="pb-20 sm:pb-28">
      <div className="hp-container">
        <div className="flex flex-col gap-6 rounded-3xl border border-[var(--hp-line)] bg-[var(--hp-sunken)] p-6 sm:p-9 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl">
            <p className="hp-kicker">For product teams</p>
            <h2 className="mt-3 text-[1.5rem] font-semibold leading-[1.2] tracking-[-0.03em] text-[var(--hp-ink)] sm:text-[1.9rem]">
              Building a wallet, exchange, broker, bot, or fintech app?
            </h2>
            <p className="mt-3 text-[15px] leading-[1.6] text-[var(--hp-ink-2)]">
              Test authenticated rates and non-binding quotes in the AMOTCX developer sandbox.
            </p>
          </div>
          <Link href="/developers" className="hp-btn hp-btn-ghost w-full shrink-0 bg-[var(--hp-surface)] sm:w-auto">
            Explore developers
            <ArrowUpRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </section>
  );
}

/* ───────────────────────── Final call to action ───────────────────────── */

export function HomeFinalCta() {
  return (
    <section className="pb-20 sm:pb-28">
      <div className="hp-container">
        <div className="relative overflow-hidden rounded-[32px] bg-[var(--hp-brand)] px-6 py-14 text-center text-[var(--hp-on-brand)] sm:px-10 sm:py-20">
          <h2 className="hp-title mx-auto max-w-2xl text-[2.2rem] sm:text-[3.4rem]">
            Your next settlement starts with one order.
          </h2>
          <p className="mx-auto mt-4 max-w-md text-[16px] leading-[1.6] opacity-80">
            See the live rate, deposit on any of 5 networks, and receive INR to UPI, bank or CDM.
          </p>
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <Link
              href={APP_ROUTES.register}
              className="hp-btn w-full bg-[var(--hp-on-brand)] text-[var(--hp-brand)] hover:opacity-90 sm:w-auto"
            >
              Start settlement
              <ArrowRight className="hp-arrow h-4 w-4" />
            </Link>
            <Link href="/#sell-usdt" className="hp-btn w-full border border-current/25 sm:w-auto">
              Check today&apos;s rate
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
