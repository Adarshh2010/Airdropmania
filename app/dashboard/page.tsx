"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import {
  TrendingUp,
  Clock,
  CheckCircle,
  ArrowRight,
  PlusCircle,
  Gift,
  Wallet,
  CalendarClock,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useDashboardUser } from "@/lib/hooks/use-dashboard-user";
import { fetchUserOrders, computeDashboardStats } from "@/lib/db/orders";
import { fetchWalletOverview, formatWalletUsdt } from "@/lib/db/wallet";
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
import { LiquidityConfidence } from "@/components/liquidity-confidence";

const statusColors = {
  completed: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/80",
  processing: "bg-amber-50 text-amber-700 ring-1 ring-amber-200/80",
  awaiting:   "bg-blue-50 text-blue-700 ring-1 ring-blue-200/80",
  failed:     "bg-red-50 text-red-700 ring-1 ring-red-200/80",
};

const statusLabels = {
  completed: "Completed",
  processing: "Processing",
  awaiting:   "Awaiting Payment",
  failed:     "Failed",
};

/* Per-stat visual config */
const statConfig = [
  {
    key: "volume",
    iconBg:    "linear-gradient(135deg, oklch(0.52 0.15 145 / 0.14), oklch(0.52 0.15 145 / 0.06))",
    iconRing:  "oklch(0.52 0.15 145 / 0.18)",
    iconColor: "text-emerald-600",
    cardGlow:  "oklch(0.52 0.15 145 / 0.06)",
    cardBorder:"oklch(0.52 0.15 145 / 0.18)",
  },
  {
    key: "pending",
    iconBg:    "linear-gradient(135deg, oklch(0.75 0.14 80 / 0.16), oklch(0.75 0.14 80 / 0.07))",
    iconRing:  "oklch(0.75 0.14 80 / 0.22)",
    iconColor: "text-amber-600",
    cardGlow:  "oklch(0.75 0.14 80 / 0.06)",
    cardBorder:"oklch(0.75 0.14 80 / 0.22)",
  },
  {
    key: "completed",
    iconBg:    "linear-gradient(135deg, oklch(0.52 0.15 145 / 0.14), oklch(0.52 0.15 145 / 0.06))",
    iconRing:  "oklch(0.52 0.15 145 / 0.18)",
    iconColor: "text-emerald-600",
    cardGlow:  "oklch(0.52 0.15 145 / 0.05)",
    cardBorder:"oklch(0.52 0.15 145 / 0.16)",
  },
  {
    key: "rate",
    iconBg:    "linear-gradient(135deg, oklch(0.55 0.14 250 / 0.14), oklch(0.55 0.14 250 / 0.06))",
    iconRing:  "oklch(0.55 0.14 250 / 0.18)",
    iconColor: "text-blue-600",
    cardGlow:  "oklch(0.55 0.14 250 / 0.05)",
    cardBorder:"oklch(0.55 0.14 250 / 0.18)",
  },
];

/* Row-level status accent for transactions */
const txnRowAccent: Record<string, string> = {
  completed: "hover:bg-emerald-50/40",
  processing: "hover:bg-amber-50/40",
  awaiting:   "hover:bg-blue-50/30",
  failed:     "hover:bg-red-50/30",
};

export default function DashboardPage() {
  const user = useDashboardUser();
  const { rate, loading: rateLoading } = useRate();
  const prefersReducedMotion = useReducedMotion();
  const [orders, setOrders]     = useState<OrderRow[]>([]);
  const [loading, setLoading]   = useState(true);
  const [kycStatus, setKycStatus] = useState<KycStatus>("none");
  const [rewardsOpen, setRewardsOpen] = useState(false);
  const [walletOpen, setWalletOpen] = useState(false);
  const [walletBalance, setWalletBalance] = useState(0);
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
          setOrders(orderRows);
          setWalletBalance(wallet.balance);
          setSwpPlan(
            swpPlans.find((plan) => plan.status === "active") ??
              swpPlans.find((plan) => plan.status === "paused") ??
              null,
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => { cancelled = true; };
  }, [user.id]);

  useEffect(() => {
    if (user.profile?.kyc_status) setKycStatus(user.profile.kyc_status);
  }, [user.profile?.kyc_status]);

  const stats = useMemo(() => {
    const computed = computeDashboardStats(orders, rate);
    return [
      { name: "Total Volume",    value: formatInr(computed.totalVolume), icon: TrendingUp,  cfg: statConfig[0] },
      { name: "Pending Orders",  value: String(computed.pendingCount),   icon: Clock,        cfg: statConfig[1] },
      { name: "Completed",       value: String(computed.completedCount), icon: CheckCircle,  cfg: statConfig[2] },
      { name: "Current Rate",    value: `₹${rate.toFixed(2)}`,          icon: TrendingUp,   cfg: statConfig[3] },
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
      walletBalance,
      tier,
      tierSize,
      tierProgress,
      tierPercent: Math.min(100, (tierProgress / tierSize) * 100),
    };
  }, [orders, walletBalance]);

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
  const reveal = prefersReducedMotion ? false : { opacity: 0, y: 12 };
  const show = prefersReducedMotion ? undefined : { opacity: 1, y: 0 };

  return (
    <div className="w-full max-w-full overflow-x-hidden px-4 py-5 sm:px-6 lg:px-8 lg:py-8">

      {/* ── Header ─────────────────────────────────────────────────────── */}
      <div className="flex min-w-0 flex-wrap items-start justify-between gap-3 mb-6 lg:mb-8">
        <div className="min-w-0 flex-1">
          <h1
            className="text-[22px] lg:text-3xl font-semibold text-sidebar-foreground leading-tight tracking-[-0.025em]"
            style={{ fontFamily: "var(--font-semibold tracking-[-0.03em], 'Georgia', serif)" }}
          >
            {user.loading ? "..." : `Hi, ${firstName}`}
          </h1>
          <p className="text-[13px] lg:text-sm text-sidebar-foreground/50 mt-0.5 tracking-[-0.01em]">
            Account overview
          </p>
        </div>

        <div className="relative hidden min-w-0 flex-shrink items-center justify-end gap-2 sm:flex">
          <div className="flex min-w-0 items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setWalletOpen(false);
                setRewardsOpen((open) => !open);
              }}
              className="flex h-11 min-w-[118px] items-center justify-center gap-2 rounded-2xl border border-emerald-100 bg-white/90 px-4 text-sm font-bold tracking-[-0.01em] text-sidebar-foreground shadow-sm transition-all active:scale-[0.985] dark:border-emerald-400/20 dark:bg-white/[0.04]"
            >
              <Gift className="h-4 w-4 shrink-0 text-emerald-600" />
              <span className="min-w-0 truncate">
                {loading ? "..." : <AnimatedNumber value={rewards.totalPoints} />}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                setRewardsOpen(false);
                setWalletOpen((open) => !open);
              }}
              className="flex h-11 min-w-[128px] items-center justify-center gap-2 rounded-2xl border border-emerald-100 bg-white/90 px-4 text-sm font-bold tracking-[-0.01em] text-sidebar-foreground shadow-sm transition-all active:scale-[0.985] dark:border-emerald-400/20 dark:bg-white/[0.04]"
            >
              <Wallet className="h-4 w-4 shrink-0 text-emerald-600" />
              <span className="min-w-0 truncate">
                {loading ? "..." : formatWalletUsdt(rewards.walletBalance)}
              </span>
            </button>
            <Link href="/create-order" className="flex-shrink-0">
              <button
                className="flex h-11 items-center justify-center gap-2 rounded-2xl px-5 text-sm font-semibold tracking-[-0.01em] text-white transition-all duration-150 active:scale-[0.985]"
                style={{
                  background: "linear-gradient(135deg, oklch(0.52 0.15 145) 0%, oklch(0.44 0.13 155) 100%)",
                  boxShadow:  "0 2px 12px oklch(0.52 0.15 145 / 0.38), 0 1px 3px rgba(0,0,0,0.10), inset 0 1px 0 rgba(255,255,255,0.15)",
                }}
              >
                <PlusCircle className="h-4 w-4 shrink-0" />
                <span>New</span>
              </button>
            </Link>
          </div>
          {walletOpen && (
            <div className="absolute right-0 top-11 z-30 w-[min(19rem,calc(100vw-2rem))] rounded-2xl border border-emerald-100 bg-white/95 p-4 text-left shadow-[0_22px_70px_rgba(16,24,40,0.18)] backdrop-blur-xl dark:border-emerald-400/20 dark:bg-[#07120d]/95 dark:shadow-[0_24px_80px_rgba(0,0,0,0.55)]">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-emerald-700">
                USDT Wallet
              </p>
              <div className="mt-3 rounded-xl bg-[var(--dashboard-bg)] p-3 ring-1 ring-emerald-950/8">
                <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-sidebar-foreground/45">
                  Deposited USDT
                </p>
                <p className="mt-1 text-xl font-bold tracking-[-0.02em] text-sidebar-foreground">
                  {loading ? "..." : `${formatWalletUsdt(rewards.walletBalance)} USDT`}
                </p>
                <p className="mt-1.5 text-xs leading-5 text-sidebar-foreground/60">
                  Available wallet balance ready for OTC settlement.
                </p>
              </div>
              <Link
                href="/wallet"
                onClick={() => setWalletOpen(false)}
                className="mt-3 flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-sidebar-primary px-4 text-sm font-semibold text-white shadow-[0_12px_30px_rgba(12,94,55,0.18)] transition-all active:scale-[0.985]"
              >
                <PlusCircle className="h-4 w-4" />
                Add Funds
              </Link>
            </div>
          )}
          {rewardsOpen && (
            <div className="absolute right-0 top-11 z-30 w-[min(19rem,calc(100vw-2rem))] rounded-2xl border border-emerald-100 bg-white/95 p-4 text-left shadow-[0_22px_70px_rgba(16,24,40,0.18)] backdrop-blur-xl dark:border-emerald-400/20 dark:bg-[#07120d]/95 dark:shadow-[0_24px_80px_rgba(0,0,0,0.55)]">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-emerald-700">
                USDT Rewards
              </p>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <RewardMetric label="Total USDT Points" value={rewards.totalPoints.toLocaleString("en-IN")} />
                <RewardMetric label="Referral Points" value="0" />
              </div>
              <div className="mt-4 rounded-xl bg-emerald-50/80 p-3 ring-1 ring-emerald-100 dark:bg-[linear-gradient(135deg,rgba(14,38,28,0.96),rgba(6,16,11,0.98))] dark:ring-emerald-400/20">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-sidebar-foreground">
                    Tier {rewards.tier}
                  </span>
                  <span className="text-sidebar-foreground/55">
                    {rewards.tierProgress.toLocaleString("en-IN")} / {rewards.tierSize.toLocaleString("en-IN")}
                  </span>
                </div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-white dark:bg-black/45 dark:ring-1 dark:ring-emerald-400/10">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-amber-400 transition-all duration-500"
                    style={{ width: `${rewards.tierPercent}%` }}
                  />
                </div>
                <p className="mt-2 text-xs text-sidebar-foreground/60">
                  1 completed USDT = 1 point. Higher checkout amounts unlock bonus multipliers.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      <motion.div
        initial={reveal}
        animate={show}
        transition={{ duration: 0.24, ease: "easeOut" }}
        className="mb-5 grid gap-3 sm:grid-cols-3 lg:mb-8"
      >
        <Link href="/wallet" className="dashboard-card premium-tap rounded-[1.4rem] p-4">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-sidebar-foreground/45">Wallet</p>
          <p className="mt-2 text-2xl font-bold tracking-[-0.03em] text-sidebar-foreground">
            {loading ? "..." : `${formatWalletUsdt(walletBalance)} USDT`}
          </p>
          <p className="mt-1 text-sm text-sidebar-foreground/55">Add funds</p>
        </Link>
        <Link href="/swp" className="dashboard-card premium-tap rounded-[1.4rem] p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-sidebar-foreground/45">
                Upcoming Withdrawal
              </p>
              <p className="mt-2 truncate text-2xl font-bold tracking-[-0.03em] text-sidebar-foreground">
                {loading
                  ? "..."
                  : swpPlan
                    ? formatInr(swpPlan.amount)
                    : "Set SWP"}
              </p>
              <p className="mt-1 truncate text-sm text-sidebar-foreground/55">
                {swpPlan
                  ? `${formatSwpShortDate(swpPlan.next_execution_date)} · In ${daysUntilSwp(swpPlan.next_execution_date) ?? 0} days`
                  : "Monthly payout"}
              </p>
            </div>
            <CalendarClock className="h-5 w-5 shrink-0 text-sidebar-primary" />
          </div>
        </Link>
        <Link href="/create-order" className="dashboard-card premium-tap rounded-[1.4rem] p-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-sidebar-foreground/45">Next action</p>
              <p className="mt-2 text-2xl font-bold tracking-[-0.03em] text-sidebar-foreground">Withdraw to INR</p>
              <p className="mt-1 text-sm text-sidebar-foreground/55">Guided payout from your wallet.</p>
            </div>
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-sidebar-primary text-white shadow-[0_18px_34px_-24px_rgba(12,94,55,0.9)]">
              <ArrowRight className="h-5 w-5" />
            </span>
          </div>
        </Link>
      </motion.div>

      <div className="mb-5 hidden sm:block lg:mb-8">
        <LiquidityConfidence />
      </div>

      {/* ── Stats Grid ─────────────────────────────────────────────────── */}
      <div className="grid min-w-0 grid-cols-2 lg:grid-cols-4 gap-3 mb-5 lg:gap-4 lg:mb-8">
        {stats.map((stat) => (
          <motion.div
            key={stat.name}
            initial={reveal}
            animate={show}
            transition={{ duration: 0.22, ease: "easeOut" }}
            className="min-w-0 overflow-hidden rounded-2xl p-4 lg:p-5 transition-all duration-150 hover:-translate-y-[1px] active:scale-[0.99]"
            style={{
              background: "var(--dashboard-card-surface)",
              border:     "1px solid var(--dashboard-panel-border)",
              boxShadow:  "var(--dashboard-panel-shadow)",
            }}
          >
            {/* Icon */}
            <div
              className="w-8 h-8 lg:w-9 lg:h-9 rounded-xl flex items-center justify-center mb-3"
              style={{
                background: stat.cfg.iconBg,
                boxShadow:  `inset 0 0 0 1px ${stat.cfg.iconRing}`,
              }}
            >
              <stat.icon className={`w-[15px] h-[15px] lg:w-4 lg:h-4 flex-shrink-0 ${stat.cfg.iconColor}`} />
            </div>

            {/* Value */}
            {loading || (stat.name === "Current Rate" && rateLoading) ? (
              <Skeleton className="h-6 w-16 mb-1 rounded-lg" />
            ) : (
              <p className="truncate text-[clamp(0.92rem,4vw,1.0625rem)] font-bold leading-tight tracking-[-0.025em] text-sidebar-foreground lg:text-2xl">
                {stat.value}
              </p>
            )}

            {/* Label */}
            <p className="text-[11px] lg:text-sm text-sidebar-foreground/50 mt-0.5 tracking-[-0.005em] leading-tight">
              {stat.name}
            </p>
          </motion.div>
        ))}
      </div>

      {/* ── KYC Banner ─────────────────────────────────────────────────── */}
      {user.id && kycStatus !== "approved" && (
        <div className="mb-5 lg:mb-8">
          <KycVerificationSection
            userId={user.id}
            compact
            onStatusChange={setKycStatus}
          />
        </div>
      )}

      {/* ── Recent Transactions ────────────────────────────────────────── */}
      <div
        className="rounded-2xl overflow-hidden"
        style={{
          background: "var(--dashboard-panel-bg)",
          border:     "1px solid var(--dashboard-panel-border)",
          boxShadow:  "var(--dashboard-panel-shadow)",
        }}
      >
        {/* Header row */}
        <div className="flex min-w-0 items-center justify-between gap-3 px-4 py-3.5 lg:px-6 lg:py-4 border-b border-sidebar-border/70">
          <h2 className="min-w-0 truncate text-[14px] lg:text-base font-semibold text-sidebar-foreground tracking-[-0.015em]">
            Recent Transactions
          </h2>
          <Link href="/transactions">
            <button className="flex shrink-0 items-center gap-1 text-[12px] lg:text-sm font-medium text-sidebar-foreground/55 hover:text-sidebar-foreground transition-colors">
              View all
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </Link>
        </div>

        <div className="divide-y divide-sidebar-border/50">

          {/* Empty state */}
          {!loading && recentTransactions.length === 0 && (
            <div className="px-4 py-10 text-center text-[13px] text-sidebar-foreground/45">
              No transactions yet.{" "}
              <Link href="/create-order" className="text-emerald-600 font-medium underline underline-offset-2">
                Create your first order
              </Link>
            </div>
          )}

          {/* Loading skeletons */}
          {loading && Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="px-4 py-3.5 lg:px-6 lg:py-4 flex min-w-0 items-center gap-3">
              <Skeleton className="w-8 h-8 rounded-xl flex-shrink-0" />
              <div className="min-w-0 flex-1 space-y-1.5">
                <Skeleton className="h-4 w-28 rounded" />
                <Skeleton className="h-3 w-40 rounded" />
              </div>
              <div className="flex flex-col items-end gap-1.5">
                <Skeleton className="h-4 w-16 rounded" />
                <Skeleton className="h-5 w-20 rounded-full" />
              </div>
            </div>
          ))}

          {/* Transaction rows */}
          {recentTransactions.map((txn) => {
            const rowHover = txnRowAccent[txn.status] ?? "hover:bg-white/50";
            return (
              <div
                key={txn.id}
                className={`px-4 py-3 lg:px-6 lg:py-4 flex min-w-0 items-start gap-3 transition-colors duration-100 ${rowHover}`}
              >
                {/* Status dot */}
                <div
                  className="w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0"
                  style={
                    txn.status === "completed"
                      ? { background: "oklch(0.96 0.04 145 / 0.6)", border: "1px solid oklch(0.52 0.15 145 / 0.18)" }
                      : txn.status === "processing"
                      ? { background: "oklch(0.97 0.07 80 / 0.55)",  border: "1px solid oklch(0.75 0.14 80 / 0.22)" }
                      : txn.status === "awaiting"
                      ? { background: "oklch(0.97 0.04 250 / 0.5)",  border: "1px solid oklch(0.55 0.14 250 / 0.20)" }
                      : { background: "oklch(0.97 0.04 25 / 0.5)",   border: "1px solid oklch(0.55 0.18 25 / 0.20)" }
                  }
                >
                  {txn.status === "completed" && <CheckCircle className="w-[14px] h-[14px] text-emerald-600" />}
                  {txn.status === "processing" && <Clock className="w-[14px] h-[14px] text-amber-600" />}
                  {txn.status === "awaiting"   && <Clock className="w-[14px] h-[14px] text-blue-500" />}
                  {txn.status === "failed"     && <Clock className="w-[14px] h-[14px] text-red-500" />}
                </div>

                {/* Info */}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <p className="text-[13.5px] font-semibold text-sidebar-foreground tracking-[-0.015em] leading-tight">
                      {txn.amount}
                    </p>
                      <span
                        className="text-[10px] px-1.5 py-[2px] rounded-md font-medium text-sidebar-foreground/55 leading-none"
                        style={{
                        background: "var(--dashboard-chip-bg)",
                        border: "1px solid var(--dashboard-chip-border)",
                      }}
                    >
                      {txn.chain}
                    </span>
                  </div>
                  <p className="text-[11px] text-sidebar-foreground/40 mt-0.5 truncate tracking-[-0.005em]">
                    {txn.id} · {txn.date}
                  </p>
                </div>

                {/* Right: INR + badge */}
                <div className="flex max-w-[42%] flex-shrink-0 flex-col items-end gap-1">
                  <p className="max-w-full truncate text-[13.5px] font-semibold text-sidebar-foreground tracking-[-0.015em] leading-tight">
                    {txn.inr}
                  </p>
                  <span
                    className={`text-[10.5px] px-2 py-[3px] rounded-full font-medium leading-none ${
                      statusColors[txn.status as keyof typeof statusColors]
                    }`}
                  >
                    {statusLabels[txn.status as keyof typeof statusLabels]}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Bottom breathing room for mobile nav */}
      <div className="h-6 lg:h-0" />
    </div>
  );
}

function RewardMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-[var(--dashboard-bg)] p-3 ring-1 ring-emerald-950/8">
      <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-sidebar-foreground/45">
        {label}
      </p>
      <p className="mt-1 text-base font-bold text-sidebar-foreground">
        {value}
      </p>
    </div>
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

  useEffect(() => {
    const start = display;
    const delta = value - start;
    if (Math.abs(delta) < 0.01) return;

    let frame = 0;
    let raf = 0;
    const totalFrames = 18;
    const tick = () => {
      frame += 1;
      const progress = 1 - Math.pow(1 - frame / totalFrames, 3);
      setDisplay(start + delta * progress);
      if (frame < totalFrames) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);

  return (
    <span className="tabular-nums">
      {display.toLocaleString("en-IN", {
        maximumFractionDigits: decimals,
        minimumFractionDigits: decimals,
      })}
    </span>
  );
}
