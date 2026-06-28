"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import {
  TrendingUp,
  Clock,
  CheckCircle,
  ArrowRight,
  PlusCircle,
  Gift,
  CalendarClock,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useDashboardUser } from "@/lib/hooks/use-dashboard-user";
import { fetchUserOrders, computeDashboardStats } from "@/lib/db/order-queries";
import { fetchWalletOverview, formatWalletDollarBalance } from "@/lib/db/wallet";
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
import { DashboardEmptyState } from "@/components/dashboard/premium-states";
import { WalletAddressWidget } from "@/components/dashboard/wallet-address-widget";

const statusColors = {
  completed: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100",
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
    iconBg:    "linear-gradient(135deg, oklch(0.47 0.08 160 / 0.14), oklch(0.47 0.08 160 / 0.06))",
    iconRing:  "oklch(0.47 0.08 160 / 0.18)",
    iconColor: "text-emerald-600",
    cardGlow:  "oklch(0.47 0.08 160 / 0.06)",
    cardBorder:"oklch(0.47 0.08 160 / 0.18)",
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
    iconBg:    "linear-gradient(135deg, oklch(0.47 0.08 160 / 0.14), oklch(0.47 0.08 160 / 0.06))",
    iconRing:  "oklch(0.47 0.08 160 / 0.18)",
    iconColor: "text-emerald-600",
    cardGlow:  "oklch(0.47 0.08 160 / 0.05)",
    cardBorder:"oklch(0.47 0.08 160 / 0.16)",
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
  completed: "hover:bg-sidebar-accent/55",
  processing: "hover:bg-amber-50/35",
  awaiting:   "hover:bg-blue-50/30",
  failed:     "hover:bg-rose-50/30",
};

export default function DashboardPage() {
  const user = useDashboardUser();
  const { rate, loading: rateLoading } = useRate();
  const prefersReducedMotion = useReducedMotion();
  const [orders, setOrders]     = useState<OrderRow[]>([]);
  const [loading, setLoading]   = useState(true);
  const [kycStatus, setKycStatus] = useState<KycStatus>("none");
  const [rewardsOpen, setRewardsOpen] = useState(false);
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
      { name: "Total INR Settled", value: computed.totalVolume, isCurrency: true, currencySymbol: "₹", decimals: 2, icon: TrendingUp, cfg: statConfig[0] },
      { name: "Pending Payouts",   value: computed.pendingCount, isCurrency: false, decimals: 0, icon: Clock,      cfg: statConfig[1] },
      { name: "Completed",       value: computed.completedCount, isCurrency: false, decimals: 0, icon: CheckCircle,  cfg: statConfig[2] },
      { name: "Live Rate",       value: rate, isCurrency: true, currencySymbol: "₹", decimals: 2, icon: TrendingUp,   cfg: statConfig[3] },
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
  const reveal = prefersReducedMotion ? false : { opacity: 0, y: 12 };
  const show = prefersReducedMotion ? undefined : { opacity: 1, y: 0 };

  const containerVariants = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: {
        staggerChildren: 0.05,
      },
    },
  };

  const cardVariants = {
    hidden: { opacity: 0, y: 12, scale: 0.985 },
    show: {
      opacity: 1,
      y: 0,
      scale: 1,
      transition: {
        type: "spring" as const,
        stiffness: 280,
        damping: 24,
      },
    },
  };

  return (
    <div className="dashboard-page">
      <div className="dashboard-page-inner">

      {/* ── Header ─────────────────────────────────────────────────────── */}
      <div className="dashboard-page-header flex items-center justify-between gap-4">
        <div className="min-w-0 flex-1">
          <h1 className="dashboard-page-title">
            {user.loading ? "..." : `Hi, ${firstName}`}
          </h1>
          <p className="dashboard-page-subtitle mt-1 hidden sm:block">
            Wallet, payouts, and settlement status.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <WalletAddressWidget />
          <div className="relative hidden sm:flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setRewardsOpen((open) => !open);
              }}
              className="premium-tap flex h-11 min-w-[118px] items-center justify-center gap-2 rounded-2xl border border-[var(--dashboard-panel-border)] bg-[var(--dashboard-panel-bg)] px-4 text-sm font-bold tracking-[-0.01em] text-sidebar-foreground shadow-sm transition-all active:scale-[0.985]"
            >
              <Gift className="h-4 w-4 shrink-0 text-sidebar-primary" />
              <span className="min-w-0 truncate">
                {loading ? "..." : <AnimatedNumber value={rewards.totalPoints} />}
              </span>
            </button>
            <Link href="/create-order" className="flex-shrink-0">
              <button
                className="flex h-11 items-center justify-center gap-2 rounded-2xl px-5 text-sm font-semibold tracking-[-0.01em] text-white transition-all duration-150 active:scale-[0.985]"
                style={{
                  background: "var(--sidebar-primary)",
                  boxShadow:  "0 18px 34px -28px rgba(12,94,55,0.64), inset 0 1px 0 rgba(255,255,255,0.14)",
                }}
              >
                <PlusCircle className="h-4 w-4 shrink-0" />
                <span>Withdraw</span>
              </button>
            </Link>
          </div>
          {rewardsOpen && (
            <>
              {/* Mobile overlay backdrop */}
              <div
                onClick={() => setRewardsOpen(false)}
                className="fixed inset-0 z-40 bg-black/30 backdrop-blur-[2px] sm:hidden"
              />
              <div className="fixed bottom-0 left-0 right-0 z-50 sm:absolute sm:bottom-auto sm:left-auto sm:right-0 sm:top-12 w-full sm:w-[min(19rem,calc(100vw-2rem))] rounded-t-[24px] sm:rounded-2xl border-t sm:border border-[var(--dashboard-panel-border)] bg-[var(--dashboard-panel-bg-strong)] p-5 sm:p-4 text-left shadow-[0_22px_70px_rgba(16,24,40,0.16)] backdrop-blur-xl dark:shadow-[0_24px_80px_rgba(0,0,0,0.55)]">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-sidebar-foreground/48">
                Rewards
              </p>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <RewardMetric label="Total USDT Points" value={rewards.totalPoints.toLocaleString("en-IN")} />
                <RewardMetric label="Referral Points" value="0" />
              </div>
              <div className="mt-4 rounded-xl bg-[var(--dashboard-bg)] p-3 ring-1 ring-[var(--dashboard-chip-border)]">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-sidebar-foreground">
                    Tier {rewards.tier}
                  </span>
                  <span className="text-sidebar-foreground/55">
                    {rewards.tierProgress.toLocaleString("en-IN")} / {rewards.tierSize.toLocaleString("en-IN")}
                  </span>
                </div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-white ring-1 ring-[var(--dashboard-chip-border)] dark:bg-black/25">
                  <div
                    className="h-full rounded-full bg-sidebar-primary transition-all duration-200"
                    style={{ width: `${rewards.tierPercent}%` }}
                  />
                </div>
                <p className="mt-2 text-xs text-sidebar-foreground/60">
                  Completed wallet volume earns points. Larger withdrawals unlock bonus multipliers.
                </p>
              </div>
            </div>
            </>
          )}
        </div>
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

      <motion.div
        variants={containerVariants}
        initial="hidden"
        animate="show"
        className="mb-5 grid gap-3 md:grid-cols-3 lg:mb-8"
      >
        <motion.div variants={cardVariants} className="flex flex-col">
          <Link href="/wallet" className="dashboard-card premium-tap flex h-full min-h-[130px] flex-col justify-between rounded-[1.35rem] p-4 sm:p-5">
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-sidebar-foreground/45">Wallet balance</p>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-[var(--dashboard-panel-border)] bg-[var(--dashboard-chip-bg)] text-sidebar-primary">
                <Wallet className="h-4 w-4" />
              </span>
            </div>
            <div className="min-w-0">
              <p className="financial-nums truncate text-2xl font-bold tracking-[-0.03em] text-sidebar-foreground">
                {loading ? "..." : <>$<AnimatedNumber value={walletBalance} decimals={2} /></>}
              </p>
              <p className="mt-1 text-sm leading-5 text-sidebar-foreground/55">Ready to withdraw</p>
            </div>
          </Link>
        </motion.div>

        <motion.div variants={cardVariants} className="flex flex-col">
          <Link href="/swp" className="dashboard-card premium-tap flex h-full min-h-[130px] flex-col justify-between rounded-[1.35rem] p-4 sm:p-5">
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-sidebar-foreground/45">
                Auto-Withdraw
              </p>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-[var(--dashboard-panel-border)] bg-[var(--dashboard-chip-bg)] text-sidebar-primary">
                <CalendarClock className="h-4 w-4" />
              </span>
            </div>
            <div className="min-w-0">
              <p className="financial-nums truncate text-2xl font-bold tracking-[-0.03em] text-sidebar-foreground">
                {loading
                  ? "..."
                  : swpPlan
                    ? formatInr(swpPlan.amount)
                    : "Set Auto-Withdraw"}
              </p>
              <p className="mt-1 truncate text-sm leading-5 text-sidebar-foreground/55">
                {swpPlan
                  ? `${formatSwpShortDate(swpPlan.next_execution_date)} · In ${daysUntilSwp(swpPlan.next_execution_date) ?? 0} days`
                  : "Monthly payout"}
              </p>
            </div>
          </Link>
        </motion.div>

        <motion.div variants={cardVariants} className="flex flex-col">
          <Link href="/create-order" className="dashboard-card premium-tap flex h-full min-h-[130px] flex-col justify-between rounded-[1.35rem] p-4 sm:p-5">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-sidebar-foreground/45">Next action</p>
              </div>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-sidebar-primary text-white shadow-[0_18px_34px_-28px_rgba(12,94,55,0.8)]">
                <ArrowRight className="h-4 w-4" />
              </span>
            </div>
            <div className="min-w-0">
              <p className="truncate text-2xl font-bold tracking-[-0.03em] text-sidebar-foreground">Withdraw to INR</p>
              <p className="mt-1 text-sm leading-5 text-sidebar-foreground/55">Amount and payout account</p>
            </div>
          </Link>
        </motion.div>
      </motion.div>

      <div className="mb-5 lg:mb-8">
        <LiquidityConfidence />
      </div>

      {/* ── Stats Grid ─────────────────────────────────────────────────── */}
      <motion.div
        variants={containerVariants}
        initial="hidden"
        animate="show"
        className="grid min-w-0 grid-cols-2 lg:grid-cols-4 gap-3 mb-5 lg:gap-4 lg:mb-8"
      >
        {stats.map((stat) => (
          <motion.div
            key={stat.name}
            variants={cardVariants}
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
            {loading || (stat.name === "Live Rate" && rateLoading) ? (
              <Skeleton className="premium-shimmer h-6 w-16 mb-1 rounded-lg" />
            ) : (
              <p 
                aria-live={stat.name === "Live Rate" ? "polite" : undefined}
                className="financial-nums truncate text-[clamp(0.92rem,4vw,1.0625rem)] font-bold leading-tight tracking-[-0.025em] text-sidebar-foreground lg:text-2xl"
              >
                {stat.isCurrency ? stat.currencySymbol : ""}
                <AnimatedNumber value={stat.value} decimals={stat.decimals} />
              </p>
            )}

            {/* Label */}
            <p className="text-[11px] lg:text-sm text-sidebar-foreground/50 mt-0.5 tracking-[-0.005em] leading-tight">
              {stat.name}
            </p>
          </motion.div>
        ))}
      </motion.div>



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
            Recent activity
          </h2>
          <Link href="/transactions">
            <button className="flex shrink-0 items-center gap-1 text-[12px] lg:text-sm font-medium text-sidebar-foreground/55 hover:text-sidebar-foreground transition-colors">
              View all
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </Link>
        </div>

        <motion.div
          variants={containerVariants}
          initial="hidden"
          animate="show"
          className="divide-y divide-sidebar-border/50"
        >

          {/* Empty state */}
          {!loading && recentTransactions.length === 0 && (
            <div className="p-4 sm:p-6">
              <DashboardEmptyState
                icon={Wallet}
                title="No wallet activity yet"
                description="Verified deposits and INR withdrawals will appear here."
                action={
                  <Link href="/wallet" className="inline-flex h-10 items-center justify-center rounded-xl bg-sidebar-primary px-4 text-sm font-semibold text-white">
                    Add funds
                  </Link>
                }
              />
            </div>
          )}

          {/* Loading skeletons */}
          {loading && Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="px-4 py-3.5 lg:px-6 lg:py-4 flex min-w-0 items-center gap-3">
                <Skeleton className="premium-shimmer w-8 h-8 rounded-xl flex-shrink-0" />
              <div className="min-w-0 flex-1 space-y-1.5">
                <Skeleton className="premium-shimmer h-4 w-28 rounded" />
                <Skeleton className="premium-shimmer h-3 w-40 rounded" />
              </div>
              <div className="flex flex-col items-end gap-1.5">
                <Skeleton className="premium-shimmer h-4 w-16 rounded" />
                <Skeleton className="premium-shimmer h-5 w-20 rounded-full" />
              </div>
            </div>
          ))}

          {/* Transaction rows */}
          {recentTransactions.map((txn) => {
            const rowHover = txnRowAccent[txn.status] ?? "hover:bg-white/50";
            return (
              <Link href="/transactions" key={txn.id} className="block group">
                <motion.div
                  variants={cardVariants}
                  className={`px-4 py-3 lg:px-6 lg:py-4 flex min-w-0 items-start gap-3 transition-all duration-100 cursor-pointer active:bg-neutral-100/55 dark:active:bg-white/5 ${rowHover}`}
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
                      <p className="financial-nums text-[13.5px] font-semibold text-sidebar-foreground tracking-[-0.015em] leading-tight group-hover:text-sidebar-primary transition-colors">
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
                    <p className="financial-nums max-w-full truncate text-[13.5px] font-semibold text-sidebar-foreground tracking-[-0.015em] leading-tight">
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
                </motion.div>
              </Link>
            );
          })}
        </motion.div>
      </div>

      {/* Bottom breathing room for mobile nav */}
      <div className="h-20 lg:h-0" />
      </div>
    </div>
  );
}

function RewardMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-[var(--dashboard-bg)] p-3 ring-1 ring-[var(--dashboard-chip-border)]">
      <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-sidebar-foreground/45">
        {label}
      </p>
      <p className="financial-nums mt-1 text-base font-bold text-sidebar-foreground">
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
