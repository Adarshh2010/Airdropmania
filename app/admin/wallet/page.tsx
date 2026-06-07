"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowDownToLine,
  ArrowUpRight,
  CheckCircle2,
  History,
  Loader2,
  RefreshCw,
  Search,
  Wallet,
} from "lucide-react";
import { PageHeader } from "@/components/admin/page-header";
import { StatCard } from "@/components/admin/stat-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createClient } from "@/lib/supabase/client";
import {
  formatWalletDollarBalance,
  formatWalletUsdt,
  walletDepositAssetLabel,
  walletDepositRouteLabel,
  walletTransactionLabel,
} from "@/lib/db/wallet";
import type {
  DepositRequestRow,
  WalletBalanceRow,
  WalletTransactionRow,
} from "@/lib/db/types";
import { cn } from "@/lib/utils";

type ProfileLite = {
  email: string | null;
  full_name: string | null;
  phone?: string | null;
};

type BalanceRow = WalletBalanceRow & {
  profiles: ProfileLite | ProfileLite[] | null;
};

type DepositRow = DepositRequestRow & {
  profiles: ProfileLite | ProfileLite[] | null;
};

type LedgerRow = WalletTransactionRow & {
  profiles: ProfileLite | ProfileLite[] | null;
};

function firstProfile(value: ProfileLite | ProfileLite[] | null): ProfileLite | null {
  return Array.isArray(value) ? value[0] ?? null : value;
}

function profileName(value: ProfileLite | ProfileLite[] | null) {
  const profile = firstProfile(value);
  return profile?.full_name?.trim() || profile?.email?.split("@")[0] || "User";
}

function profileEmail(value: ProfileLite | ProfileLite[] | null) {
  return firstProfile(value)?.email ?? "—";
}

function formatDate(value: string) {
  return new Date(value).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function statusClass(status: string) {
  if (status === "verified") return "bg-emerald-50 text-emerald-700 ring-emerald-100";
  if (status === "rejected") return "bg-rose-50 text-rose-700 ring-rose-100";
  return "bg-amber-50 text-amber-700 ring-amber-100";
}

export default function AdminWalletPage() {
  const [balances, setBalances] = useState<BalanceRow[]>([]);
  const [deposits, setDeposits] = useState<DepositRow[]>([]);
  const [ledger, setLedger] = useState<LedgerRow[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const supabase = createClient();
    setLoading(true);
    setError(null);
    try {
      const [balancesRes, depositsRes, ledgerRes] = await Promise.all([
        supabase
          .from("wallet_balances")
          .select("*, profiles (email, full_name, phone)")
          .order("updated_at", { ascending: false }),
        supabase
          .from("deposit_requests")
          .select("*, profiles (email, full_name, phone)")
          .order("created_at", { ascending: false })
          .limit(80),
        supabase
          .from("wallet_transactions")
          .select("*, profiles (email, full_name, phone)")
          .order("created_at", { ascending: false })
          .limit(120),
      ]);

      if (balancesRes.error) throw balancesRes.error;
      if (depositsRes.error) throw depositsRes.error;
      if (ledgerRes.error) throw ledgerRes.error;

      setBalances((balancesRes.data ?? []) as BalanceRow[]);
      setDeposits((depositsRes.data ?? []) as DepositRow[]);
      setLedger((ledgerRes.data ?? []) as LedgerRow[]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load wallet data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const filteredBalances = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return balances;
    return balances.filter((row) => {
      const haystack = `${row.user_id} ${profileName(row.profiles)} ${profileEmail(row.profiles)}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [balances, search]);

  const filteredDeposits = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return deposits;
    return deposits.filter((row) => {
      const haystack = `${row.user_id} ${row.tx_hash} ${row.network} ${walletDepositRouteLabel(row.network)} ${row.status} ${profileName(row.profiles)} ${profileEmail(row.profiles)}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [deposits, search]);

  const filteredLedger = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return ledger;
    return ledger.filter((row) => {
      const haystack = `${row.user_id} ${row.tx_hash ?? ""} ${row.transaction_type} ${profileName(row.profiles)} ${profileEmail(row.profiles)}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [ledger, search]);

  const totalBalance = balances.reduce((sum, row) => sum + Number(row.available_balance), 0);
  const verifiedDeposits = deposits.filter((row) => row.status === "verified");
  const totalDeposited = verifiedDeposits.reduce((sum, row) => sum + Number(row.amount), 0);
  const usedHashes = new Set(deposits.map((row) => row.tx_hash.toLowerCase())).size;

  return (
    <>
      <PageHeader
        title="Wallet operations"
        description="Monitor user balances, verified deposits, used hashes, and immutable ledger activity."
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
        <StatCard label="Total wallet balance" value={formatWalletDollarBalance(totalBalance)} icon={Wallet} accent="emerald" />
        <StatCard label="Verified deposits" value={formatWalletDollarBalance(totalDeposited)} icon={CheckCircle2} accent="emerald" />
        <StatCard label="Used TX hashes" value={String(usedHashes)} icon={History} />
        <StatCard label="Ledger entries" value={String(ledger.length)} icon={ArrowUpRight} />
      </div>

      <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative max-w-md flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-sidebar-foreground/40" />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search email, user, tx hash..."
            className="h-10 rounded-xl border-sidebar-border/80 bg-white pl-10"
          />
        </div>
      </div>

      {error && (
        <p className="mt-5 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-800 ring-1 ring-rose-100">
          {error}
        </p>
      )}

      <section className="mt-6 overflow-hidden rounded-2xl border border-sidebar-border/80 bg-white shadow-sm">
        <div className="border-b border-sidebar-border/80 px-4 py-4 lg:px-5">
          <p className="font-semibold text-sidebar-foreground">User balances</p>
          <p className="mt-1 text-sm text-sidebar-foreground/55">
            Current available balances by user. Balance changes only through wallet ledger operations.
          </p>
        </div>
        <div className="hidden overflow-x-auto lg:block">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead>
              <tr className="border-b border-sidebar-border/80 bg-[#f7faf7] text-[11px] font-semibold uppercase tracking-[0.1em] text-sidebar-foreground/45">
                <th className="px-4 py-3">User</th>
                <th className="px-4 py-3">Asset</th>
                <th className="px-4 py-3">Balance</th>
                <th className="px-4 py-3">Updated</th>
                <th className="px-4 py-3">User ID</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-4 py-12 text-center">
                    <Loader2 className="mx-auto h-6 w-6 animate-spin text-sidebar-primary" />
                  </td>
                </tr>
              ) : filteredBalances.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-12 text-center text-sidebar-foreground/50">
                    No wallet balances yet
                  </td>
                </tr>
              ) : (
                filteredBalances.map((row) => (
                  <tr key={row.id} className="border-b border-sidebar-border/50 hover:bg-[#f9fbf9]">
                    <td className="px-4 py-3">
                      <p className="font-medium text-sidebar-foreground">{profileName(row.profiles)}</p>
                      <p className="text-xs text-sidebar-foreground/55">{profileEmail(row.profiles)}</p>
                    </td>
                    <td className="px-4 py-3 font-medium">Unified wallet</td>
                    <td className="px-4 py-3 font-semibold text-sidebar-primary">{formatWalletDollarBalance(Number(row.available_balance))}</td>
                    <td className="px-4 py-3 text-xs text-sidebar-foreground/55">{formatDate(row.updated_at)}</td>
                    <td className="px-4 py-3 font-mono text-xs text-sidebar-foreground/45">{row.user_id}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="grid gap-3 p-4 lg:hidden">
          {filteredBalances.map((row) => (
            <div key={row.id} className="rounded-2xl border border-sidebar-border/70 bg-[#fbfcfa] p-4">
              <p className="font-semibold text-sidebar-foreground">{profileName(row.profiles)}</p>
              <p className="text-xs text-sidebar-foreground/55">{profileEmail(row.profiles)}</p>
              <p className="mt-3 text-xl font-semibold text-sidebar-primary">{formatWalletDollarBalance(Number(row.available_balance))}</p>
              <p className="mt-1 text-xs text-sidebar-foreground/45">{formatDate(row.updated_at)}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-6 grid gap-6 xl:grid-cols-[1fr_1.1fr]">
        <div className="overflow-hidden rounded-2xl border border-sidebar-border/80 bg-white shadow-sm">
          <div className="border-b border-sidebar-border/80 px-4 py-4 lg:px-5">
            <p className="font-semibold text-sidebar-foreground">Deposit requests</p>
            <p className="mt-1 text-sm text-sidebar-foreground/55">
              Verified deposits and permanently used transaction hashes.
            </p>
          </div>
          <div className="divide-y divide-sidebar-border/60">
            {loading ? (
              <div className="py-12 text-center">
                <Loader2 className="mx-auto h-6 w-6 animate-spin text-sidebar-primary" />
              </div>
            ) : filteredDeposits.length === 0 ? (
              <p className="px-4 py-12 text-center text-sm text-sidebar-foreground/50">
                No deposits yet
              </p>
            ) : (
              filteredDeposits.slice(0, 20).map((row) => {
                const routeLabel = walletDepositRouteLabel(row.network);
                const isBase = row.network === "base";

                return (
                <div key={row.id} className="p-4">
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <p className="font-semibold text-sidebar-foreground">{profileName(row.profiles)}</p>
                      <p className="text-xs text-sidebar-foreground/55">{profileEmail(row.profiles)}</p>
                    </div>
                    <span className={cn("shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold capitalize ring-1", statusClass(row.status))}>
                      {row.status}
                    </span>
                  </div>
                  <div className="mt-3 grid gap-2 text-sm">
                    <div className="flex justify-between gap-3">
                      <span className="text-sidebar-foreground/55">Amount</span>
                      <span className="font-semibold text-sidebar-primary">{formatWalletUsdt(Number(row.amount))} {walletDepositAssetLabel(row.network)}</span>
                    </div>
                    <div className="flex justify-between gap-3">
                      <span className="text-sidebar-foreground/55">Network</span>
                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5 text-xs font-semibold uppercase ring-1",
                          isBase
                            ? "bg-[#0052ff]/10 text-[#0052ff] ring-[#0052ff]/20"
                            : "bg-sidebar-accent text-sidebar-foreground ring-sidebar-border",
                        )}
                      >
                        {routeLabel}
                      </span>
                    </div>
                    <div className="min-w-0 rounded-xl bg-[#f7faf7] px-3 py-2">
                      <p className="text-[11px] uppercase tracking-[0.1em] text-sidebar-foreground/45">TX hash</p>
                      <p className="truncate font-mono text-xs text-sidebar-foreground">{row.tx_hash}</p>
                    </div>
                    <p className="text-xs text-sidebar-foreground/45">{formatDate(row.created_at)}</p>
                  </div>
                </div>
                );
              })
            )}
          </div>
        </div>

        <div className="overflow-hidden rounded-2xl border border-sidebar-border/80 bg-white shadow-sm">
          <div className="border-b border-sidebar-border/80 px-4 py-4 lg:px-5">
            <p className="font-semibold text-sidebar-foreground">Ledger history</p>
            <p className="mt-1 text-sm text-sidebar-foreground/55">
              Immutable balance movements for deposits, order debits, and refunds.
            </p>
          </div>
          <div className="divide-y divide-sidebar-border/60">
            {loading ? (
              <div className="py-12 text-center">
                <Loader2 className="mx-auto h-6 w-6 animate-spin text-sidebar-primary" />
              </div>
            ) : filteredLedger.length === 0 ? (
              <p className="px-4 py-12 text-center text-sm text-sidebar-foreground/50">
                No ledger entries yet
              </p>
            ) : (
              filteredLedger.slice(0, 32).map((row) => {
                const amount = Number(row.amount);
                const positive = amount > 0;
                const assetLabel = positive ? walletDepositAssetLabel(row.network) : row.asset;
                return (
                  <div key={row.id} className="flex items-start justify-between gap-4 p-4">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className={cn(
                          "flex h-8 w-8 shrink-0 items-center justify-center rounded-full",
                          positive ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600",
                        )}>
                          {positive ? <ArrowDownToLine className="h-4 w-4" /> : <ArrowUpRight className="h-4 w-4" />}
                        </span>
                        <div>
                          <p className="font-semibold text-sidebar-foreground">{walletTransactionLabel(row.transaction_type)}</p>
                          <p className="text-xs text-sidebar-foreground/55">{profileName(row.profiles)} · {formatDate(row.created_at)}</p>
                        </div>
                      </div>
                      {row.tx_hash && (
                        <p className="mt-2 max-w-[420px] truncate font-mono text-xs text-sidebar-foreground/45">
                          {row.tx_hash}
                        </p>
                      )}
                    </div>
                    <span className={cn("shrink-0 font-semibold", positive ? "text-sidebar-primary" : "text-sidebar-foreground")}>
                      {positive ? "+" : "-"}{formatWalletUsdt(Math.abs(amount))} {assetLabel}
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </section>
    </>
  );
}
