"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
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
  { id: "usdt_received", label: "USDT" },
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
    <div className="min-h-screen w-full max-w-full overflow-x-hidden bg-[var(--dashboard-bg)] p-4 sm:p-6 lg:p-8">
      <div className="mx-auto w-full min-w-0 max-w-6xl">
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
          animate={prefersReducedMotion ? undefined : { opacity: 1, y: 0 }}
          transition={{ duration: 0.24, ease: "easeOut" }}
          className="dashboard-hero-panel mb-6 rounded-[1.75rem] p-5 sm:p-6"
        >
          <h1 className="text-2xl font-semibold tracking-tight text-sidebar-foreground lg:text-3xl">
            Transactions
          </h1>
          <p className="mt-2 text-sm leading-6 text-sidebar-foreground/60">
            Track orders, payouts, and settlement status.
          </p>
        </motion.div>

        <div className="mb-5 grid min-w-0 grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label="Total Transactions" value={String(transactions.length)} />
          <Stat
            label="In Verification"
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
          <Stat label="Total Volume" value={totalVolume} />
        </div>

        <div className="mb-5 flex min-w-0 flex-col gap-3 lg:flex-row">
          <div className="relative min-w-0 flex-1">
            <Search className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-sidebar-foreground/35" />
            <Input
              placeholder="Search transactions or CDM payout mode"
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
                className={`h-11 shrink-0 rounded-xl ${
                  statusFilter === filter.id
                    ? "bg-sidebar-primary text-white"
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
                  className="premium-row w-full max-w-full p-4 text-left hover:bg-emerald-50/35 dark:hover:bg-emerald-400/[0.04] sm:p-5"
                >
                  <div className="flex min-w-0 flex-wrap items-start gap-3 sm:flex-nowrap">
                    <div
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${status.bg}`}
                    >
                      <StatusIcon className={`h-5 w-5 ${status.color}`} />
                    </div>
                    <div className="min-w-0 flex-[1_1_12rem]">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="min-w-0 truncate font-semibold text-sidebar-foreground">
                          {txn.amount}
                        </p>
                        <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700 ring-1 ring-emerald-100">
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
                      <p className="min-w-0 truncate font-semibold text-sidebar-foreground">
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
                    className="overflow-hidden border-t border-emerald-950/10 dark:border-emerald-400/15"
                  >
                  <div className="p-4 sm:p-5">
                    <div className="grid min-w-0 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                      <Detail label="Transaction Hash" value={txn.txHash} hash />
                      <Detail label="Network" value={txn.chain} />
                      <Detail label="Payment Type" value={txn.paymentMethod} />
                      <Detail label="Date & Time" value={txn.date} />
                    </div>

                    <div className="mt-5 rounded-2xl bg-[var(--dashboard-bg)] p-4 ring-1 ring-emerald-950/10">
                      <p className="mb-4 text-sm font-semibold text-sidebar-foreground">
                        Status Timeline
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
                                      : "bg-white text-sidebar-foreground/35 ring-1 ring-slate-200"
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
            <div className="dashboard-card rounded-[1.35rem] py-12 text-center">
              <Filter className="mx-auto mb-4 h-12 w-12 text-sidebar-foreground/30" />
              <p className="text-sidebar-foreground/60">No transactions found</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 overflow-hidden rounded-2xl border border-emerald-950/10 bg-white p-4 shadow-[0_10px_35px_rgba(16,24,40,0.05)]">
      <p className="text-xs text-sidebar-foreground/55">{label}</p>
      <p className="mt-1 truncate text-[clamp(1rem,4.5vw,1.25rem)] font-semibold text-sidebar-foreground">{value}</p>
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
    <div className="min-w-0 rounded-2xl bg-white p-3 ring-1 ring-slate-200">
      <p className="mb-1 text-xs text-sidebar-foreground/55">{label}</p>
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
