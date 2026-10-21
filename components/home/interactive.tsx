"use client";

import { useEffect, useId, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowDownUp, ArrowRight, Minus, Plus } from "lucide-react";
import { useRate } from "@/components/rate-provider";
import { APP_ROUTES } from "@/lib/domain";
import { cn } from "@/lib/utils";

/* ───────────────────────── SWP ───────────────────────── */

const swpProof = [
  { label: "Set once", detail: "Amount and day" },
  { label: "Runs safely", detail: "Only if funded" },
  { label: "Track payout", detail: "Visible status" },
];

function inr(amount: number) {
  return amount.toLocaleString("en-IN", { maximumFractionDigits: 0 });
}

export function HomeSwp() {
  const { rate, loading } = useRate();
  const [amount, setAmount] = useState(50000);
  const usdtNeeded = rate > 0 ? amount / rate : 0;
  const step = 5000;

  return (
    <section id="swp" className="scroll-mt-20 py-20 sm:py-28">
      <div className="hp-container grid items-center gap-12 lg:grid-cols-[1fr_0.9fr] lg:gap-16">
        <div className="hp-reveal">
          <p className="hp-kicker">Smart Withdrawal Plan</p>
          <h2 className="hp-title mt-4 text-[2.1rem] text-[var(--hp-ink)] sm:text-[3rem]">
            Monthly INR payouts without repeating the same steps.
          </h2>
          <p className="hp-lede mt-5 max-w-lg text-[16px]">
            Set the amount, day and destination once. Each month AMOTCX pays out automatically, only if your wallet has the balance.
          </p>

          <dl className="mt-8 grid grid-cols-3 gap-2">
            {swpProof.map((item) => (
              <div key={item.label} className="rounded-xl bg-[var(--hp-sunken)] px-3 py-3">
                <dt className="text-[15px] font-semibold tracking-[-0.02em] text-[var(--hp-ink)]">{item.label}</dt>
                <dd className="mt-1 text-[13px] text-[var(--hp-muted)]">{item.detail}</dd>
              </div>
            ))}
          </dl>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link href={APP_ROUTES.register} className="hp-btn hp-btn-primary w-full sm:w-auto">
              Create SWP Plan
              <ArrowRight className="hp-arrow h-4 w-4" />
            </Link>
            <Link href="/how-it-works#swp" className="hp-btn hp-btn-ghost w-full sm:w-auto">
              Learn more
            </Link>
          </div>
        </div>

        {/* Plan card */}
        <div className="hp-reveal-scale hp-card mx-auto w-full max-w-md rounded-[28px] p-5 sm:p-7">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[12px] text-[var(--hp-muted)]">Smart Withdrawal Plan</p>
              <p className="mt-0.5 text-[18px] font-semibold tracking-[-0.025em] text-[var(--hp-ink)]">Monthly payout</p>
            </div>
            <span className="rounded-full bg-[var(--hp-brand-soft)] px-2.5 py-1 text-[12px] font-semibold text-[var(--hp-brand)]">
              Active
            </span>
          </div>

          <div className="mt-6 rounded-2xl bg-[var(--hp-sunken)] p-5">
            <p className="text-[12px] text-[var(--hp-muted)]">You receive every month</p>
            <p className="hp-num mt-1 text-[2.4rem] font-semibold leading-none text-[var(--hp-ink)]">₹{inr(amount)}</p>
            <p className="hp-num mt-2 text-[12px] text-[var(--hp-muted)]">
              ≈ {loading ? "—" : usdtNeeded.toLocaleString("en-IN", { maximumFractionDigits: 2 })} USDT at today&apos;s rate
            </p>

            <div className="mt-5 flex items-center gap-3">
              <button
                type="button"
                aria-label="Decrease amount"
                onClick={() => setAmount((value) => Math.max(5000, value - step))}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[var(--hp-line-strong)] bg-[var(--hp-surface)] text-[var(--hp-ink)]"
              >
                <Minus className="h-4 w-4" />
              </button>
              <input
                type="range"
                min={5000}
                max={500000}
                step={step}
                value={amount}
                aria-label="Monthly payout amount"
                onChange={(event) => setAmount(Number(event.target.value))}
                className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-[var(--hp-line-strong)] accent-[var(--hp-brand)]"
              />
              <button
                type="button"
                aria-label="Increase amount"
                onClick={() => setAmount((value) => Math.min(500000, value + step))}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[var(--hp-line-strong)] bg-[var(--hp-surface)] text-[var(--hp-ink)]"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </div>

          <dl className="mt-4 grid grid-cols-3 gap-2 text-center">
            {[
              { label: "Day", value: "05" },
              { label: "Next", value: "5d" },
              { label: "Rule", value: "If funded" },
            ].map((item) => (
              <div key={item.label} className="rounded-xl bg-[var(--hp-sunken)] px-2 py-3">
                <dt className="text-[11px] text-[var(--hp-muted)]">{item.label}</dt>
                <dd className="hp-num mt-1 text-[15px] font-semibold text-[var(--hp-ink)]">{item.value}</dd>
              </div>
            ))}
          </dl>

          <p className="mt-4 flex items-center justify-center gap-2 text-[12px] text-[var(--hp-muted)]">
            AMOTCX wallet
            <ArrowRight className="h-3.5 w-3.5 text-[var(--hp-brand)]" aria-hidden />
            Your bank, on day 05
          </p>
        </div>
      </div>
    </section>
  );
}

/* ───────────────────────── Calculator ───────────────────────── */

const chains = [
  { id: "trc20", code: "TRC20", network: "Tron", logo: "/chains/trc.png" },
  { id: "bep20", code: "BEP20", network: "BSC", logo: "/chains/bnb.png" },
  { id: "erc20", code: "ERC20", network: "Ethereum", logo: "/chains/eth.svg" },
  { id: "sol", code: "SOL", network: "Solana", logo: "/chains/sol.svg" },
  { id: "base", code: "BASE", network: "Base USDC", logo: "/chains/base.svg" },
];

function formatAmount(value: number, decimals = 2) {
  if (!Number.isFinite(value)) return "";
  return String(Math.round(value * 10 ** decimals) / 10 ** decimals);
}

export function HomeCalculator() {
  const { rate, loading } = useRate();
  const [amount, setAmount] = useState("1000");
  const [inrAmount, setInrAmount] = useState("");
  const [selectedChain, setSelectedChain] = useState("trc20");
  const [lastEdited, setLastEdited] = useState<"usdt" | "inr">("usdt");
  const asset = selectedChain === "base" ? "USDC" : "USDT";
  const usdtId = useId();
  const inrId = useId();

  useEffect(() => {
    if (loading) return;
    if (lastEdited === "inr") {
      const value = parseFloat(inrAmount);
      setAmount(Number.isFinite(value) ? formatAmount(value / rate, 4) : "");
      return;
    }
    const value = parseFloat(amount);
    setInrAmount(Number.isFinite(value) ? formatAmount(value * rate) : "");
  }, [amount, inrAmount, lastEdited, rate, loading]);

  const onUsdt = (value: string) => {
    setLastEdited("usdt");
    setAmount(value);
    const parsed = parseFloat(value);
    setInrAmount(Number.isFinite(parsed) ? formatAmount(parsed * rate) : "");
  };

  const onInr = (value: string) => {
    setLastEdited("inr");
    setInrAmount(value);
    const parsed = parseFloat(value);
    setAmount(Number.isFinite(parsed) ? formatAmount(parsed / rate, 4) : "");
  };

  const fieldClass =
    "hp-num w-full min-w-0 bg-transparent text-[1.9rem] font-semibold text-[var(--hp-ink)] outline-none placeholder:text-[var(--hp-muted)] sm:text-[2.2rem] [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none";

  return (
    <section id="sell-usdt" className="scroll-mt-20 bg-[var(--hp-surface)] py-20 sm:py-28">
      <div className="hp-container grid gap-12 lg:grid-cols-[0.85fr_1.15fr] lg:gap-16">
        <div className="hp-reveal min-w-0">
          <p className="hp-kicker">Preview before you transfer</p>
          <h2 className="hp-title mt-4 text-[2.1rem] text-[var(--hp-ink)] sm:text-[3rem]">Live Rate Calculator</h2>
          <p className="hp-lede mt-5 max-w-sm text-[16px]">See exactly what you&apos;ll receive before you sell.</p>

          <div className="mt-8 inline-flex items-baseline gap-3 rounded-2xl bg-[var(--hp-sunken)] px-5 py-4 ring-1 ring-[var(--hp-line)]">
            <span className="text-[13px] text-[var(--hp-muted)]">Live rate</span>
            <span className="hp-num text-[1.4rem] font-semibold text-[var(--hp-ink)]">
              {loading ? "—" : `1 ${asset} = ₹${rate.toFixed(2)}`}
            </span>
          </div>
          <p className="mt-4 text-[13px] text-[var(--hp-muted)]">0 platform fee on every network.</p>
        </div>

        <div className="hp-reveal-scale min-w-0 rounded-[28px] bg-[var(--hp-sunken)] p-4 ring-1 ring-[var(--hp-line)] sm:p-6">
          {/* Network */}
          <p className="px-1 text-[13px] font-medium text-[var(--hp-muted)]">Network</p>
          <div className="hp-rail -mx-4 mt-2 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:grid sm:grid-cols-5 sm:px-0" role="radiogroup" aria-label="Network">
            {chains.map((chain) => {
              const active = chain.id === selectedChain;
              return (
                <button
                  key={chain.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setSelectedChain(chain.id)}
                  className={cn(
                    "flex shrink-0 items-center gap-2 rounded-xl border px-3 py-2.5 text-left transition-colors sm:flex-col sm:items-start sm:gap-1.5",
                    active
                      ? "border-[var(--hp-brand)] bg-[var(--hp-surface)] shadow-[0_0_0_1px_var(--hp-brand)]"
                      : "border-[var(--hp-line)] bg-[var(--hp-surface)] hover:border-[var(--hp-line-strong)]",
                  )}
                >
                  <Image src={chain.logo} alt="" width={20} height={20} className="h-5 w-5 object-contain" />
                  <span>
                    <span className="block text-[13px] font-semibold text-[var(--hp-ink)]">{chain.code}</span>
                    <span className="block text-[11px] text-[var(--hp-muted)]">{chain.network}</span>
                  </span>
                </button>
              );
            })}
          </div>

          {/* Amounts */}
          <div className="mt-5 rounded-2xl bg-[var(--hp-surface)] p-4 ring-1 ring-[var(--hp-line)] sm:p-5">
            <label htmlFor={usdtId} className="text-[13px] text-[var(--hp-muted)]">You sell</label>
            <div className="mt-1 flex items-center gap-3">
              <input
                id={usdtId}
                type="number"
                inputMode="decimal"
                min="0"
                value={amount}
                onChange={(event) => onUsdt(event.target.value)}
                className={fieldClass}
                placeholder="0"
              />
              <span className="shrink-0 rounded-full border border-[var(--hp-line)] px-3 py-1.5 text-[13px] font-semibold text-[var(--hp-ink)]">{asset}</span>
            </div>
          </div>
          <div className="relative z-10 -my-3 flex justify-center">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--hp-surface)] text-[var(--hp-muted)] ring-1 ring-[var(--hp-line)]">
              <ArrowDownUp className="h-4 w-4" />
            </span>
          </div>
          <div className="rounded-2xl bg-[var(--hp-surface)] p-4 ring-1 ring-[var(--hp-line)] sm:p-5">
            <label htmlFor={inrId} className="text-[13px] text-[var(--hp-muted)]">You receive</label>
            <div className="mt-1 flex items-center gap-3">
              <span className="hp-num text-[1.9rem] font-semibold text-[var(--hp-muted)] sm:text-[2.2rem]">₹</span>
              <input
                id={inrId}
                type="number"
                inputMode="decimal"
                min="0"
                value={inrAmount}
                onChange={(event) => onInr(event.target.value)}
                className={fieldClass}
                placeholder="0"
              />
              <span className="shrink-0 rounded-full border border-[var(--hp-line)] px-3 py-1.5 text-[13px] font-semibold text-[var(--hp-ink)]">INR</span>
            </div>
          </div>

          <Link href={APP_ROUTES.createOrder} className="hp-btn hp-btn-primary mt-5 w-full">
            Start Selling
            <ArrowRight className="hp-arrow h-4 w-4" />
          </Link>
          <p className="mt-3 text-center text-[12px] text-[var(--hp-muted)]">
            Only transact in round figures for a better experience
          </p>
        </div>
      </div>
    </section>
  );
}

/* ───────────────────────── FAQ ───────────────────────── */

const faqs = [
  {
    question: "How are rates calculated?",
    answer:
      "The current USDT/INR rate is shown before you create an order. You can see the exact INR value before confirming.",
  },
  {
    question: "How long do payouts take?",
    answer:
      "Most payouts complete after blockchain confirmation and AMOTCX review. Larger transfers may take longer for verification.",
  },
  {
    question: "What are the tax and freeze policies?",
    answer:
      "AMOTCX does not add extra taxes on trades. Users only need to handle their own income tax obligations, if applicable. Our CDM process is highly secure, and in the unlikely event of an account freeze related to our transaction, AMOTCX provides a 100% refund guarantee.",
  },
  {
    question: "Which networks are supported?",
    answer:
      "AMOTCX supports TRC20, BEP20, ERC20, Solana, and Base USDC where available. Use the network shown in the order flow.",
  },
  {
    question: "Is manual verification required?",
    answer:
      "Yes. AMOTCX checks confirmations before completing settlement so the payout process stays safer and traceable.",
  },
  {
    question: "How can I contact support?",
    answer:
      "Use Support from the app or the public contact links. The team helps with deposits, withdrawals, SWP, and account issues.",
  },
  {
    question: "How do referral rewards work?",
    answer:
      "Rewards are based on completed settlement activity. Eligible rewards can be claimed to your AMOTCX wallet.",
  },
  {
    question: "What is the minimum transaction size?",
    answer:
      "UPI orders start from ₹3,000. CDM and bank transfer orders start from ₹10,000. Larger orders may need extra verification.",
  },
];

export function HomeFaq() {
  const [open, setOpen] = useState<number | null>(0);
  const [showAll, setShowAll] = useState(false);
  const visible = showAll ? faqs : faqs.slice(0, 5);

  return (
    <section id="faq" className="scroll-mt-20 py-20 sm:py-28">
      <div className="hp-container grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
        <div className="hp-reveal">
          <p className="hp-kicker">Quick answers</p>
          <h2 className="hp-title mt-4 text-[2.1rem] text-[var(--hp-ink)] sm:text-[3rem]">Questions, answered.</h2>
          <p className="hp-lede mt-5 max-w-sm text-[16px]">
            Straight answers to what people ask before they move money.
          </p>
        </div>

        <div className="hp-reveal">
          <ul className="space-y-2">
            {visible.map((item, index) => {
              const isOpen = open === index;
              const panelId = `hp-faq-${index}`;
              return (
                <li key={item.question} className={cn("rounded-2xl px-4 transition-colors sm:px-5", isOpen ? "bg-[var(--hp-surface)] ring-1 ring-[var(--hp-line)]" : "bg-[var(--hp-sunken)]")}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => setOpen(isOpen ? null : index)}
                    className="flex w-full items-center justify-between gap-5 py-4 text-left sm:py-5"
                  >
                    <span className="text-[16px] font-semibold tracking-[-0.02em] text-[var(--hp-ink)] sm:text-[17px]">
                      {item.question}
                    </span>
                    <span
                      className={cn(
                        "relative h-7 w-7 shrink-0 rounded-full border border-[var(--hp-line-strong)] transition-transform duration-300",
                        isOpen && "rotate-45",
                      )}
                      aria-hidden
                    >
                      <span className="absolute left-1/2 top-1/2 h-px w-3 -translate-x-1/2 -translate-y-1/2 bg-[var(--hp-ink)]" />
                      <span className="absolute left-1/2 top-1/2 h-3 w-px -translate-x-1/2 -translate-y-1/2 bg-[var(--hp-ink)]" />
                    </span>
                  </button>
                  <div
                    id={panelId}
                    className={cn(
                      "grid transition-[grid-template-rows,opacity] duration-300 ease-out",
                      isOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
                    )}
                  >
                    <p className="overflow-hidden pr-10 text-[15px] leading-[1.65] text-[var(--hp-ink-2)]">
                      <span className="block pb-5">{item.answer}</span>
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
          {!showAll && (
            <button
              type="button"
              onClick={() => setShowAll(true)}
              className="mt-6 text-[14px] font-semibold text-[var(--hp-brand)] underline-offset-4 hover:underline"
            >
              Show {faqs.length - 5} more questions
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
