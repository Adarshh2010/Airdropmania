"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, Clock, Gift, IndianRupee, Loader2, RefreshCw, X } from "lucide-react";
import { PageHeader } from "@/components/admin/page-header";
import { StatCard } from "@/components/admin/stat-card";
import { Button } from "@/components/ui/button";
import {
  fetchAdminReferralData,
  updateAdminReferralPayout,
  type AdminReferralPayout,
  type AdminReferralStats,
} from "@/lib/db/referrals";
import { formatInr, formatInrCompact } from "@/lib/db/format";
import { cn } from "@/lib/utils";

const actionStyles = {
  approved: "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100",
  rejected: "border-rose-200 bg-rose-50 text-rose-800 hover:bg-rose-100",
  paid: "border-sidebar-primary/20 bg-sidebar-primary/10 text-sidebar-primary hover:bg-sidebar-primary/15",
} as const;

function statusClass(status: string) {
  if (status === "paid") return "bg-emerald-50 text-emerald-700 ring-emerald-100";
  if (status === "rejected") return "bg-rose-50 text-rose-700 ring-rose-100";
  if (status === "approved") return "bg-blue-50 text-blue-700 ring-blue-100";
  return "bg-amber-50 text-amber-700 ring-amber-100";
}

export default function AdminReferralsPage() {
  const [stats, setStats] = useState<AdminReferralStats | null>(null);
  const [payouts, setPayouts] = useState<AdminReferralPayout[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await fetchAdminReferralData();
      setStats(result.stats);
      setPayouts(result.payouts);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load referrals.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const visiblePayouts = useMemo(
    () =>
      [...payouts].sort((a, b) => {
        const rank = { pending: 0, approved: 1, paid: 2, rejected: 3 };
        return rank[a.status] - rank[b.status];
      }),
    [payouts],
  );

  const updateStatus = async (
    requestId: string,
    status: "approved" | "rejected" | "paid",
  ) => {
    setBusyId(requestId);
    setError(null);
    try {
      await updateAdminReferralPayout(requestId, status);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Payout update failed.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <>
      <PageHeader
        title="Referral Rewards"
        description="Review referral reward balances and manually approve or mark payouts paid."
        action={
          <Button
            variant="outline"
            onClick={() => void load()}
            disabled={loading}
            className="rounded-xl border-sidebar-border bg-white"
          >
            <RefreshCw className={cn("mr-2 h-4 w-4", loading && "animate-spin")} />
            Refresh
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total referral users"
          value={loading ? "…" : String(stats?.totalReferralUsers ?? 0)}
          icon={Gift}
        />
        <StatCard
          label="Total rewards"
          value={loading ? "…" : formatInrCompact(stats?.totalRewards ?? 0)}
          icon={IndianRupee}
          accent="emerald"
        />
        <StatCard
          label="Pending payouts"
          value={loading ? "…" : formatInrCompact(stats?.pendingPayouts ?? 0)}
          icon={Clock}
          accent="amber"
        />
        <StatCard
          label="Paid payouts"
          value={loading ? "…" : formatInrCompact(stats?.paidPayouts ?? 0)}
          icon={Check}
          accent="emerald"
        />
      </div>

      {error && (
        <p className="mt-5 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-800 ring-1 ring-rose-100">
          {error}
        </p>
      )}

      <div className="mt-6 overflow-hidden rounded-2xl border border-sidebar-border/80 bg-white shadow-sm">
        <div className="border-b border-sidebar-border/80 px-4 py-4 lg:px-5">
          <p className="font-semibold text-sidebar-foreground">Payout queue</p>
          <p className="mt-1 text-sm text-sidebar-foreground/55">
            Payouts are never automatic. Approve, reject, or mark paid after manual settlement.
          </p>
        </div>

        <div className="hidden overflow-x-auto lg:block">
          <table className="w-full min-w-[980px] text-left text-sm">
            <thead>
              <tr className="border-b border-sidebar-border/80 bg-[#f7faf7] text-[11px] font-semibold uppercase tracking-[0.1em] text-sidebar-foreground/45">
                <th className="px-4 py-3">User</th>
                <th className="px-4 py-3">Amount</th>
                <th className="px-4 py-3">UPI</th>
                <th className="px-4 py-3">Holder</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Created</th>
                <th className="px-4 py-3 min-w-[260px]">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-16 text-center">
                    <Loader2 className="mx-auto h-6 w-6 animate-spin text-sidebar-primary" />
                  </td>
                </tr>
              ) : visiblePayouts.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-16 text-center text-sidebar-foreground/50">
                    No payout requests yet
                  </td>
                </tr>
              ) : (
                visiblePayouts.map((request) => (
                  <tr key={request.id} className="border-b border-sidebar-border/50 hover:bg-[#f9fbf9]">
                    <td className="px-4 py-3">
                      <p className="font-medium text-sidebar-foreground">
                        {request.profiles?.full_name || request.profiles?.email?.split("@")[0] || "User"}
                      </p>
                      <p className="text-xs text-sidebar-foreground/55">
                        {request.profiles?.email ?? "—"}
                      </p>
                    </td>
                    <td className="px-4 py-3 font-semibold text-sidebar-primary">
                      {formatInr(Number(request.amount))}
                    </td>
                    <td className="px-4 py-3">{request.upi_id}</td>
                    <td className="px-4 py-3">{request.account_holder_name}</td>
                    <td className="px-4 py-3">
                      <span className={cn("rounded-full px-2.5 py-1 text-xs font-semibold capitalize ring-1", statusClass(request.status))}>
                        {request.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-sidebar-foreground/55">
                      {new Date(request.created_at).toLocaleString("en-IN")}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-2">
                        {request.status === "pending" && (
                          <>
                            <Button
                              variant="outline"
                              size="sm"
                              disabled={busyId === request.id}
                              onClick={() => void updateStatus(request.id, "approved")}
                              className={cn("h-8 rounded-lg", actionStyles.approved)}
                            >
                              Approve
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              disabled={busyId === request.id}
                              onClick={() => void updateStatus(request.id, "rejected")}
                              className={cn("h-8 rounded-lg", actionStyles.rejected)}
                            >
                              Reject
                            </Button>
                          </>
                        )}
                        {request.status === "approved" && (
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={busyId === request.id}
                            onClick={() => void updateStatus(request.id, "paid")}
                            className={cn("h-8 rounded-lg", actionStyles.paid)}
                          >
                            Mark paid
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="space-y-3 p-4 lg:hidden">
          {loading ? (
            <div className="py-12 text-center">
              <Loader2 className="mx-auto h-6 w-6 animate-spin text-sidebar-primary" />
            </div>
          ) : visiblePayouts.length === 0 ? (
            <p className="py-10 text-center text-sm text-sidebar-foreground/50">
              No payout requests yet
            </p>
          ) : (
            visiblePayouts.map((request) => (
              <div key={request.id} className="rounded-2xl border border-sidebar-border/80 bg-[#fbfcfb] p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-sidebar-foreground">
                      {request.profiles?.full_name || request.profiles?.email?.split("@")[0] || "User"}
                    </p>
                    <p className="truncate text-xs text-sidebar-foreground/55">
                      {request.profiles?.email ?? "—"}
                    </p>
                  </div>
                  <span className={cn("rounded-full px-2.5 py-1 text-xs font-semibold capitalize ring-1", statusClass(request.status))}>
                    {request.status}
                  </span>
                </div>
                <div className="mt-3 grid gap-2 text-sm">
                  <p className="font-semibold text-sidebar-primary">
                    {formatInr(Number(request.amount))}
                  </p>
                  <p className="text-sidebar-foreground/65">UPI: {request.upi_id}</p>
                  <p className="text-sidebar-foreground/65">
                    Holder: {request.account_holder_name}
                  </p>
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  {request.status === "pending" && (
                    <>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={busyId === request.id}
                        onClick={() => void updateStatus(request.id, "approved")}
                        className={cn("h-8 rounded-lg", actionStyles.approved)}
                      >
                        <Check className="mr-1 h-3.5 w-3.5" />
                        Approve
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={busyId === request.id}
                        onClick={() => void updateStatus(request.id, "rejected")}
                        className={cn("h-8 rounded-lg", actionStyles.rejected)}
                      >
                        <X className="mr-1 h-3.5 w-3.5" />
                        Reject
                      </Button>
                    </>
                  )}
                  {request.status === "approved" && (
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={busyId === request.id}
                      onClick={() => void updateStatus(request.id, "paid")}
                      className={cn("h-8 rounded-lg", actionStyles.paid)}
                    >
                      Mark paid
                    </Button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </>
  );
}
