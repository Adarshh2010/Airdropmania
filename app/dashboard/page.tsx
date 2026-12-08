"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { readPanelCache, writePanelCache } from "@/lib/panel-cache";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight,
  ArrowUpRight,
  ArrowDownLeft,
  CalendarClock,
  Wallet,
} from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { useDashboardUser } from "@/lib/hooks/use-dashboard-user";
import { fetchUserOrders, computeDashboardStats } from "@/lib/db/order-queries";
import { fetchWalletOverview, peekWalletOverview, WALLET_SCAN_EVENT } from "@/lib/db/wallet";
import { DEPOSIT_CREDITED_EVENT } from "@/components/dashboard/deposit-celebration";
import { WALLET_BALANCE_EVENT } from "@/components/dashboard/wallet-realtime";
import {
  daysUntilSwp,
  fetchSwpPlans,
  formatSwpShortDate,
  type SwpPlan,
} from "@/lib/db/swp";
import {
  formatInr,
  formatDate,
  getFirstName,
  orderToUiTransaction,
  toDashboardStatus,
} from "@/lib/db/format";
import type { KycStatus, OrderRow } from "@/lib/db/types";
import { KycVerificationSection } from "@/components/kyc/kyc-verification-section";
import { useRate } from "@/components/rate-provider";
import { DashboardEmptyState } from "@/components/dashboard/premium-states";
import { WalletAddressWidget } from "@/components/dashboard/wallet-address-widget";

const statusTone: Record<string, string> = {
  completed: "text-emerald-600 dark:text-emerald-400",
  processing: "text-amber-600 dark:text-amber-400",
  awaiting: "text-sky-600 dark:text-sky-400",
  failed: "text-rose-600 dark:text-rose-400",
};

const statusLabels = {
  completed: "Completed",
  processing: "Processing",
  awaiting:   "Awaiting payment",
  failed:     "Failed",
};

export default function DashboardPage() {
  const user = useDashboardUser();
  const { rate, loading: rateLoading } = useRate();
  const prefersReducedMotion = useReducedMotion();
  const [orders, setOrders]     = useState<OrderRow[]>([]);
  const [loading, setLoading]   = useState(true);
  const [kycStatus, setKycStatus] = useState<KycStatus>("none");
  const [walletBalance, setWalletBalance] = useState(() => peekWalletOverview()?.balance ?? 0);
  const [hasSnapshot, setHasSnapshot] = useState(() => Boolean(peekWalletOverview()));
  const [swpPlan, setSwpPlan] = useState<SwpPlan | null>(null);

  useEffect(() => {
    if (!user.id) return;
    let cancelled = false;
    async function load() {
      try {
        const [orderRows, wallet, swpPlans] = await Promise.all([
          fetchUserOrders(user.id),
          fetchWalletOverview().catch(() => ({ balance: 0, transactions: [], deposits: [] })),
          fetchSwpPlans(user.id).catch(() => []),
        ]);
        if (!cancelled) {
          const plan =
            swpPlans.find((p) => p.status === "active") ??
            swpPlans.find((p) => p.status === "paused") ??
            null;
          setOrders(orderRows);
          setWalletBalance(wallet.balance);
          setSwpPlan(plan);
          writePanelCache(user.id, {
            balance: wallet.balance,
            orders: orderRows.slice(0, 100),
            swpPlan: plan,
          });
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => { cancelled = true; };
  }, [user.id]);

  // Returning user: paint last known numbers immediately, refresh behind.
  useLayoutEffect(() => {
    const cached = readPanelCache();
    if (!cached) return;
    if (Array.isArray(cached.orders)) {
      setOrders(cached.orders as OrderRow[]);
      setLoading(false);
    }
    if (typeof cached.balance === "number" && !peekWalletOverview()) {
      setWalletBalance(cached.balance);
      setHasSnapshot(true);
    }
    if (cached.swpPlan !== undefined) setSwpPlan((cached.swpPlan as SwpPlan | null) ?? null);
  }, []);

  // Keep the balance alive: deposits found by the background scan or
  // announced by the wallet page update this screen without a reload.
  useEffect(() => {
    const onScan = (event: Event) => {
      const detail = (event as CustomEvent<{ balance?: number }>).detail;
      if (detail && Number.isFinite(detail.balance)) setWalletBalance(Number(detail.balance));
    };
    window.addEventListener(WALLET_SCAN_EVENT, onScan);
    window.addEventListener(DEPOSIT_CREDITED_EVENT, onScan);
    window.addEventListener(WALLET_BALANCE_EVENT, onScan);
    return () => {
      window.removeEventListener(WALLET_BALANCE_EVENT, onScan);
      window.removeEventListener(WALLET_SCAN_EVENT, onScan);
      window.removeEventListener(DEPOSIT_CREDITED_EVENT, onScan);
    };
  }, []);

  useEffect(() => {
    if (user.profile?.kyc_status) setKycStatus(user.profile.kyc_status);
  }, [user.profile?.kyc_status]);

  const stats = useMemo(() => {
    const computed = computeDashboardStats(orders, rate);
    return [
      { name: "INR settled", value: computed.totalVolume, prefix: "₹", decimals: 0 },
      { name: "Pending", value: computed.pendingCount, prefix: "", decimals: 0 },
      { name: "Completed", value: computed.completedCount, prefix: "", decimals: 0 },
    ];
  }, [orders, rate]);

  const rewards = useMemo(() => {
    const totalPoints = orders
      .filter((order) => order.status === "completed")
      .reduce((sum, order) => sum + Math.floor(Number(order.usdt_amount)), 0);
    const tierSize = 5000;
    const tierProgress = totalPoints % tierSize;
    const tier = Math.floor(totalPoints / tierSize) + 1;

    return {
      totalPoints,
      tier,
      tierSize,
      tierProgress,
      tierPercent: Math.min(100, (tierProgress / tierSize) * 100),
    };
  }, [orders]);

  const recentTransactions = useMemo(() =>
    orders.slice(0, 5).map((order) => {
      const ui = orderToUiTransaction(order);
      return {
        id:     ui.id,
        amount: ui.amount,
        inr:    ui.inr,
        status: toDashboardStatus(order.status),
        date:   formatDate(order.created_at),
        chain:  ui.chain,
      };
    }),
  [orders]);

  const firstName = getFirstName(user.name, user.email);
  const inrValue = walletBalance * (rate || 0);
  const rise = (i: number) =>
    prefersReducedMotion
      ? {}
      : {
          initial: { opacity: 0, y: 10 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.32, delay: i * 0.05, ease: [0.22, 1, 0.36, 1] as const },
        };

  return (
    <div className="dashboard-page">
      <div className="dashboard-page-inner">
        <div className="mb-5 flex items-center justify-between gap-3 lg:mb-7">
          <h1 className="text-[22px] font-semibold tracking-[-0.03em] text-sidebar-foreground lg:text-[28px]">
            {user.loading ? " " : `Hi, ${firstName}`}
          </h1>
          <WalletAddressWidget />
        </div>

        {user.id && kycStatus !== "approved" && (
          <div className="mb-5 lg:mb-6">
            <KycVerificationSection userId={user.id} compact onStatusChange={setKycStatus} />
          </div>
        )}

        {/* ── Balance ─────────────────────────────────────────────── */}
        <motion.section
          {...rise(0)}
          className="dashboard-card mb-4 grid gap-6 rounded-2xl p-5 sm:p-6 lg:mb-6 lg:grid-cols-[1fr_auto] lg:items-end lg:p-8"
        >
          <div className="min-w-0">
            <p className="text-[13px] text-sidebar-foreground/55">Wallet balance</p>
            <div className="mt-2 flex items-baseline gap-2">
              {loading && !hasSnapshot ? (
                <Skeleton className="premium-shimmer h-11 w-48 rounded-lg" />
              ) : (
                <p className="financial-nums truncate text-[40px] font-semibold leading-none tracking-[-0.045em] text-sidebar-foreground lg:text-[52px]">
                  <AnimatedNumber value={walletBalance} decimals={2} />
                </p>
              )}
              <span className="text-[15px] font-medium text-sidebar-foreground/45">USDT</span>
            </div>
            <p className="financial-nums mt-2.5 text-[14px] text-sidebar-foreground/55">
              {(loading && !hasSnapshot) || rateLoading ? " " : <>≈ {formatInr(inrValue)} at ₹{rate.toFixed(2)}</>}
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2 sm:flex sm:gap-2.5">
            <QuickAction href="/wallet" icon={ArrowDownLeft} label="Deposit" />
            <QuickAction href="/create-order" icon={ArrowUpRight} label="Sell" primary />
            <QuickAction href="/swp" icon={CalendarClock} label="Auto" />
          </div>
        </motion.section>

        {/* ── Stats ───────────────────────────────────────────────── */}
        <motion.section
          {...rise(1)}
          className="dashboard-card mb-4 grid grid-cols-3 divide-x divide-[var(--dashboard-border-soft)] rounded-2xl lg:mb-6"
        >
          {stats.map((stat) => (
            <div key={stat.name} className="min-w-0 px-4 py-4 lg:px-6 lg:py-5">
              <p className="truncate text-[12px] text-sidebar-foreground/50 lg:text-[13px]">{stat.name}</p>
              {loading ? (
                <Skeleton className="premium-shimmer mt-2 h-6 w-14 rounded" />
              ) : (
                <p className="financial-nums mt-1 truncate text-[17px] font-semibold tracking-[-0.02em] text-sidebar-foreground lg:text-[22px]">
                  {stat.prefix}
                  <AnimatedNumber value={stat.value} decimals={stat.decimals} />
                </p>
              )}
            </div>
          ))}
        </motion.section>

        <div className="grid gap-4 lg:grid-cols-[1fr_320px] lg:gap-6">
          {/* ── Recent activity ───────────────────────────────────── */}
          <motion.section {...rise(2)} className="dashboard-card min-w-0 overflow-hidden rounded-2xl">
            <div className="flex items-center justify-between px-5 pb-2 pt-4 lg:px-6 lg:pt-5">
              <h2 className="text-[15px] font-semibold tracking-[-0.02em] text-sidebar-foreground">Recent activity</h2>
              <Link
                href="/transactions"
                className="inline-flex items-center gap-1 text-[13px] font-medium text-sidebar-foreground/55 transition-colors hover:text-sidebar-foreground"
              >
                View all
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {!loading && recentTransactions.length === 0 && (
              <div className="p-4 sm:p-6">
                <DashboardEmptyState
                  icon={Wallet}
                  title="No activity yet"
                  description="Deposits and INR withdrawals will appear here."
                  action={
                    <Link href="/wallet" className="inline-flex h-10 items-center justify-center rounded-xl bg-sidebar-primary px-4 text-sm font-semibold text-white">
                      Add funds
                    </Link>
                  }
                />
              </div>
            )}

            <ul className="px-2 pb-2 lg:px-3 lg:pb-3">
              {loading &&
                Array.from({ length: 4 }).map((_, i) => (
                  <li key={i} className="flex items-center gap-3 px-3 py-3">
                    <Skeleton className="premium-shimmer h-10 w-10 rounded-full" />
                    <div className="flex-1 space-y-1.5">
                      <Skeleton className="premium-shimmer h-4 w-28 rounded" />
                      <Skeleton className="premium-shimmer h-3 w-20 rounded" />
                    </div>
                    <Skeleton className="premium-shimmer h-4 w-16 rounded" />
                  </li>
                ))}

              {recentTransactions.map((txn, i) => (
                <motion.li
                  key={txn.id}
                  initial={prefersReducedMotion ? false : { opacity: 0, x: -6 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.25, delay: 0.12 + i * 0.04 }}
                >
                  <Link
                    href="/transactions"
                    className="premium-tap flex min-w-0 items-center gap-3 rounded-xl px-3 py-3 transition-colors hover:bg-[var(--dashboard-navigating)]/70"
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--dashboard-chip-bg)] text-sidebar-foreground/70">
                      <ArrowUpRight className="h-[18px] w-[18px]" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[14px] font-medium text-sidebar-foreground">Sold {txn.amount}</p>
                      <p className="truncate text-[12.5px] text-sidebar-foreground/50">
                        {txn.chain} · {txn.date}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="financial-nums text-[14px] font-semibold text-sidebar-foreground">{txn.inr}</p>
                      <p className={`text-[12px] font-medium ${statusTone[txn.status] ?? ""}`}>
                        {statusLabels[txn.status as keyof typeof statusLabels]}
                      </p>
                    </div>
                  </Link>
                </motion.li>
              ))}
            </ul>
          </motion.section>

          <div className="grid gap-4 lg:content-start lg:gap-6">
            {/* ── Auto-withdraw ───────────────────────────────────── */}
            <motion.div {...rise(3)}>
              <Link href="/swp" className="dashboard-card premium-tap block rounded-2xl p-5 transition-colors">
                <div className="flex items-center justify-between">
                  <p className="text-[13px] text-sidebar-foreground/55">Auto-withdraw</p>
                  <ArrowRight className="h-4 w-4 text-sidebar-foreground/35" />
                </div>
                {loading ? (
                  <Skeleton className="premium-shimmer mt-3 h-6 w-32 rounded" />
                ) : swpPlan ? (
                  <>
                    <p className="financial-nums mt-2 text-[22px] font-semibold tracking-[-0.03em] text-sidebar-foreground">
                      {formatInr(swpPlan.amount)}
                      <span className="text-[13px] font-medium text-sidebar-foreground/45"> / month</span>
                    </p>
                    <p className="mt-1 text-[13px] text-sidebar-foreground/55">
                      Next on {formatSwpShortDate(swpPlan.next_execution_date)} · in {daysUntilSwp(swpPlan.next_execution_date) ?? 0} days
                    </p>
                  </>
                ) : (
                  <>
                    <p className="mt-2 text-[17px] font-semibold tracking-[-0.02em] text-sidebar-foreground">Not set up</p>
                    <p className="mt-1 text-[13px] text-sidebar-foreground/55">Get INR to your bank every month.</p>
                  </>
                )}
              </Link>
            </motion.div>

            {/* ── Rewards ─────────────────────────────────────────── */}
            <motion.div {...rise(4)} className="dashboard-card rounded-2xl p-5">
              <div className="flex items-center justify-between">
                <p className="text-[13px] text-sidebar-foreground/55">Reward points</p>
                <span className="text-[12px] font-medium text-sidebar-foreground/55">Tier {rewards.tier}</span>
              </div>
              <p className="financial-nums mt-2 text-[22px] font-semibold tracking-[-0.03em] text-sidebar-foreground">
                {loading ? " " : <AnimatedNumber value={rewards.totalPoints} />}
              </p>
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[var(--dashboard-chip-bg)]">
                <motion.div
                  className="h-full rounded-full bg-sidebar-primary"
                  initial={{ width: 0 }}
                  animate={{ width: `${rewards.tierPercent}%` }}
                  transition={{ duration: 0.8, delay: 0.3, ease: [0.22, 1, 0.36, 1] }}
                />
              </div>
              <p className="financial-nums mt-2 text-[12.5px] text-sidebar-foreground/50">
                {rewards.tierProgress.toLocaleString("en-IN")} / {rewards.tierSize.toLocaleString("en-IN")} to next tier
              </p>
            </motion.div>
          </div>
        </div>
      </div>
    </div>
  );
}

function QuickAction({
  href,
  icon: Icon,
  label,
  primary,
}: {
  href: string;
  icon: typeof Wallet;
  label: string;
  primary?: boolean;
}) {
  return (
    <Link
      href={href}
      className={[
        "premium-tap flex h-[68px] flex-col items-center justify-center gap-1 rounded-xl px-5 text-[13px] font-semibold transition-all duration-150 active:scale-[0.97] sm:h-12 sm:flex-row sm:gap-2 sm:text-[14px]",
        primary
          ? "bg-sidebar-primary text-white hover:brightness-110"
          : "border border-[var(--dashboard-panel-border)] bg-[var(--dashboard-chip-bg)] text-sidebar-foreground hover:bg-[var(--dashboard-navigating)]",
      ].join(" ")}
    >
      <Icon className="h-[18px] w-[18px]" strokeWidth={2.1} />
      {label}
    </Link>
  );
}

function AnimatedNumber({
  value,
  decimals = 0,
}: {
  value: number;
  decimals?: number;
}) {
  const [display, setDisplay] = useState(value);
  const displayRef = useRef(value);

  useEffect(() => {
    const start = displayRef.current;
    const delta = value - start;
    if (Math.abs(delta) < 0.01) {
      displayRef.current = value;
      setDisplay(value);
      return;
    }

    let frame = 0;
    let raf = 0;
    const totalFrames = 18;
    const tick = () => {
      frame += 1;
      const progress = 1 - Math.pow(1 - frame / totalFrames, 3);
      const nextValue = start + delta * progress;
      displayRef.current = nextValue;
      setDisplay(nextValue);
      if (frame < totalFrames) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);

  return (
    <span className="financial-nums tabular-nums">
      {display.toLocaleString("en-IN", {
        maximumFractionDigits: decimals,
        minimumFractionDigits: decimals,
      })}
    </span>
  );
}
