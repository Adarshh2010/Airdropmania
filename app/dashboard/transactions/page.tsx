"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useDashboardUser } from "@/lib/hooks/use-dashboard-user";
import { fetchUserOrders } from "@/lib/db/order-queries";
import { formatInrCompact, orderToUiTransaction } from "@/lib/db/format";
import type { UiTransaction } from "@/lib/db/types";
import {
  AlertCircle,
  ChevronDown,
  Clock,
  ExternalLink,
  Filter,
  Search,
  IndianRupee,
  Landmark,
  Wallet,
  XCircle,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { DashboardEmptyState } from "@/components/dashboard/premium-states";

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
    color: "text-amber-700 dark:text-amber-400",
    bg: "bg-amber-500/10",
  },
  usdt_received: {
    icon: Wallet,
    label: "USDT Received",
    color: "text-sky-700 dark:text-sky-400",
    bg: "bg-sky-500/10",
  },
  inr_sent: {
    icon: IndianRupee,
    label: "INR Sent",
    color: "text-emerald-700 dark:text-emerald-400",
    bg: "bg-emerald-500/10",
  },
  completed: {
    icon: Landmark,
    label: "Completed",
    color: "text-emerald-700 dark:text-emerald-400",
    bg: "bg-emerald-500/10",
  },
  refund_support: {
    icon: XCircle,
    label: "Refund Support",
    color: "text-rose-700 dark:text-rose-400",
    bg: "bg-rose-500/10",
  },
  rejected: {
    icon: XCircle,
    label: "Rejected",
    color: "text-rose-700 dark:text-rose-400",
    bg: "bg-rose-500/10",
  },
  expired: {
    icon: XCircle,
    label: "Expired",
    color: "text-slate-700 dark:text-slate-400",
    bg: "bg-slate-500/10",
  },
};

const filters = [
  { id: "all", label: "All" },
  { id: "awaiting_verification", label: "Awaiting" },
  { id: "usdt_received", label: "Verified" },
  { id: "inr_sent", label: "INR Sent" },
  { id: "completed", label: "Completed" },
  { id: "refund_support", label: "Refund" },
  { id: "expired", label: "Expired" },
];

export default function TransactionsPage() {
  const user = useDashboardUser();
  const prefersReducedMotion = useReducedMotion();
  const [transactions, setTransactions] = useState<UiTransaction[]>([]);
  const [totalVolume, setTotalVolume] = useState("₹0");
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [expandedTxn, setExpandedTxn] = useState<string | null>(null);

  useEffect(() => {
    if (!user.id) return;

    let cancelled = false;

    async function load() {
      setLoading(true);
      try {
        const rows = await fetchUserOrders(user.id);
        if (cancelled) return;
        const mapped = rows.map(orderToUiTransaction);
        const volume = rows.reduce(
          (acc, order) => acc + Number(order.inr_amount),
          0,
        );
        setTransactions(mapped);
        setTotalVolume(formatInrCompact(volume));
        setExpandedTxn(mapped[0]?.id ?? null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [user.id]);

  const filteredTransactions = transactions.filter((txn) => {
    const query = searchQuery.toLowerCase();
    const matchesSearch =
      txn.id.toLowerCase().includes(query) ||
      txn.amount.toLowerCase().includes(query) ||
      txn.paymentMethod.toLowerCase().includes(query);
    const matchesStatus =
      statusFilter === "all" || txn.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="dashboard-page">
      <div className="dashboard-page-inner">
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
          animate={prefersReducedMotion ? undefined : { opacity: 1, y: 0 }}
          transition={{ duration: 0.24, ease: "easeOut" }}
          className="dashboard-page-header"
        >
          <div className="min-w-0">
            <h1 className="dashboard-page-title">Transactions</h1>
            <p className="dashboard-page-subtitle">
              Track settlement status.
            </p>
          </div>
        </motion.div>

        <div className="dashboard-card mb-5 grid min-w-0 grid-cols-2 overflow-hidden rounded-2xl lg:grid-cols-4 [&>*:nth-child(n+3)]:border-t lg:[&>*:nth-child(n+3)]:border-t-0 [&>*]:border-[var(--dashboard-border-soft)] [&>*:nth-child(even)]:border-l lg:[&>*:not(:first-child)]:border-l">
          <Stat label="Total" value={String(transactions.length)} />
          <Stat
            label="Under review"
            value={String(
              transactions.filter((t) =>
                ["awaiting_verification", "usdt_received", "inr_sent"].includes(
                  t.status
                )
              ).length
            )}
          />
          <Stat
            label="Completed"
            value={String(transactions.filter((t) => t.status === "completed").length)}
          />
          <Stat label="INR settled" value={totalVolume} />
        </div>

        <div className="mb-5 flex min-w-0 flex-col gap-3 lg:flex-row">
          <div className="relative min-w-0 flex-1">
            <Search className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-sidebar-foreground/35" />
            <Input
              placeholder="Search order, amount, or payout method"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              className="h-12 rounded-xl border border-[var(--dashboard-panel-border)] bg-[var(--dashboard-panel-bg)] pl-12 text-[15px] text-sidebar-foreground shadow-none"
            />
          </div>
          <div className="no-scrollbar -mx-4 flex max-w-[calc(100%+2rem)] gap-2 overflow-x-auto px-4 pb-1 lg:mx-0 lg:max-w-full lg:px-0">
            {filters.map((filter) => (
              <Button
                key={filter.id}
                variant={statusFilter === filter.id ? "default" : "outline"}
                size="sm"
                onClick={() => setStatusFilter(filter.id)}
                className={`premium-tap h-10 shrink-0 rounded-full px-4 text-[13.5px] font-medium ${
                  statusFilter === filter.id
                    ? "bg-sidebar-foreground text-[var(--dashboard-panel-bg)] hover:bg-sidebar-foreground"
                    : "border border-[var(--dashboard-panel-border)] bg-[var(--dashboard-panel-bg)] text-sidebar-foreground/70 hover:bg-[var(--dashboard-navigating)]"
                }`}
              >
                {filter.label}
              </Button>
            ))}
          </div>
        </div>

        <div className="space-y-2.5">
          {loading && Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="dashboard-card rounded-2xl p-4">
              <div className="flex items-center gap-3">
                <Skeleton className="premium-shimmer h-11 w-11 rounded-2xl" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="premium-shimmer h-4 w-32 rounded" />
                  <Skeleton className="premium-shimmer h-3 w-44 rounded" />
                </div>
                <Skeleton className="premium-shimmer h-8 w-20 rounded-full" />
              </div>
            </div>
          ))}

          {!loading && filteredTransactions.map((txn) => {
            const status = statusConfig[txn.status as keyof typeof statusConfig];
            const StatusIcon = status.icon;
            const isExpanded = expandedTxn === txn.id;

            return (
              <motion.div
                key={txn.id}
                initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
                animate={prefersReducedMotion ? undefined : { opacity: 1, y: 0 }}
                transition={{ duration: 0.2, ease: "easeOut" }}
                className="dashboard-card max-w-full overflow-hidden rounded-2xl"
              >
                <button
                  onClick={() => setExpandedTxn(isExpanded ? null : txn.id)}
                  className="premium-row w-full max-w-full px-4 py-3.5 text-left transition-colors hover:bg-[var(--dashboard-navigating)]/60 sm:px-5 sm:py-4"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${status.bg}`}>
                      <StatusIcon className={`h-[18px] w-[18px] ${status.color}`} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="financial-nums truncate text-[15px] font-semibold text-sidebar-foreground">
                        {txn.amount}
                      </p>
                      <p className="mt-0.5 truncate text-[12.5px] text-sidebar-foreground/50">
                        {txn.chain} · {txn.paymentMethod} · {txn.date}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="financial-nums text-[15px] font-semibold text-sidebar-foreground">{txn.inr}</p>
                      <p className={`mt-0.5 text-[12.5px] font-medium ${status.color}`}>{status.label}</p>
                    </div>
                    <ChevronDown
                      className={`hidden h-4 w-4 shrink-0 text-sidebar-foreground/35 transition-transform duration-200 sm:block ${
                        isExpanded ? "rotate-180" : ""
                      }`}
                    />
                  </div>
                </button>

                <AnimatePresence>
                {isExpanded && (
                  <motion.div
                    initial={prefersReducedMotion ? false : { opacity: 0, height: 0 }}
                    animate={prefersReducedMotion ? undefined : { opacity: 1, height: "auto" }}
                    exit={prefersReducedMotion ? undefined : { opacity: 0, height: 0 }}
                    transition={{ duration: 0.22, ease: "easeOut" }}
                    className="overflow-hidden border-t border-black/5 dark:border-white/5"
                  >
                  <div className="p-4 sm:p-5">
                    <div className="grid min-w-0 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                      <Detail label="Transaction Hash" value={txn.txHash} hash />
                      <Detail label="Network" value={txn.chain} />
                      <Detail label="Payment Type" value={txn.paymentMethod} />
                      <Detail label="Date & Time" value={txn.date} />
                    </div>

                    <div className="mt-4 rounded-xl bg-[var(--dashboard-shell-soft)] p-4 sm:p-5">
                      <p className="mb-4 text-sm font-semibold text-sidebar-foreground">
                        Settlement timeline
                      </p>
                      {txn.status === "refund_support" ? (
                        <div className="flex items-start gap-3 rounded-2xl bg-rose-500/5 p-4 text-sm">
                          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-700" />
                          <div>
                            <p className="font-semibold text-rose-800">
                              Rejected / Refund Support
                            </p>
                            <p className="mt-1 text-rose-700/75">
                              Support is reviewing this order and will assist with refund handling if needed.
                            </p>
                          </div>
                        </div>
                      ) : (
                        <div className="grid min-w-0 gap-3 sm:grid-cols-4">
                          {timelineSteps.map((step, index) => {
                            const isDone = index <= txn.activeStep;
                            const isActive = index === txn.activeStep;
                            return (
                              <div key={step} className="flex gap-3 sm:block">
                                <div
                                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                                    isDone
                                      ? "bg-sidebar-primary text-white"
                                      : "bg-white text-sidebar-foreground/35 shadow-sm dark:bg-white/[0.04]"
                                  }`}
                                >
                                  {index + 1}
                                </div>
                                <div className="sm:mt-2">
                                  <p
                                    className={`text-sm font-semibold ${
                                      isActive
                                        ? "text-sidebar-primary"
                                        : "text-sidebar-foreground"
                                    }`}
                                  >
                                    {step}
                                  </p>
                                  <p className="mt-1 text-xs text-sidebar-foreground/50">
                                    {isDone ? "Updated" : "Pending"}
                                  </p>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                  </motion.div>
                )}
                </AnimatePresence>
              </motion.div>
            );
          })}

          {!loading && filteredTransactions.length === 0 && (
            <DashboardEmptyState
              icon={Filter}
              title="No matching activity"
              description="Try another status, order reference, amount, or payout method."
            />
          )}
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 px-4 py-3.5 lg:px-5 lg:py-4">
      <p className="truncate text-[12.5px] text-sidebar-foreground/50">{label}</p>
      <p className="financial-nums mt-1 truncate text-[18px] font-semibold tracking-[-0.02em] text-sidebar-foreground lg:text-[20px]">{value}</p>
    </div>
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
    <div className="dashboard-compact-card min-w-0 p-3">
      <p className="dashboard-label mb-1">{label}</p>
      <div className="flex min-w-0 items-center gap-2">
        <p
          className={`min-w-0 truncate text-sm text-sidebar-foreground ${
            hash ? "font-mono" : ""
          }`}
        >
          {value}
        </p>
        {hash && <ExternalLink className="h-4 w-4 shrink-0 text-sidebar-primary" />}
      </div>
    </div>
  );
}
