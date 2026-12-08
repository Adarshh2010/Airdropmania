"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { X } from "lucide-react";
import { WALLET_SCAN_EVENT, type RefreshResult } from "@/lib/db/wallet";

export const DEPOSIT_CREDITED_EVENT = "amotcx:deposit-credited";

export type DepositCreditedDetail = { amount: number; balance: number };

/** Let any page announce a credited deposit (wallet page realtime, direct watch, etc.). */
export function announceDepositCredited(detail: DepositCreditedDetail) {
  if (typeof window === "undefined" || detail.amount <= 0.0000001) return;
  window.dispatchEvent(new CustomEvent<DepositCreditedDetail>(DEPOSIT_CREDITED_EVENT, { detail }));
}

function useCountUp(target: number, active: boolean, duration = 900) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (!active) return;
    let raf = 0;
    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      setValue(target * (1 - Math.pow(1 - t, 3)));
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, active, duration]);
  return value;
}

/**
 * Site-wide "deposit received" moment. Listens to the shared deposit scan and
 * to explicit credit announcements, and plays once per balance increase.
 */
export function DepositCelebration() {
  const reduce = useReducedMotion();
  const [credit, setCredit] = useState<DepositCreditedDetail | null>(null);
  const lastBalance = useRef<number | null>(null);
  const lastShownBalance = useRef<number | null>(null);

  useEffect(() => {
    const show = (detail: DepositCreditedDetail) => {
      if (lastShownBalance.current !== null && Math.abs(lastShownBalance.current - detail.balance) < 0.0000001) return;
      lastShownBalance.current = detail.balance;
      lastBalance.current = detail.balance;
      setCredit(detail);
      try {
        navigator.vibrate?.(24);
      } catch {
        /* ignore */
      }
    };

    const onScan = (event: Event) => {
      const result = (event as CustomEvent<RefreshResult>).detail;
      if (!result) return;
      const previous = lastBalance.current;
      lastBalance.current = result.balance;
      if (previous === null || result.depositsFound <= 0) return;
      const delta = result.balance - previous;
      if (delta > 0.0000001) show({ amount: delta, balance: result.balance });
    };
    const onCredit = (event: Event) => {
      const detail = (event as CustomEvent<DepositCreditedDetail>).detail;
      if (detail) show(detail);
    };

    window.addEventListener(WALLET_SCAN_EVENT, onScan);
    window.addEventListener(DEPOSIT_CREDITED_EVENT, onCredit);
    return () => {
      window.removeEventListener(WALLET_SCAN_EVENT, onScan);
      window.removeEventListener(DEPOSIT_CREDITED_EVENT, onCredit);
    };
  }, []);

  useEffect(() => {
    if (!credit) return;
    const id = window.setTimeout(() => setCredit(null), 7000);
    return () => window.clearTimeout(id);
  }, [credit]);

  const shown = useCountUp(credit?.amount ?? 0, !!credit);

  return (
    <AnimatePresence>
      {credit && (
        <motion.div
          key={credit.balance}
          role="status"
          aria-live="polite"
          initial={reduce ? { opacity: 0 } : { opacity: 0, y: -24, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={reduce ? { opacity: 0 } : { opacity: 0, y: -16, scale: 0.98 }}
          transition={{ type: "spring", stiffness: 420, damping: 32 }}
          className="fixed inset-x-3 top-[calc(0.75rem+env(safe-area-inset-top))] z-[80] mx-auto max-w-sm lg:left-auto lg:right-6 lg:top-20 lg:mx-0"
        >
          <div className="relative flex items-center gap-4 overflow-hidden rounded-2xl border border-[var(--dashboard-panel-border)] bg-[var(--dashboard-panel-bg)] p-4 pr-11 shadow-[0_24px_60px_-28px_rgba(0,0,0,0.45)]">
            <svg viewBox="0 0 48 48" className="h-12 w-12 shrink-0" aria-hidden>
              <circle cx="24" cy="24" r="22" className="fill-sidebar-primary/10" />
              <motion.circle
                cx="24"
                cy="24"
                r="22"
                fill="none"
                strokeWidth="2.5"
                className="stroke-sidebar-primary"
                strokeLinecap="round"
                initial={{ pathLength: 0, rotate: -90 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: reduce ? 0 : 0.7, ease: [0.65, 0, 0.35, 1] }}
                style={{ transformOrigin: "50% 50%" }}
              />
              <motion.path
                d="M15 24.5l6 6 12-13"
                fill="none"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="stroke-sidebar-primary"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: reduce ? 0 : 0.35, delay: reduce ? 0 : 0.55, ease: "easeOut" }}
              />
            </svg>
            <div className="min-w-0">
              <p className="text-[13px] text-[var(--sidebar-foreground)]/60">Deposit received</p>
              <p className="financial-nums text-[22px] font-semibold leading-tight tracking-[-0.03em] text-[var(--sidebar-foreground)]">
                +{shown.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}{" "}
                <span className="text-[15px] font-medium text-[var(--sidebar-foreground)]/55">USDT</span>
              </p>
              <p className="financial-nums text-[12.5px] text-[var(--sidebar-foreground)]/55">
                Balance {credit.balance.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USDT
              </p>
            </div>
            <button
              type="button"
              onClick={() => setCredit(null)}
              aria-label="Dismiss"
              className="absolute right-2.5 top-2.5 flex h-7 w-7 items-center justify-center rounded-full text-[var(--sidebar-foreground)]/45 hover:bg-[var(--dashboard-navigating)]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
            <motion.span
              className="absolute bottom-0 left-0 h-[2px] bg-sidebar-primary/60"
              initial={{ width: "100%" }}
              animate={{ width: "0%" }}
              transition={{ duration: 7, ease: "linear" }}
            />
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
