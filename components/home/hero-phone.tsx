"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { ArrowDown, ChevronRight, Landmark } from "lucide-react";
import { useRate } from "@/components/rate-provider";

/**
 * Product illustration of the AMOTCX sell flow. Uses the live platform rate
 * so the numbers on screen are always the real current quote. The example
 * amount and payout destination are illustrative, not live user activity.
 *
 * Enhanced: smooth animated counter for the INR payout value when rate
 * changes or on initial load, giving a premium "live ticker" feel.
 */

const EXAMPLE_USDT = 1000;

const stages = [
  { label: "Deposit received", detail: "BEP20 · 3 confirmations", color: "var(--hp-brand)" },
  { label: "Rate locked", detail: "Quote held for 50s", color: "var(--hp-brand)" },
  { label: "INR on the way", detail: "IMPS to ••••4821", color: "var(--hp-brand)" },
];

function inr(amount: number) {
  return amount.toLocaleString("en-IN", { maximumFractionDigits: 0 });
}

/**
 * Animated counter that smoothly rolls between values
 * for a premium financial dashboard feel.
 */
function AnimatedINR({ value, loading }: { value: number; loading: boolean }) {
  const [display, setDisplay] = useState(value);
  const prevRef = useRef(value);
  const frameRef = useRef(0);

  useEffect(() => {
    if (loading || !Number.isFinite(value)) return;
    const from = prevRef.current;
    const to = value;
    prevRef.current = to;

    if (from === to) {
      setDisplay(to);
      return;
    }

    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (media.matches) {
      setDisplay(to);
      return;
    }

    const duration = 800;
    const start = performance.now();

    const animate = (now: number) => {
      const elapsed = now - start;
      const progress = Math.min(elapsed / duration, 1);
      // Ease-out cubic
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = from + (to - from) * eased;
      setDisplay(current);
      if (progress < 1) {
        frameRef.current = requestAnimationFrame(animate);
      }
    };

    frameRef.current = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frameRef.current);
  }, [value, loading]);

  if (loading) return <span>—</span>;
  return <span>₹{inr(Math.round(display))}</span>;
}

export function HeroPhone() {
  const { rate, loading } = useRate();
  const [stage, setStage] = useState(0);
  const receive = EXAMPLE_USDT * rate;

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (media.matches) return;
    const id = window.setInterval(() => setStage((value) => (value + 1) % stages.length), 2600);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div className="relative mx-auto w-full max-w-[300px] sm:max-w-[320px]" aria-hidden>
      {/* Device */}
      <div className="hp-float relative rounded-[46px] bg-[#0b0f0d] p-[9px] shadow-[0_50px_100px_-40px_rgba(10,30,20,0.55),0_0_0_1px_rgba(255,255,255,0.06)_inset] dark:shadow-[0_50px_120px_-40px_rgba(0,0,0,0.9),0_0_0_1px_rgba(255,255,255,0.08)_inset]">
        <div className="relative overflow-hidden rounded-[38px] bg-[var(--hp-paper)]">
          {/* Status bar */}
          <div className="flex items-center justify-between px-6 pb-1 pt-3 text-[11px] font-semibold text-[var(--hp-ink)]">
            <span className="hp-num">9:41</span>
            <span className="absolute left-1/2 top-2.5 h-[22px] w-[86px] -translate-x-1/2 rounded-full bg-[#0b0f0d]" />
            <span className="flex items-center gap-1">
              <span className="h-2 w-3.5 rounded-[3px] border border-current opacity-80" />
            </span>
          </div>

          <div className="px-4 pb-5 pt-3">
            <div className="flex items-center justify-between">
              <p className="text-[15px] font-semibold tracking-[-0.02em] text-[var(--hp-ink)]">Sell USDT</p>
              <span className="rounded-full bg-[var(--hp-brand-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--hp-brand)]">
                Live rate
              </span>
            </div>

            {/* Sell / receive */}
            <div className="mt-3 rounded-2xl border border-[var(--hp-line)] bg-[var(--hp-surface)] p-3">
              <p className="text-[10px] font-medium text-[var(--hp-muted)]">You sell</p>
              <div className="mt-1 flex items-center justify-between">
                <p className="hp-num text-[22px] font-semibold text-[var(--hp-ink)]">{inr(EXAMPLE_USDT)}</p>
                <span className="flex items-center gap-1.5 rounded-full border border-[var(--hp-line)] px-2 py-1 text-[11px] font-semibold text-[var(--hp-ink)]">
                  <Image src="/chains/bnb.png" alt="" width={14} height={14} className="h-3.5 w-3.5" />
                  USDT
                </span>
              </div>
            </div>
            <div className="relative z-10 -my-2 flex justify-center">
              <span className="flex h-7 w-7 items-center justify-center rounded-full border border-[var(--hp-line)] bg-[var(--hp-paper)] text-[var(--hp-muted)]">
                <ArrowDown className="h-3.5 w-3.5" />
              </span>
            </div>
            <div className="rounded-2xl border border-[var(--hp-line)] bg-[var(--hp-surface)] p-3">
              <p className="text-[10px] font-medium text-[var(--hp-muted)]">You receive</p>
              <div className="mt-1 flex items-center justify-between">
                <p className="hp-num text-[22px] font-semibold text-[var(--hp-ink)]">
                  <AnimatedINR value={receive} loading={loading} />
                </p>
                <span className="rounded-full border border-[var(--hp-line)] px-2 py-1 text-[11px] font-semibold text-[var(--hp-ink)]">
                  INR
                </span>
              </div>
            </div>

            <div className="mt-2.5 flex items-center justify-between px-1 text-[11px]">
              <span className="text-[var(--hp-muted)]">Rate</span>
              <span className="hp-num font-semibold text-[var(--hp-ink)]">
                1 USDT = {loading ? "—" : `₹${rate.toFixed(2)}`}
              </span>
            </div>
            <div className="mt-1 flex items-center justify-between px-1 text-[11px]">
              <span className="text-[var(--hp-muted)]">Platform fee</span>
              <span className="hp-num font-semibold text-[var(--hp-ink)]">₹0</span>
            </div>

            {/* Payout destination */}
            <div className="mt-3 flex items-center gap-2.5 rounded-2xl border border-[var(--hp-line)] bg-[var(--hp-surface)] p-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--hp-brand-soft)] text-[var(--hp-brand)]">
                <Landmark className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-semibold text-[var(--hp-ink)]">HDFC Bank ••••4821</p>
                <p className="text-[10px] text-[var(--hp-muted)]">IMPS · usually minutes</p>
              </div>
              <ChevronRight className="h-4 w-4 text-[var(--hp-muted)]" />
            </div>

            {/* Status — refined step ticker */}
            <div className="mt-3 rounded-2xl bg-[var(--hp-sunken)] p-3">
              <div className="flex gap-1">
                {stages.map((item, index) => (
                  <span
                    key={item.label}
                    className="h-1 flex-1 rounded-full transition-all duration-700 ease-out"
                    style={{
                      background: index <= stage ? "var(--hp-brand)" : "var(--hp-line-strong)",
                      transform: index === stage ? "scaleY(1.4)" : "scaleY(1)",
                    }}
                  />
                ))}
              </div>
              <div key={stage} className="hp-ticker-in mt-2.5">
                <p className="text-[12px] font-semibold text-[var(--hp-ink)]">{stages[stage].label}</p>
                <p className="text-[10px] text-[var(--hp-muted)]">{stages[stage].detail}</p>
              </div>
            </div>

            <div className="mt-3 flex h-10 items-center justify-center rounded-xl bg-[var(--hp-brand)] text-[13px] font-semibold text-[var(--hp-on-brand)]">
              Confirm payout
            </div>
          </div>
        </div>
      </div>

    </div>
  );
}
