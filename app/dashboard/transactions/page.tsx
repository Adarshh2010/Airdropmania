"use client";

import { useEffect, useState } from "react";
import { useDashboardUser } from "@/lib/hooks/use-dashboard-user";
import { fetchUserOrders } from "@/lib/db/orders";
import { formatInrCompact, orderToUiTransaction } from "@/lib/db/format";
import type { UiTransaction } from "@/lib/db/types";
import {
  AlertCircle,
  CheckCircle,
  ChevronDown,
  Clock,
  ExternalLink,
  Filter,
  Search,
  ShieldCheck,
  Wallet,
  XCircle,
  Activity,
  IndianRupee,
  Hash,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/* ─── Constants ────────────────────────────────────────────────────────────── */

const timelineSteps = [
  "Awaiting Verification",
  "USDT Received",
  "INR Sent",
  "Completed",
];

const statusConfig = {
  awaiting_verification: {
    icon: Clock,
    label: "Awaiting Verification",
    textColor: "text-amber-700",
    badgeCls: "bg-amber-50 text-amber-800 ring-1 ring-amber-200",
    iconCls: "bg-amber-100 text-amber-700",
    dot: "bg-amber-500",
  },
  usdt_received: {
    icon: Wallet,
    label: "USDT Received",
    textColor: "text-sky-700",
    badgeCls: "bg-sky-50 text-sky-800 ring-1 ring-sky-200",
    iconCls: "bg-sky-100 text-sky-700",
    dot: "bg-sky-500",
  },
  inr_sent: {
    icon: ShieldCheck,
    label: "INR Sent",
    textColor: "text-violet-700",
    badgeCls: "bg-violet-50 text-violet-800 ring-1 ring-violet-200",
    iconCls: "bg-violet-100 text-violet-700",
    dot: "bg-violet-500",
  },
  completed: {
    icon: CheckCircle,
    label: "Completed",
    textColor: "text-emerald-700",
    badgeCls: "bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200",
    iconCls: "bg-emerald-100 text-emerald-700",
    dot: "bg-emerald-500",
  },
  refund_support: {
    icon: XCircle,
    label: "Refund Support",
    textColor: "text-rose-700",
    badgeCls: "bg-rose-50 text-rose-800 ring-1 ring-rose-200",
    iconCls: "bg-rose-100 text-rose-700",
    dot: "bg-rose-500",
  },
  rejected: {
    icon: XCircle,
    label: "Rejected",
    textColor: "text-rose-700",
    badgeCls: "bg-rose-50 text-rose-800 ring-1 ring-rose-200",
    iconCls: "bg-rose-100 text-rose-700",
    dot: "bg-rose-500",
  },
  draft: {
    icon: Clock,
    label: "Draft",
    textColor: "text-slate-600",
    badgeCls: "bg-slate-100 text-slate-700 ring-1 ring-slate-200",
    iconCls: "bg-slate-100 text-slate-600",
    dot: "bg-slate-400",
  },
} as const;

type StatusKey = keyof typeof statusConfig;

const filters = [
  { id: "all",                  label: "All"        },
  { id: "awaiting_verification", label: "Awaiting"  },
  { id: "usdt_received",        label: "USDT"       },
  { id: "inr_sent",             label: "INR Sent"   },
  { id: "completed",            label: "Completed"  },
  { id: "refund_support",       label: "Refund"     },
];

/* ─── Sub-components ───────────────────────────────────────────────────────── */

function StatCard({
  label,
  value,
  icon: Icon,
  accent = "default",
}: {
  label: string;
  value: string;
  icon: React.ComponentType<{ className?: string }>;
  accent?: "default" | "primary" | "amber" | "emerald";
}) {
  const cardCls = {
    default: "bg-white ring-sidebar-border/80",
    primary: "bg-sidebar-primary/5 ring-sidebar-primary/20",
    amber:   "bg-amber-50/80 ring-amber-200/80",
    emerald: "bg-emerald-50/80 ring-emerald-200/80",
  };
  const iconCls = {
    default: "bg-sidebar-accent text-sidebar-foreground/70",
    primary: "bg-sidebar-primary/15 text-sidebar-primary",
    amber:   "bg-amber-100 text-amber-700",
    emerald: "bg-emerald-100 text-emerald-700",
  };

  return (
    <div
      className={cn(
        "rounded-2xl p-4 sm:p-5 ring-1 transition-all duration-200 hover:shadow-md hover:-translate-y-px cursor-default",
        cardCls[accent]
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-sidebar-foreground/45">
            {label}
          </p>
          <p className="mt-1.5 text-xl sm:text-2xl font-semibold tracking-tight text-sidebar-foreground">
            {value}
          </p>
        </div>
        <div
          className={cn(
            "flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl",
            iconCls[accent]
          )}
        >
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </div>
  );
}

function StatusBadge({ status }: { status: StatusKey }) {
  const cfg = statusConfig[status] ?? statusConfig.awaiting_verification;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-[3px] text-[11px] font-semibold whitespace-nowrap",
        cfg.badgeCls
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full flex-shrink-0", cfg.dot)} />
      {cfg.label}
    </span>
  );
}

function ChainBadge({ chain }: { chain: string }) {
  return (
    <span className="inline-flex items-center rounded-md bg-sidebar-accent px-2 py-0.5 text-[11px] font-semibold text-sidebar-foreground/60 ring-1 ring-sidebar-border/70">
      {chain}
    </span>
  );
}

function Detail({
  label,
  value,
  hash,
}: {
  label: string;
  value: string;
  hash?: boolean;
}) {
  return (
    <div className="rounded-xl bg-sidebar-accent/60 p-3.5 ring-1 ring-sidebar-border/60">
      <p className="mb-1.5 text-[10.5px] font-semibold uppercase tracking-[0.1em] text-sidebar-foreground/40">
        {label}
      </p>
      <div className="flex items-center gap-2">
        <p
          className={cn(
            "min-w-0 truncate text-[13px] font-medium text-sidebar-foreground",
            hash && "font-mono text-[12px]"
          )}
        >
          {value || "—"}
        </p>
        {hash && value && (
          <ExternalLink className="h-3.5 w-3.5 flex-shrink-0 text-sidebar-primary/70" />
        )}
      </div>
    </div>
  );
}

function SkeletonCard() {
  return (
    <div className="rounded-2xl border border-sidebar-border/70 bg-white p-5 shadow-sm">
      <div className="flex items-start gap-4">
        <div className="h-11 w-11 rounded-2xl bg-sidebar-accent animate-pulse flex-shrink-0" />
        <div className="flex-1 space-y-2.5">
          <div className="h-4 w-32 rounded-lg bg-sidebar-accent animate-pulse" />
          <div className="h-3 w-48 rounded-lg bg-sidebar-accent animate-pulse" />
          <div className="h-3 w-24 rounded-lg bg-sidebar-accent animate-pulse" />
        </div>
        <div className="space-y-2 text-right">
          <div className="h-4 w-20 rounded-lg bg-sidebar-accent animate-pulse ml-auto" />
          <div className="h-6 w-28 rounded-full bg-sidebar-accent animate-pulse" />
        </div>
      </div>
    </div>
  );
}

/* ─── Page ─────────────────────────────────────────────────────────────────── */

export default function TransactionsPage() {
  const user = useDashboardUser();
  const [transactions, setTransactions] = useState<UiTransaction[]>([]);
  const [totalVolume, setTotalVolume] = useState("₹0");
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [expandedTxn, setExpandedTxn] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user.id) return;
    let cancelled = false;

    async function load() {
      setLoading(true);
      const rows = await fetchUserOrders(user.id);
      if (cancelled) return;
      const mapped = rows.map(orderToUiTransaction);
      const volume = rows.reduce((acc, order) => acc + Number(order.inr_amount), 0);
      setTransactions(mapped);
      setTotalVolume(formatInrCompact(volume));
      setExpandedTxn(mapped[0]?.id ?? null);
      setLoading(false);
    }

    load();
    return () => { cancelled = true; };
  }, [user.id]);

  const filteredTransactions = transactions.filter((txn) => {
    const query = searchQuery.toLowerCase();
    const matchesSearch =
      txn.id.toLowerCase().includes(query) ||
      txn.amount.toLowerCase().includes(query) ||
      txn.paymentMethod.toLowerCase().includes(query);
    const matchesStatus = statusFilter === "all" || txn.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const pendingCount = transactions.filter((t) =>
    ["awaiting_verification", "usdt_received", "inr_sent"].includes(t.status)
  ).length;
  const completedCount = transactions.filter((t) => t.status === "completed").length;

  return (
    <div className="w-full min-h-screen px-4 py-4 sm:px-6 sm:py-5 lg:px-8 lg:py-7 lg:max-w-[1200px] lg:mx-auto">

      {/* ── Page header ───────────────────────────────────────────────── */}
      <div className="mb-5 flex items-start justify-between gap-3">
        <div>
          <p className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.12em] text-sidebar-foreground/40 mb-0.5">
            Settlement history
          </p>
          <h1 className="font-serif text-xl sm:text-2xl lg:text-3xl font-semibold tracking-tight text-sidebar-foreground">
            Transaction History
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-sidebar-foreground/55 leading-relaxed">
            Track every sell order from verification to INR payout.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          <div className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-xl bg-sidebar-accent ring-1 ring-sidebar-border/70">
            <Activity className="h-4 w-4 text-sidebar-primary/80" />
          </div>
          <div className="hidden sm:block">
            <p className="text-[11px] text-sidebar-foreground/40 leading-tight">Live status</p>
            <p className="text-[13px] font-semibold text-sidebar-foreground leading-tight">
              {loading ? "…" : `${transactions.length} orders`}
            </p>
          </div>
        </div>
      </div>

      {/* ── Stat cards ────────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4 mb-4 sm:mb-5">
        <StatCard
          label="Total Orders"
          value={loading ? "…" : String(transactions.length)}
          icon={Activity}
          accent="default"
        />
        <StatCard
          label="In Progress"
          value={loading ? "…" : String(pendingCount)}
          icon={Clock}
          accent="amber"
        />
        <StatCard
          label="Completed"
          value={loading ? "…" : String(completedCount)}
          icon={CheckCircle}
          accent="emerald"
        />
        <StatCard
          label="Total Volume"
          value={loading ? "…" : totalVolume}
          icon={IndianRupee}
          accent="primary"
        />
      </div>

      {/* ── Search + filters ──────────────────────────────────────────── */}
      <div className="mb-4 sm:mb-5 flex flex-col gap-2.5">
        {/* Search */}
        <div className="relative w-full">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-sidebar-foreground/35" />
          <Input
            placeholder="Search by order ID, amount…"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="h-11 rounded-xl border-sidebar-border/80 bg-white pl-10 text-[13.5px] text-sidebar-foreground placeholder:text-sidebar-foreground/35 shadow-sm focus-visible:ring-sidebar-primary/30 w-full"
          />
        </div>

        {/* Filter pills — horizontal scroll, no clipping */}
        <div className="flex gap-2 overflow-x-auto pb-0.5 -mx-4 px-4 sm:mx-0 sm:px-0 scrollbar-none" style={{ WebkitOverflowScrolling: "touch" }}>
          {filters.map((f) => {
            const active = statusFilter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setStatusFilter(f.id)}
                className={cn(
                  "h-10 shrink-0 rounded-xl px-3.5 text-[12.5px] font-medium transition-all duration-150",
                  active
                    ? "bg-sidebar-primary text-sidebar-primary-foreground shadow-sm"
                    : "bg-white text-sidebar-foreground/65 ring-1 ring-sidebar-border/80 hover:bg-sidebar-accent hover:text-sidebar-foreground"
                )}
              >
                {f.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* ── Transaction list ──────────────────────────────────────────── */}
      <div className="space-y-2.5 sm:space-y-3">

        {/* Loading skeletons */}
        {loading && (
          <>
            <SkeletonCard />
            <SkeletonCard />
            <SkeletonCard />
          </>
        )}

        {/* Empty state */}
        {!loading && filteredTransactions.length === 0 && (
          <div className="rounded-2xl border border-sidebar-border/70 bg-white py-16 text-center shadow-sm">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-sidebar-accent ring-1 ring-sidebar-border/70">
              <Filter className="h-6 w-6 text-sidebar-foreground/35" />
            </div>
            <p className="text-sm font-semibold text-sidebar-foreground/70">
              {searchQuery || statusFilter !== "all"
                ? "No matching transactions"
                : "No transactions yet"}
            </p>
            <p className="mt-1 text-xs text-sidebar-foreground/45">
              {searchQuery || statusFilter !== "all"
                ? "Try adjusting your search or filter."
                : "Create your first order to get started."}
            </p>
            {!searchQuery && statusFilter === "all" && (
              <Button
                asChild
                size="sm"
                className="mt-5 gap-1.5 bg-sidebar-primary hover:bg-sidebar-primary/90 rounded-xl text-[13px]"
              >
                <a href="/dashboard/create-order">Create Order</a>
              </Button>
            )}
          </div>
        )}

        {/* Transaction cards */}
        {!loading &&
          filteredTransactions.map((txn) => {
            const statusKey = (txn.status in statusConfig
              ? txn.status
              : "awaiting_verification") as StatusKey;
            const cfg = statusConfig[statusKey];
            const StatusIcon = cfg.icon;
            const isExpanded = expandedTxn === txn.id;

            return (
              <div
                key={txn.id}
                className="overflow-hidden rounded-2xl border border-sidebar-border/70 bg-white shadow-sm transition-shadow duration-200 hover:shadow-md"
              >
                {/* ── Row header (clickable) ───────────────────────────── */}
                <button
                  type="button"
                  onClick={() => setExpandedTxn(isExpanded ? null : txn.id)}
                  className="w-full p-4 sm:p-5 text-left transition-colors duration-100 hover:bg-sidebar-accent/20 group"
                >
                  {/* Top row: icon + amount/chain + chevron */}
                  <div className="flex items-start gap-3">
                    {/* Status icon */}
                    <div
                      className={cn(
                        "flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl",
                        cfg.iconCls
                      )}
                    >
                      <StatusIcon className="h-4.5 w-4.5" />
                    </div>

                    {/* Middle info */}
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5 mb-0.5">
                        <p className="text-[14px] font-semibold text-sidebar-foreground tabular-nums">
                          {txn.amount}
                        </p>
                        <ChainBadge chain={txn.chain} />
                      </div>
                      <p className="text-[11px] font-mono text-sidebar-foreground/40 truncate leading-tight">
                        {txn.id}
                      </p>
                    </div>

                    {/* INR value — top right */}
                    <div className="flex-shrink-0 text-right">
                      <p className="text-[14px] font-semibold text-sidebar-foreground tabular-nums">
                        {txn.inr}
                      </p>
                    </div>

                    {/* Chevron */}
                    <ChevronDown
                      className={cn(
                        "mt-0.5 h-4 w-4 flex-shrink-0 text-sidebar-foreground/30 transition-transform duration-200",
                        isExpanded && "rotate-180"
                      )}
                    />
                  </div>

                  {/* Bottom row: payment method + date + status badge */}
                  <div className="mt-2.5 ml-[52px] flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2">
                      <p className="text-[11.5px] font-medium text-sidebar-primary/80 leading-tight">
                        {txn.paymentMethod}
                      </p>
                      <span className="text-sidebar-foreground/20 text-xs">·</span>
                      <p className="text-[11px] text-sidebar-foreground/40 leading-tight whitespace-nowrap">
                        {txn.date}
                      </p>
                    </div>
                    <StatusBadge status={statusKey} />
                  </div>
                </button>

                {/* ── Expanded detail panel ────────────────────────────── */}
                {isExpanded && (
                  <div className="border-t border-sidebar-border/60 bg-sidebar-accent/10 p-4 sm:p-5">

                    {/* Detail grid */}
                    <div className="grid gap-2 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 mb-4">
                      <Detail label="Transaction Hash" value={txn.txHash} hash />
                      <Detail label="Network" value={txn.chain} />
                      <Detail label="Payment Method" value={txn.paymentMethod} />
                      <Detail label="Date & Time" value={txn.date} />
                    </div>

                    {/* Timeline */}
                    <div className="rounded-xl bg-white ring-1 ring-sidebar-border/70 p-4">
                      <div className="flex items-center gap-2 mb-4">
                        <div className="h-6 w-6 flex items-center justify-center rounded-lg bg-sidebar-accent">
                          <Hash className="h-3.5 w-3.5 text-sidebar-foreground/50" />
                        </div>
                        <p className="text-[12px] font-semibold uppercase tracking-[0.1em] text-sidebar-foreground/50">
                          Status Timeline
                        </p>
                      </div>

                      {txn.status === "refund_support" || txn.status === "rejected" ? (
                        <div className="flex items-start gap-3 rounded-xl bg-rose-50 p-4 ring-1 ring-rose-200">
                          <AlertCircle className="mt-0.5 h-4.5 w-4.5 flex-shrink-0 text-rose-600" />
                          <div>
                            <p className="text-[13px] font-semibold text-rose-800">
                              {txn.status === "rejected" ? "Rejected" : "Refund Support"}
                            </p>
                            <p className="mt-0.5 text-xs text-rose-700/80 leading-relaxed">
                              {txn.status === "rejected"
                                ? "This order was rejected. Please contact support if you believe this is an error."
                                : "Support is reviewing this order and will assist with refund handling if needed."}
                            </p>
                          </div>
                        </div>
                      ) : (
                        /* Timeline steps */
                        <div className="relative">
                          {/* Connector line — desktop */}
                          <div className="absolute top-4 left-4 right-4 h-px bg-sidebar-border/80 hidden sm:block" style={{ zIndex: 0 }} />

                          <div className="grid gap-4 sm:grid-cols-4 relative" style={{ zIndex: 1 }}>
                            {timelineSteps.map((step, index) => {
                              const isDone = index <= txn.activeStep;
                              const isActive = index === txn.activeStep;
                              return (
                                <div key={step} className="flex items-start gap-3 sm:flex-col sm:items-center sm:text-center">
                                  {/* Step circle */}
                                  <div
                                    className={cn(
                                      "flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full text-xs font-semibold transition-all",
                                      isDone
                                        ? "bg-sidebar-primary text-sidebar-primary-foreground shadow-sm shadow-sidebar-primary/20"
                                        : "bg-white text-sidebar-foreground/35 ring-1 ring-sidebar-border"
                                    )}
                                  >
                                    {isDone
                                      ? <CheckCircle className="h-4 w-4" />
                                      : <span>{index + 1}</span>
                                    }
                                  </div>

                                  {/* Step label */}
                                  <div className="sm:mt-2 min-w-0">
                                    <p
                                      className={cn(
                                        "text-[12.5px] font-semibold leading-tight",
                                        isActive
                                          ? "text-sidebar-primary"
                                          : isDone
                                          ? "text-sidebar-foreground"
                                          : "text-sidebar-foreground/35"
                                      )}
                                    >
                                      {step}
                                    </p>
                                    <p className="mt-0.5 text-[11px] text-sidebar-foreground/40">
                                      {isDone
                                        ? isActive ? "Current" : "Done"
                                        : "Pending"}
                                    </p>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
      </div>
    </div>
  );
}