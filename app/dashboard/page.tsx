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
  completed: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100",
  processing: "bg-amber-50 text-amber-700 ring-1 ring-amber-100",
  awaiting: "bg-blue-50 text-blue-700 ring-1 ring-blue-100",
  failed: "bg-red-50 text-red-700 ring-1 ring-red-100",
};

const statusLabels = {
  completed: "Completed",
  processing: "Processing",
  awaiting: "Awaiting Payment",
  failed: "Failed",
};

export default function DashboardPage() {
  const user = useDashboardUser();
  const { rate } = useRate();
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [kycStatus, setKycStatus] = useState<KycStatus>("none");

  useEffect(() => {
    if (!user.id) return;

    let cancelled = false;

    async function load() {
      try {
        const orderRows = await fetchUserOrders(user.id);
        if (!cancelled) {
          setOrders(orderRows);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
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
        change: "",
        icon: TrendingUp,
      },
      {
        name: "Pending Orders",
        value: String(computed.pendingCount),
        change: "",
        icon: Clock,
      },
      {
        name: "Completed",
        value: String(computed.completedCount),
        change: "",
        icon: CheckCircle,
      },
      {
        name: "Current Rate",
        value: `₹${rate.toFixed(2)}`,
        change: "",
        icon: TrendingUp,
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
        status: dashStatus,
        date: formatDate(order.created_at),
        chain: ui.chain,
      };
    });
  }, [orders]);

  const firstName = getFirstName(user.name, user.email);

  return (
    <div className="p-6 lg:p-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl lg:text-3xl font-serif font-semibold text-sidebar-foreground">
            Welcome back, {user.loading ? "..." : firstName}
          </h1>
          <p className="text-sidebar-foreground/60 mt-1">
            Here&apos;s an overview of your account
          </p>
        </div>
        <Link href="/dashboard/create-order">
          <Button className="bg-sidebar-primary hover:bg-sidebar-primary/90 gap-2">
            <PlusCircle className="w-4 h-4" />
            Create Order
          </Button>
        </Link>
      </div>

      {/* Stats Grid */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {stats.map((stat) => (
          <div
            key={stat.name}
            className="dashboard-card rounded-2xl p-6 transition-all hover:-translate-y-0.5"
          >
            <div className="flex items-start justify-between mb-4">
              <div className="w-10 h-10 rounded-xl bg-sidebar-primary/10 flex items-center justify-center ring-1 ring-sidebar-primary/15">
                <stat.icon className="w-5 h-5 text-sidebar-primary" />
              </div>
              {stat.change && (
                <span className="text-xs font-medium text-emerald-700 bg-emerald-50 px-2 py-1 rounded-full ring-1 ring-emerald-100">
                  {stat.change}
                </span>
              )}
            </div>
            <p className="text-2xl font-semibold text-sidebar-foreground">
              {loading ? <Skeleton className="h-8 w-24" /> : stat.value}
            </p>
            <p className="text-sm text-sidebar-foreground/60 mt-1">
              {stat.name}
            </p>
          </div>
        ))}
      </div>

      {user.id && kycStatus !== "approved" && (
        <KycVerificationSection
          userId={user.id}
          compact
          onStatusChange={setKycStatus}
        />
      )}

      {/* Recent Transactions */}
      <div className="dashboard-card rounded-2xl overflow-hidden">
        <div className="flex items-center justify-between p-6 border-b border-sidebar-border">
          <h2 className="text-lg font-semibold text-sidebar-foreground">
            Recent Transactions
          </h2>
          <Link href="/dashboard/transactions">
            <Button
              variant="ghost"
              size="sm"
              className="gap-1 text-sidebar-foreground/70 hover:text-sidebar-foreground"
            >
              View All
              <ArrowRight className="w-4 h-4" />
            </Button>
          </Link>
        </div>

        <div className="divide-y divide-sidebar-border">
          {!loading && recentTransactions.length === 0 && (
            <div className="p-6 text-center text-sm text-sidebar-foreground/60">
              No transactions yet. Create your first order to get started.
            </div>
          )}
          {loading &&
            Array.from({ length: 4 }).map((_, index) => (
              <div
                key={index}
                className="p-4 lg:p-6 flex flex-col sm:flex-row sm:items-center gap-4"
              >
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-5 w-40" />
                  <Skeleton className="h-4 w-56" />
                </div>
                <div className="flex items-center justify-between sm:justify-end gap-4">
                  <Skeleton className="h-5 w-24" />
                  <Skeleton className="h-7 w-20 rounded-full" />
                </div>
              </div>
            ))}
          {recentTransactions.map((txn) => (
            <div
              key={txn.id}
              className="p-4 lg:p-6 flex flex-col sm:flex-row sm:items-center gap-4 hover:bg-white/55 transition-colors"
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <p className="font-medium text-sidebar-foreground">
                    {txn.amount}
                  </p>
                  <span className="text-xs px-2 py-0.5 rounded-full bg-sidebar-accent text-sidebar-foreground/60 ring-1 ring-sidebar-border/70">
                    {txn.chain}
                  </span>
                </div>
                <p className="text-sm text-sidebar-foreground/60 mt-1">
                  {txn.id} • {txn.date}
                </p>
              </div>
              <div className="flex items-center justify-between sm:justify-end gap-4">
                <p className="font-medium text-sidebar-foreground">{txn.inr}</p>
                <span
                  className={`text-xs px-3 py-1 rounded-full ${
                    statusColors[txn.status as keyof typeof statusColors]
                  }`}
                >
                  {statusLabels[txn.status as keyof typeof statusLabels]}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
