"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  TrendingUp,
  Clock,
  CheckCircle,
  ArrowRight,
  PlusCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useDashboardUser } from "@/lib/hooks/use-dashboard-user";
import { fetchUserOrders, computeDashboardStats } from "@/lib/db/orders";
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
  const { rate } = useRate();
  const [orders, setOrders]     = useState<OrderRow[]>([]);
  const [loading, setLoading]   = useState(true);
  const [kycStatus, setKycStatus] = useState<KycStatus>("none");

  useEffect(() => {
    if (!user.id) return;
    let cancelled = false;
    async function load() {
      try {
        const orderRows = await fetchUserOrders(user.id);
        if (!cancelled) setOrders(orderRows);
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

  return (
    <div className="px-4 py-5 sm:px-6 lg:px-8 lg:py-8">

      {/* ── Header ─────────────────────────────────────────────────────── */}
      <div className="flex items-start justify-between gap-3 mb-6 lg:mb-8">
        <div>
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

        <Link href="/dashboard/create-order" className="flex-shrink-0">
          <button
            className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-[13px] font-semibold text-white active:scale-95 transition-all duration-150"
            style={{
              background: "linear-gradient(135deg, oklch(0.52 0.15 145) 0%, oklch(0.44 0.13 155) 100%)",
              boxShadow:  "0 2px 12px oklch(0.52 0.15 145 / 0.38), 0 1px 3px rgba(0,0,0,0.10), inset 0 1px 0 rgba(255,255,255,0.15)",
            }}
          >
            <PlusCircle className="w-[15px] h-[15px]" />
            <span className="hidden xs:inline">Create Order</span>
            <span className="xs:hidden">New</span>
          </button>
        </Link>
      </div>

      {/* ── Stats Grid ─────────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5 lg:gap-4 lg:mb-8">
        {stats.map((stat) => (
          <div
            key={stat.name}
            className="rounded-2xl p-4 lg:p-5 transition-all duration-150 hover:-translate-y-[1px] active:scale-[0.99]"
            style={{
              background: `linear-gradient(145deg, oklch(0.99 0.003 96 / 0.9), oklch(0.97 0.006 96 / 0.8))`,
              border:     `1px solid ${stat.cfg.cardBorder}`,
              boxShadow:  `0 1px 8px ${stat.cfg.cardGlow}, 0 1px 2px rgba(8,16,12,0.04), inset 0 1px 0 rgba(255,255,255,0.7)`,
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
            {loading ? (
              <Skeleton className="h-6 w-16 mb-1 rounded-lg" />
            ) : (
              <p className="text-[17px] lg:text-2xl font-bold text-sidebar-foreground leading-tight tracking-[-0.025em] truncate">
                {stat.value}
              </p>
            )}

            {/* Label */}
            <p className="text-[11px] lg:text-sm text-sidebar-foreground/50 mt-0.5 tracking-[-0.005em] leading-tight">
              {stat.name}
            </p>
          </div>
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
          background: "oklch(0.99 0.003 96 / 0.88)",
          border:     "1px solid oklch(0.88 0.016 96 / 0.75)",
          boxShadow:  "0 1px 8px rgba(8,16,12,0.05), inset 0 1px 0 rgba(255,255,255,0.65)",
        }}
      >
        {/* Header row */}
        <div className="flex items-center justify-between px-4 py-3.5 lg:px-6 lg:py-4 border-b border-sidebar-border/70">
          <h2 className="text-[14px] lg:text-base font-semibold text-sidebar-foreground tracking-[-0.015em]">
            Recent Transactions
          </h2>
          <Link href="/dashboard/transactions">
            <button className="flex items-center gap-1 text-[12px] lg:text-sm font-medium text-sidebar-foreground/55 hover:text-sidebar-foreground transition-colors">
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
              <Link href="/dashboard/create-order" className="text-emerald-600 font-medium underline underline-offset-2">
                Create your first order
              </Link>
            </div>
          )}

          {/* Loading skeletons */}
          {loading && Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="px-4 py-3.5 lg:px-6 lg:py-4 flex items-center gap-3">
              <Skeleton className="w-8 h-8 rounded-xl flex-shrink-0" />
              <div className="flex-1 space-y-1.5">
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
                className={`px-4 py-3 lg:px-6 lg:py-4 flex items-center gap-3 transition-colors duration-100 ${rowHover}`}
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
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <p className="text-[13.5px] font-semibold text-sidebar-foreground tracking-[-0.015em] leading-tight">
                      {txn.amount}
                    </p>
                    <span
                      className="text-[10px] px-1.5 py-[2px] rounded-md font-medium text-sidebar-foreground/55 leading-none"
                      style={{
                        background: "oklch(0.93 0.006 96 / 0.8)",
                        border: "1px solid oklch(0.86 0.01 96 / 0.7)",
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
                <div className="flex flex-col items-end gap-1 flex-shrink-0">
                  <p className="text-[13.5px] font-semibold text-sidebar-foreground tracking-[-0.015em] leading-tight">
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