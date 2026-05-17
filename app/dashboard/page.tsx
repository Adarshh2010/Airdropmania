"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  TrendingUp,
  Clock,
  CheckCircle,
  ArrowRight,
  PlusCircle,
  IndianRupee,
  Activity,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useDashboardUser } from "@/lib/hooks/use-dashboard-user";
import { fetchUserOrders, computeDashboardStats } from "@/lib/db/orders";
import { fetchExchangeRate } from "@/lib/db/settings";
import {
  formatInr,
  formatDate,
  getFirstName,
  orderToUiTransaction,
  toDashboardStatus,
} from "@/lib/db/format";
import type { KycStatus, OrderRow } from "@/lib/db/types";
import { KycVerificationSection } from "@/components/kyc/kyc-verification-section";
import { cn } from "@/lib/utils";

/* ─── Status config (matches admin StatusBadge style) ──────────────────────── */
const statusConfig = {
  completed: {
    label: "Completed",
    className: "bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200",
    dot: "bg-emerald-500",
  },
  processing: {
    label: "Processing",
    className: "bg-sky-50 text-sky-800 ring-1 ring-sky-200",
    dot: "bg-sky-500",
  },
  awaiting: {
    label: "Awaiting Payment",
    className: "bg-amber-50 text-amber-800 ring-1 ring-amber-200",
    dot: "bg-amber-500",
  },
  failed: {
    label: "Failed",
    className: "bg-rose-50 text-rose-800 ring-1 ring-rose-200",
    dot: "bg-rose-500",
  },
} as const;

type StatusKey = keyof typeof statusConfig;

/* ─── Stat card (mirrors admin StatCard) ───────────────────────────────────── */
function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  accent = "default",
  loading = false,
}: {
  label: string;
  value: string;
  hint?: string;
  icon: React.ComponentType<{ className?: string }>;
  accent?: "default" | "primary" | "amber" | "emerald";
  loading?: boolean;
}) {
  const cardAccents = {
    default: "bg-white ring-sidebar-border/80",
    primary: "bg-sidebar-primary/5 ring-sidebar-primary/20",
    amber: "bg-amber-50/80 ring-amber-200/80",
    emerald: "bg-emerald-50/80 ring-emerald-200/80",
  };

  const iconAccents = {
    default: "bg-sidebar-accent text-sidebar-foreground/70",
    primary: "bg-sidebar-primary/15 text-sidebar-primary",
    amber: "bg-amber-100 text-amber-700",
    emerald: "bg-emerald-100 text-emerald-700",
  };

  return (
    <div
      className={cn(
        "rounded-2xl p-5 ring-1 transition-all duration-200 hover:shadow-md hover:-translate-y-px cursor-default",
        cardAccents[accent]
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-sidebar-foreground/45">
            {label}
          </p>
          <p className="mt-2 text-2xl font-semibold tracking-tight text-sidebar-foreground">
            {loading ? (
              <span className="inline-block w-16 h-7 rounded-lg bg-sidebar-accent animate-pulse" />
            ) : (
              value
            )}
          </p>
          {hint && (
            <p className="mt-1 text-xs text-sidebar-foreground/50">{hint}</p>
          )}
        </div>
        <div
          className={cn(
            "flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl",
            iconAccents[accent]
          )}
        >
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </div>
  );
}

/* ─── Status badge ─────────────────────────────────────────────────────────── */
function StatusBadge({ status }: { status: StatusKey }) {
  const cfg = statusConfig[status] ?? statusConfig.awaiting;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-[3px] text-[11px] font-semibold",
        cfg.className
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full", cfg.dot)} />
      {cfg.label}
    </span>
  );
}

/* ─── Page ─────────────────────────────────────────────────────────────────── */
export default function DashboardPage() {
  const user = useDashboardUser();
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [rate, setRate] = useState(83.25);
  const [loading, setLoading] = useState(true);
  const [kycStatus, setKycStatus] = useState<KycStatus>("none");

  useEffect(() => {
    if (!user.id) return;
    let cancelled = false;

    async function load() {
      try {
        const [orderRows, exchangeRate] = await Promise.all([
          fetchUserOrders(user.id),
          fetchExchangeRate(),
        ]);
        if (!cancelled) {
          setOrders(orderRows);
          setRate(exchangeRate);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => { cancelled = true; };
  }, [user.id]);

  useEffect(() => {
    if (user.profile?.kyc_status) {
      setKycStatus(user.profile.kyc_status);
    }
  }, [user.profile?.kyc_status]);

  const stats = useMemo(() => {
    const computed = computeDashboardStats(orders, rate);
    return [
      {
        name: "Total Volume",
        value: formatInr(computed.totalVolume),
        icon: IndianRupee,
        accent: "emerald" as const,
      },
      {
        name: "Pending Orders",
        value: String(computed.pendingCount),
        hint: "Awaiting confirmation",
        icon: Clock,
        accent: "amber" as const,
      },
      {
        name: "Completed",
        value: String(computed.completedCount),
        hint: "Settled orders",
        icon: CheckCircle,
        accent: "default" as const,
      },
      {
        name: "Current Rate",
        value: `₹${computed.currentRate.toFixed(2)}`,
        hint: "USDT / INR",
        icon: TrendingUp,
        accent: "primary" as const,
      },
    ];
  }, [orders, rate]);

  const recentTransactions = useMemo(() => {
    return orders.slice(0, 5).map((order) => {
      const ui = orderToUiTransaction(order);
      const dashStatus = toDashboardStatus(order.status);
      return {
        id: ui.id,
        amount: ui.amount,
        inr: ui.inr,
        status: dashStatus as StatusKey,
        date: formatDate(order.created_at),
        chain: ui.chain,
      };
    });
  }, [orders]);

  const firstName = getFirstName(user.name, user.email);

  return (
    <div className="mx-auto min-h-screen max-w-[1200px] px-4 py-5 sm:px-6 lg:px-8 lg:py-7">

      {/* ── Page header ───────────────────────────────────────────────── */}
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-sidebar-foreground/40 mb-1">
            Overview
          </p>
          <h1 className="font-serif text-2xl font-semibold tracking-tight text-sidebar-foreground lg:text-3xl">
            {user.loading ? (
              <span className="inline-block w-48 h-8 rounded-lg bg-sidebar-accent animate-pulse" />
            ) : (
              <>Welcome back, {firstName}</>
            )}
          </h1>
          <p className="mt-1 text-sm text-sidebar-foreground/55">
            Here&apos;s an overview of your OTC account activity.
          </p>
        </div>

        <Button
          asChild
          className="gap-2 rounded-xl bg-sidebar-primary px-5 py-2.5 text-sm font-semibold text-sidebar-primary-foreground shadow-sm hover:bg-sidebar-primary/90 hover:shadow-md hover:-translate-y-px active:translate-y-0 transition-all duration-150 self-start sm:self-auto"
        >
          <Link href="/dashboard/create-order">
            <PlusCircle className="h-4 w-4" />
            Create Order
          </Link>
        </Button>
      </div>

      {/* ── Stat cards ────────────────────────────────────────────────── */}
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4 mb-5">
        {stats.map((stat) => (
          <StatCard
            key={stat.name}
            label={stat.name}
            value={stat.value}
            hint={stat.hint}
            icon={stat.icon}
            accent={stat.accent}
            loading={loading}
          />
        ))}
      </div>

      {/* ── KYC section ───────────────────────────────────────────────── */}
      {user.id && kycStatus !== "approved" && (
        <div className="mb-5">
          <KycVerificationSection
            userId={user.id}
            compact
            onStatusChange={setKycStatus}
          />
        </div>
      )}

      {/* ── Recent transactions ───────────────────────────────────────── */}
      <div className="rounded-2xl border border-sidebar-border/80 bg-white shadow-sm overflow-hidden">

        {/* Table header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-sidebar-border/70">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-sidebar-accent">
              <Activity className="h-4 w-4 text-sidebar-primary/80" />
            </div>
            <h2 className="text-sm font-semibold text-sidebar-foreground">
              Recent Transactions
            </h2>
          </div>
          <Button
            asChild
            variant="ghost"
            size="sm"
            className="gap-1 text-[13px] font-medium text-sidebar-foreground/60 hover:text-sidebar-foreground hover:bg-sidebar-accent rounded-lg"
          >
            <Link href="/dashboard/transactions">
              View all
              <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
            </Link>
          </Button>
        </div>

        {/* Desktop table */}
        <div className="hidden sm:block">
          {loading ? (
            /* Skeleton rows */
            <div className="divide-y divide-sidebar-border/50">
              {[...Array(3)].map((_, i) => (
                <div key={i} className="flex items-center gap-4 px-5 py-4">
                  <div className="h-4 w-24 rounded bg-sidebar-accent animate-pulse" />
                  <div className="h-4 w-16 rounded bg-sidebar-accent animate-pulse ml-2" />
                  <div className="flex-1" />
                  <div className="h-4 w-20 rounded bg-sidebar-accent animate-pulse" />
                  <div className="h-6 w-24 rounded-full bg-sidebar-accent animate-pulse" />
                </div>
              ))}
            </div>
          ) : recentTransactions.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-14 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-sidebar-accent mb-3">
                <Activity className="h-5 w-5 text-sidebar-foreground/40" />
              </div>
              <p className="text-sm font-medium text-sidebar-foreground/70">
                No transactions yet
              </p>
              <p className="text-xs text-sidebar-foreground/45 mt-1">
                Create your first order to get started.
              </p>
              <Button
                asChild
                size="sm"
                className="mt-4 gap-1.5 bg-sidebar-primary hover:bg-sidebar-primary/90 rounded-lg text-xs"
              >
                <Link href="/dashboard/create-order">
                  <PlusCircle className="h-3.5 w-3.5" />
                  Create Order
                </Link>
              </Button>
            </div>
          ) : (
            <>
              {/* Column headers */}
              <div className="grid grid-cols-[1fr_auto_auto_auto_160px] gap-4 px-5 py-2.5 bg-sidebar-accent/50 border-b border-sidebar-border/50">
                <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-sidebar-foreground/40">Amount</p>
                <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-sidebar-foreground/40">Chain</p>
                <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-sidebar-foreground/40 text-right">INR Value</p>
                <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-sidebar-foreground/40">Date</p>
                <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-sidebar-foreground/40 text-right">Status</p>
              </div>

              <div className="divide-y divide-sidebar-border/50">
                {recentTransactions.map((txn) => (
                  <div
                    key={txn.id}
                    className="group grid grid-cols-[1fr_auto_auto_auto_160px] gap-4 items-center px-5 py-3.5 hover:bg-sidebar-accent/30 transition-colors duration-100"
                  >
                    {/* Amount + ID */}
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-sidebar-foreground tabular-nums">
                        {txn.amount}
                      </p>
                      <p className="text-[11px] text-sidebar-foreground/40 mt-0.5 font-mono">
                        {txn.id}
                      </p>
                    </div>

                    {/* Chain */}
                    <span className="inline-flex items-center rounded-md bg-sidebar-accent px-2 py-0.5 text-[11px] font-semibold text-sidebar-foreground/60 ring-1 ring-sidebar-border/60">
                      {txn.chain}
                    </span>

                    {/* INR */}
                    <p className="text-sm font-semibold text-sidebar-foreground tabular-nums text-right">
                      {txn.inr}
                    </p>

                    {/* Date */}
                    <p className="text-xs text-sidebar-foreground/50 whitespace-nowrap">
                      {txn.date}
                    </p>

                    {/* Status */}
                    <div className="flex justify-end">
                      <StatusBadge status={txn.status} />
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        {/* Mobile list */}
        <div className="sm:hidden">
          {loading ? (
            <div className="divide-y divide-sidebar-border/50">
              {[...Array(3)].map((_, i) => (
                <div key={i} className="p-4 space-y-2">
                  <div className="h-4 w-32 rounded bg-sidebar-accent animate-pulse" />
                  <div className="h-3 w-20 rounded bg-sidebar-accent animate-pulse" />
                </div>
              ))}
            </div>
          ) : recentTransactions.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-center px-4">
              <p className="text-sm font-medium text-sidebar-foreground/70">No transactions yet</p>
              <p className="text-xs text-sidebar-foreground/45 mt-1">
                Create your first order to get started.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-sidebar-border/50">
              {recentTransactions.map((txn) => (
                <div
                  key={txn.id}
                  className="p-4 hover:bg-sidebar-accent/30 transition-colors"
                >
                  <div className="flex items-start justify-between gap-3 mb-2">
                    <div>
                      <p className="text-sm font-semibold text-sidebar-foreground tabular-nums">
                        {txn.amount}
                      </p>
                      <p className="text-[11px] font-mono text-sidebar-foreground/40 mt-0.5">
                        {txn.id}
                      </p>
                    </div>
                    <StatusBadge status={txn.status} />
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center rounded-md bg-sidebar-accent px-1.5 py-0.5 text-[11px] font-semibold text-sidebar-foreground/60 ring-1 ring-sidebar-border/60">
                        {txn.chain}
                      </span>
                      <p className="text-xs text-sidebar-foreground/45">{txn.date}</p>
                    </div>
                    <p className="text-sm font-semibold text-sidebar-foreground tabular-nums">
                      {txn.inr}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer link (only when there are rows) */}
        {!loading && recentTransactions.length > 0 && (
          <div className="border-t border-sidebar-border/70 px-5 py-3 bg-sidebar-accent/20">
            <Link
              href="/dashboard/transactions"
              className="flex items-center gap-1.5 text-xs font-semibold text-sidebar-primary hover:text-sidebar-primary/80 transition-colors group"
            >
              View all transactions
              <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}