"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useDashboardUser } from "@/lib/hooks/use-dashboard-user";
import { fetchUserOrders } from "@/lib/db/order-queries";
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
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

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
    color: "text-amber-700",
    bg: "bg-amber-50 ring-1 ring-amber-100",
  },
  usdt_received: {
    icon: Wallet,
    label: "USDT Received",
    color: "text-blue-700",
    bg: "bg-blue-50 ring-1 ring-blue-100",
  },
  inr_sent: {
    icon: ShieldCheck,
    label: "INR Sent",
    color: "text-emerald-700",
    bg: "bg-emerald-50 ring-1 ring-emerald-100",
  },
  completed: {
    icon: CheckCircle,
    label: "Completed",
    color: "text-emerald-700",
    bg: "bg-emerald-50 ring-1 ring-emerald-100",
  },
  refund_support: {
    icon: XCircle,
    label: "Refund Support",
    color: "text-rose-700",
    bg: "bg-rose-50 ring-1 ring-rose-100",
  },
  rejected: {
    icon: XCircle,
    label: "Rejected",
    color: "text-rose-700",
    bg: "bg-rose-50 ring-1 ring-rose-100",
  },
  expired: {
    icon: XCircle,
    label: "Expired",
    color: "text-slate-700",
    bg: "bg-slate-100 ring-1 ring-slate-200",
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

        <div className="mb-5 grid min-w-0 grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label="Total Transactions" value={String(transactions.length)} />
          <Stat
            label="Under Review"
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
          <Stat label="Total INR Settled" value={totalVolume} />
        </div>

        <div className="mb-5 flex min-w-0 flex-col gap-3 lg:flex-row">
          <div className="relative min-w-0 flex-1">
            <Search className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-sidebar-foreground/35" />
            <Input
              placeholder="Search order, amount, or payout method"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              className="h-12 rounded-2xl border-sidebar-border bg-white pl-12 text-sidebar-foreground shadow-sm dark:bg-white/[0.04]"
            />
          </div>
          <div className="flex max-w-full gap-2 overflow-x-auto pb-1">
            {filters.map((filter) => (
              <Button
                key={filter.id}
                variant={statusFilter === filter.id ? "default" : "outline"}
                size="sm"
                onClick={() => setStatusFilter(filter.id)}
                className={`premium-tap h-11 shrink-0 rounded-xl ${
                  statusFilter === filter.id
                    ? "bg-sidebar-primary text-white shadow-[0_14px_30px_-24px_rgba(12,94,55,0.68)]"
                    : "border-sidebar-border bg-white text-sidebar-foreground/70 hover:bg-sidebar-accent dark:bg-white/[0.04]"
                }`}
              >
                {filter.label}
              </Button>
            ))}
          </div>
        </div>

        <div className="space-y-4">
          {loading && Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="dashboard-card rounded-[1.35rem] p-4">
              <div className="flex items-center gap-3">
                <Skeleton className="h-11 w-11 rounded-2xl" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-32 rounded" />
                  <Skeleton className="h-3 w-44 rounded" />
                </div>
                <Skeleton className="h-8 w-20 rounded-full" />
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
                className="dashboard-card max-w-full overflow-hidden rounded-[1.35rem]"
              >
                <button
                  onClick={() => setExpandedTxn(isExpanded ? null : txn.id)}
                  className="premium-row w-full max-w-full p-4 text-left hover:bg-sidebar-accent/55 dark:hover:bg-white/[0.04] sm:p-5"
                >
                  <div className="flex min-w-0 flex-wrap items-start gap-3 sm:flex-nowrap">
                    <div
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${status.bg}`}
                    >
                      <StatusIcon className={`h-5 w-5 ${status.color}`} />
                    </div>
                    <div className="min-w-0 flex-[1_1_12rem]">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="financial-nums min-w-0 truncate font-semibold text-sidebar-foreground">
                          {txn.amount}
                        </p>
                        <span className="rounded-full bg-sidebar-accent px-2 py-0.5 text-xs font-medium text-sidebar-foreground/60 ring-1 ring-sidebar-border">
                          {txn.chain}
                        </span>
                      </div>
                      <p className="mt-1 truncate text-sm text-sidebar-foreground/55">
                        {txn.id} • {txn.date}
                      </p>
                      <p className="mt-1 truncate text-xs font-medium text-sidebar-primary">
                        {txn.paymentMethod}
                      </p>
                    </div>
                    <div className="ml-14 flex min-w-0 max-w-[calc(100%-3.5rem)] flex-1 flex-wrap items-center justify-between gap-2 text-left sm:ml-0 sm:block sm:max-w-none sm:flex-none sm:shrink-0 sm:text-right">
                      <p className="financial-nums min-w-0 truncate font-semibold text-sidebar-foreground">
                        {txn.inr}
                      </p>
                      <span
                        className={`mt-1 inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${status.bg} ${status.color}`}
                      >
                        {status.label}
                      </span>
                    </div>
                    <ChevronDown
                      className={`mt-2 h-5 w-5 shrink-0 text-sidebar-foreground/35 transition ${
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
                    className="overflow-hidden border-t border-sidebar-border/70 dark:border-white/10"
                  >
                  <div className="p-4 sm:p-5">
                    <div className="grid min-w-0 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                      <Detail label="Transaction Hash" value={txn.txHash} hash />
                      <Detail label="Network" value={txn.chain} />
                      <Detail label="Payment Type" value={txn.paymentMethod} />
                      <Detail label="Date & Time" value={txn.date} />
                    </div>

                    <div className="mt-5 rounded-2xl bg-[var(--dashboard-bg)] p-4 ring-1 ring-[var(--dashboard-chip-border)]">
                      <p className="mb-4 text-sm font-semibold text-sidebar-foreground">
                        Settlement timeline
                      </p>
                      {txn.status === "refund_support" ? (
                        <div className="flex items-start gap-3 rounded-2xl bg-rose-50 p-4 text-sm ring-1 ring-rose-100">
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
                                      : "bg-white text-sidebar-foreground/35 ring-1 ring-slate-200 dark:bg-white/[0.04] dark:ring-white/10"
                                  }`}
                                >
                                  {isDone ? <CheckCircle className="h-4 w-4" /> : index + 1}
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
            <div className="dashboard-card rounded-[1.35rem] px-6 py-12 text-center">
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-sidebar-accent text-sidebar-foreground/45 ring-1 ring-sidebar-border">
                <Filter className="h-7 w-7" />
              </div>
              <p className="font-semibold text-sidebar-foreground">No matching activity</p>
              <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-sidebar-foreground/55">
                Try another status, order reference, amount, or payout method.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="dashboard-compact-card min-w-0 overflow-hidden p-4">
      <p className="dashboard-label">{label}</p>
      <p className="financial-nums mt-1 truncate text-[clamp(1rem,4.5vw,1.25rem)] font-semibold text-sidebar-foreground">{value}</p>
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
