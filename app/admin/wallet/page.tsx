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
  Coins,
  Copy,
  ExternalLink,
  ShieldAlert,
  AlertTriangle,
  Lock,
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

interface SweepWalletItem {
  id: string;
  addressId: string;
  user: {
    id: string;
    email: string;
    fullName: string;
  };
  walletAddress: string;
  network: "trc20" | "bep20" | "erc20" | "base" | "sol";
  token: "USDT" | "USDC";
  balance: number;
  nativeBalance: number;
  nativeAsset: string;
  gasFeeEstimate: number;
  isNativeBalanceSufficient: boolean;
  treasuryAddress: string;
  derivationIndex: number;
  lastDeposit: {
    amount: number;
    date: string;
  } | null;
  sweepStatus: "not_started" | "pending" | "completed" | "failed";
  sweepTxHash: string | null;
  sweepError: string | null;
  sweepUpdatedAt: string | null;
}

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

function explorerUrl(network: string, txHash: string) {
  if (network === "trc20") return `https://tronscan.org/#/transaction/${txHash}`;
  if (network === "bep20") return `https://bscscan.com/tx/${txHash}`;
  if (network === "erc20") return `https://etherscan.io/tx/${txHash}`;
  if (network === "base") return `https://basescan.org/tx/${txHash}`;
  if (network === "sol") return `https://solscan.io/tx/${txHash}`;
  return "#";
}

function networkLabel(net: string) {
  if (net === "trc20") return "TRON TRC20";
  if (net === "bep20") return "BSC BEP20";
  if (net === "erc20") return "ETH ERC20";
  if (net === "base") return "Base";
  if (net === "sol") return "Solana";
  return net.toUpperCase();
}

export default function AdminWalletPage() {
  const [activeView, setActiveView] = useState<"balances" | "sweep">("balances");
  const [balances, setBalances] = useState<BalanceRow[]>([]);
  const [deposits, setDeposits] = useState<DepositRow[]>([]);
  const [ledger, setLedger] = useState<LedgerRow[]>([]);
  
  // Sweep states
  const [sweepWallets, setSweepWallets] = useState<SweepWalletItem[]>([]);
  const [loadingSweepWallets, setLoadingSweepWallets] = useState(false);
  const [selectedWallet, setSelectedWallet] = useState<SweepWalletItem | null>(null);
  const [showSweepModal, setShowSweepModal] = useState(false);
  const [executingSweep, setExecutingSweep] = useState(false);
  const [sweepResult, setSweepResult] = useState<{ success: boolean; hash?: string; error?: string } | null>(null);

  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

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

  const loadSweepWallets = useCallback(async () => {
    setLoadingSweepWallets(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/sweep");
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to load sub-wallets.");
      }
      setSweepWallets(data.wallets || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load sub-wallets.");
    } finally {
      setLoadingSweepWallets(false);
    }
  }, []);

  useEffect(() => {
    void load();
    void loadSweepWallets();
  }, [load, loadSweepWallets]);

  const handleCopy = (text: string, id: string) => {
    void navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleSweepClick = (item: SweepWalletItem) => {
    setSelectedWallet(item);
    setSweepResult(null);
    setShowSweepModal(true);
  };

  const handleConfirmSweep = async () => {
    if (!selectedWallet) return;
    setExecutingSweep(true);
    setSweepResult(null);

    try {
      const res = await fetch("/api/admin/sweep/execute", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          network: selectedWallet.network,
          token: selectedWallet.token,
          derivationIndex: selectedWallet.derivationIndex,
          userId: selectedWallet.user.id,
          walletAddress: selectedWallet.walletAddress,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Sweep execution failed.");
      }

      setSweepResult({ success: true, hash: data.txHash });
      // Reload states in background
      void loadSweepWallets();
      void load();
    } catch (err) {
      setSweepResult({
        success: false,
        error: err instanceof Error ? err.message : "Sweep failed.",
      });
    } finally {
      setExecutingSweep(false);
    }
  };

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

  const filteredSweepWallets = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return sweepWallets;
    return sweepWallets.filter((row) => {
      const haystack = `${row.user.email} ${row.user.fullName} ${row.walletAddress} ${row.network}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [sweepWallets, search]);

  const totalBalance = balances.reduce((sum, row) => sum + Number(row.available_balance), 0);
  const verifiedDeposits = deposits.filter((row) => row.status === "verified");
  const totalDeposited = verifiedDeposits.reduce((sum, row) => sum + Number(row.amount), 0);
  const usedHashes = new Set(deposits.map((row) => row.tx_hash.toLowerCase())).size;

  return (
    <>
      <PageHeader
        title="Wallet Operations"
        description="Manage unified customer balances, verify deposit submissions, and securely sweep funds to cold wallets."
        action={
          <Button
            variant="outline"
            onClick={() => {
              void load();
              void loadSweepWallets();
            }}
            disabled={loading || loadingSweepWallets}
            className="rounded-xl border-sidebar-border bg-white"
          >
            <RefreshCw className={cn("mr-2 h-4 w-4", (loading || loadingSweepWallets) && "animate-spin")} />
            Refresh
          </Button>
        }
      />

      {/* Tabs */}
      <div className="mt-4 flex border-b border-sidebar-border/80">
        <button
          onClick={() => setActiveView("balances")}
          className={cn(
            "px-6 py-3 text-sm font-semibold border-b-2 transition-all duration-150",
            activeView === "balances"
              ? "border-sidebar-primary text-sidebar-primary font-bold"
              : "border-transparent text-sidebar-foreground/60 hover:text-sidebar-foreground"
          )}
        >
          Balances & History
        </button>
        <button
          onClick={() => setActiveView("sweep")}
          className={cn(
            "px-6 py-3 text-sm font-semibold border-b-2 transition-all duration-150 flex items-center gap-2",
            activeView === "sweep"
              ? "border-sidebar-primary text-sidebar-primary font-bold"
              : "border-transparent text-sidebar-foreground/60 hover:text-sidebar-foreground"
          )}
        >
          <Lock className="h-3.5 w-3.5" />
          Manual Treasury Sweep
        </button>
      </div>

      <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative max-w-md flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-sidebar-foreground/40" />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={activeView === "sweep" ? "Search email, wallet address, network..." : "Search email, user, tx hash..."}
            className="h-10 rounded-xl border-sidebar-border/80 bg-white pl-10"
          />
        </div>
      </div>

      {error && (
        <p className="mt-5 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-800 ring-1 ring-rose-100">
          {error}
        </p>
      )}

      {activeView === "balances" ? (
        <>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Total wallet balance" value={formatWalletDollarBalance(totalBalance)} icon={Wallet} accent="emerald" />
            <StatCard label="Verified deposits" value={formatWalletDollarBalance(totalDeposited)} icon={CheckCircle2} accent="emerald" />
            <StatCard label="Used TX hashes" value={String(usedHashes)} icon={History} />
            <StatCard label="Ledger entries" value={String(ledger.length)} icon={ArrowUpRight} />
          </div>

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
      ) : (
        /* Manual Sweep view */
        <section className="mt-6 overflow-hidden rounded-2xl border border-sidebar-border/80 bg-white shadow-sm">
          <div className="border-b border-sidebar-border/80 px-4 py-4 lg:px-5 flex justify-between items-center">
            <div>
              <p className="font-semibold text-sidebar-foreground">On-Chain Deposit Sub-Wallets</p>
              <p className="mt-1 text-sm text-sidebar-foreground/55">
                Funded HD wallet addresses. Select user addresses to manually sweep funds to the platform treasury cold wallets.
              </p>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1100px] text-left text-sm">
              <thead>
                <tr className="border-b border-sidebar-border/80 bg-[#f7faf7] text-[11px] font-semibold uppercase tracking-[0.1em] text-sidebar-foreground/45">
                  <th className="px-4 py-3">User</th>
                  <th className="px-4 py-3">Wallet Address</th>
                  <th className="px-4 py-3">Derivation</th>
                  <th className="px-4 py-3">Network & Token</th>
                  <th className="px-4 py-3">On-Chain Balance</th>
                  <th className="px-4 py-3">Native Gas Status</th>
                  <th className="px-4 py-3">Last Deposit</th>
                  <th className="px-4 py-3">Sweep Log</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {loadingSweepWallets ? (
                  <tr>
                    <td colSpan={9} className="px-4 py-16 text-center">
                      <Loader2 className="mx-auto h-6 w-6 animate-spin text-sidebar-primary" />
                    </td>
                  </tr>
                ) : filteredSweepWallets.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="px-4 py-12 text-center text-sidebar-foreground/50">
                      No active sub-wallets found
                    </td>
                  </tr>
                ) : (
                  filteredSweepWallets.map((item) => {
                    const hasFunds = item.balance > 0;
                    return (
                      <tr key={item.id} className={cn("border-b border-sidebar-border/50 hover:bg-[#f9fbf9]", !hasFunds && "opacity-60")}>
                        <td className="px-4 py-3">
                          <p className="font-medium text-sidebar-foreground">{item.user.fullName}</p>
                          <p className="text-xs text-sidebar-foreground/55">{item.user.email}</p>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1.5 font-mono text-xs">
                            <span>{item.walletAddress.slice(0, 6)}...{item.walletAddress.slice(-6)}</span>
                            <button
                              onClick={() => handleCopy(item.walletAddress, item.id)}
                              className="text-sidebar-foreground/40 hover:text-sidebar-primary p-1 rounded transition-colors"
                              title="Copy full address"
                            >
                              <Copy className="h-3 w-3" />
                            </button>
                            {copiedId === item.id && (
                              <span className="text-[10px] text-emerald-600 font-sans">Copied!</span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs text-sidebar-foreground/60">
                          Index <span className="font-semibold text-sidebar-foreground">#{item.derivationIndex}</span>
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={cn(
                              "inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ring-1",
                              item.network === "base"
                                ? "bg-[#0052ff]/10 text-[#0052ff] ring-[#0052ff]/20"
                                : item.network === "bep20"
                                ? "bg-amber-500/10 text-amber-600 ring-amber-500/20"
                                : item.network === "erc20"
                                ? "bg-indigo-500/10 text-indigo-600 ring-indigo-500/20"
                                : item.network === "sol"
                                ? "bg-purple-500/10 text-purple-600 ring-purple-500/20"
                                : "bg-red-500/10 text-red-600 ring-red-500/20"
                            )}
                          >
                            {networkLabel(item.network)}
                          </span>
                          <span className="ml-1.5 text-xs font-medium text-sidebar-foreground/75">
                            {item.token}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-semibold text-sidebar-foreground">
                            {item.balance.toFixed(4)} {item.token}
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-col">
                            <span className="text-xs font-medium text-sidebar-foreground">
                              {item.nativeBalance.toFixed(5)} {item.nativeAsset}
                            </span>
                            {!item.isNativeBalanceSufficient && hasFunds ? (
                              <span className="text-[10px] text-rose-600 flex items-center gap-0.5 mt-0.5">
                                <ShieldAlert className="h-3 w-3 shrink-0" />
                                Gas deficit (needs {item.gasFeeEstimate} {item.nativeAsset})
                              </span>
                            ) : (
                              <span className="text-[10px] text-emerald-600 font-medium">Ready</span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs text-sidebar-foreground/60">
                          {item.lastDeposit ? (
                            <>
                              <p className="font-medium text-sidebar-foreground">{item.lastDeposit.amount} {item.token}</p>
                              <p className="text-[10px]">{formatDate(item.lastDeposit.date)}</p>
                            </>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td className="px-4 py-3">
                          {item.sweepStatus === "completed" && item.sweepTxHash ? (
                            <div className="flex flex-col">
                              <span className="rounded-full px-2 py-0.5 bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 text-[10px] font-semibold w-max">
                                Swept
                              </span>
                              <a
                                href={explorerUrl(item.network, item.sweepTxHash)}
                                target="_blank"
                                rel="noreferrer"
                                className="text-[10px] text-sidebar-primary hover:underline flex items-center gap-0.5 mt-1 font-mono"
                              >
                                {item.sweepTxHash.slice(0, 8)}... <ExternalLink className="h-2.5 w-2.5" />
                              </a>
                            </div>
                          ) : item.sweepStatus === "failed" ? (
                            <div className="flex flex-col max-w-[150px]">
                              <span className="rounded-full px-2 py-0.5 bg-rose-50 text-rose-700 ring-1 ring-rose-200 text-[10px] font-semibold w-max">
                                Failed
                              </span>
                              <span className="text-[10px] text-rose-600 truncate mt-1" title={item.sweepError || ""}>
                                {item.sweepError || "Unknown error"}
                              </span>
                            </div>
                          ) : item.sweepStatus === "pending" ? (
                            <span className="rounded-full px-2 py-0.5 bg-amber-50 text-amber-700 ring-1 ring-amber-200 text-[10px] font-semibold flex items-center gap-1 w-max animate-pulse">
                              <Loader2 className="h-2.5 w-2.5 animate-spin" /> Sweeping
                            </span>
                          ) : (
                            <span className="text-xs text-sidebar-foreground/40 font-medium">Unswept</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <Button
                            size="sm"
                            onClick={() => handleSweepClick(item)}
                            disabled={!hasFunds || item.sweepStatus === "pending" || !item.isNativeBalanceSufficient}
                            className={cn(
                              "h-8 rounded-lg text-xs font-semibold px-3.5",
                              hasFunds && item.isNativeBalanceSufficient
                                ? "bg-sidebar-primary text-sidebar-primary-foreground hover:bg-sidebar-primary/95"
                                : "bg-neutral-100 text-neutral-400 border border-neutral-200"
                            )}
                          >
                            Sweep
                          </Button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Sweep Confirmation Modal */}
      {showSweepModal && selectedWallet && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl animate-in fade-in zoom-in duration-200">
            <div className="flex items-center gap-3 border-b border-neutral-100 pb-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                <Coins className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-neutral-900">Confirm Manual Treasury Sweep</h3>
                <p className="text-xs text-neutral-500">Initiate blockchain transfer of user sub-wallet funds</p>
              </div>
            </div>

            <div className="mt-4 space-y-4">
              {/* Wallet Info Box */}
              <div className="rounded-xl bg-neutral-50 p-4 border border-neutral-100 space-y-2.5 text-sm">
                <div className="flex justify-between">
                  <span className="text-neutral-500">Sender Address</span>
                  <span className="font-mono text-xs font-semibold text-neutral-800">{selectedWallet.walletAddress}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-neutral-500">User Owner</span>
                  <span className="font-semibold text-neutral-800">{selectedWallet.user.fullName} ({selectedWallet.user.email})</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-neutral-500">Network & Token</span>
                  <span className="font-semibold text-neutral-800 uppercase">{networkLabel(selectedWallet.network)} ({selectedWallet.token})</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-neutral-500">Derivation Path Index</span>
                  <span className="font-semibold text-neutral-800">#{selectedWallet.derivationIndex}</span>
                </div>
                <div className="border-t border-neutral-200/60 my-2 pt-2 flex justify-between items-center">
                  <span className="font-semibold text-neutral-900">Amount to Sweep</span>
                  <span className="text-lg font-bold text-sidebar-primary">
                    {selectedWallet.balance.toFixed(4)} {selectedWallet.token}
                  </span>
                </div>
                <div className="flex justify-between text-xs text-neutral-500">
                  <span>Estimated gas fee</span>
                  <span>{selectedWallet.gasFeeEstimate} {selectedWallet.nativeAsset}</span>
                </div>
                <div className="flex justify-between text-xs text-neutral-500">
                  <span>Target Treasury Address</span>
                  <span className="font-mono font-medium text-neutral-700">{selectedWallet.treasuryAddress}</span>
                </div>
              </div>

              {/* Danger / Warning Warning */}
              <div className="rounded-xl border border-rose-100 bg-rose-50/50 p-3 flex gap-2.5">
                <ShieldAlert className="h-5 w-5 text-rose-600 shrink-0 mt-0.5" />
                <div className="text-xs text-rose-800 leading-relaxed">
                  <p className="font-semibold">Security & Safety Information</p>
                  <p className="mt-0.5">
                    This will derive the user's private key in server memory, sign a contract call to transfer <strong>{selectedWallet.balance.toFixed(4)} {selectedWallet.token}</strong> to the platform treasury, and broadcast the transaction. 
                  </p>
                  <p className="mt-1 font-medium">
                    The derived key is securely scrubbed from server RAM immediately after signature creation. This sweep cannot be cancelled once broadcast.
                  </p>
                </div>
              </div>

              {/* Execution Feedback */}
              {executingSweep && (
                <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 flex items-center gap-3">
                  <Loader2 className="h-5 w-5 animate-spin text-amber-600 shrink-0" />
                  <div className="text-xs text-amber-800">
                    <p className="font-bold">Sweeping Operation In Progress...</p>
                    <p className="mt-0.5">Deriving keys in memory, signing, broadcasting, and waiting for blockchain confirmation. This might take up to 45 seconds.</p>
                  </div>
                </div>
              )}

              {sweepResult && (
                <div
                  className={cn(
                    "rounded-xl p-4 border text-xs",
                    sweepResult.success
                      ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                      : "bg-rose-50 border-rose-200 text-rose-800"
                  )}
                >
                  {sweepResult.success ? (
                    <div className="space-y-1.5">
                      <p className="font-bold flex items-center gap-1.5">
                        <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                        Sweep Executed Successfully!
                      </p>
                      <p>Funds successfully swept to the treasury address.</p>
                      {sweepResult.hash && (
                        <a
                          href={explorerUrl(selectedWallet.network, sweepResult.hash)}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 font-mono text-[11px] text-sidebar-primary hover:underline mt-1"
                        >
                          TX: {sweepResult.hash} <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-1">
                      <p className="font-bold flex items-center gap-1.5">
                        <AlertTriangle className="h-4 w-4 text-rose-600" />
                        Sweep Execution Failed
                      </p>
                      <p className="font-mono text-[11px] whitespace-pre-wrap">{sweepResult.error}</p>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="mt-6 flex justify-end gap-3 border-t border-neutral-100 pt-4">
              {!executingSweep && (
                <Button
                  variant="ghost"
                  onClick={() => setShowSweepModal(false)}
                  className="rounded-lg text-xs"
                >
                  {sweepResult ? "Close" : "Cancel"}
                </Button>
              )}
              {!sweepResult && (
                <Button
                  onClick={handleConfirmSweep}
                  disabled={executingSweep}
                  className="rounded-lg text-xs bg-sidebar-primary hover:bg-sidebar-primary/95 text-sidebar-primary-foreground font-semibold flex items-center gap-1.5"
                >
                  {executingSweep ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" /> Sweeping
                    </>
                  ) : (
                    <>
                      <Lock className="h-3.5 w-3.5" /> Sweep Funds
                    </>
                  )}
                </Button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
