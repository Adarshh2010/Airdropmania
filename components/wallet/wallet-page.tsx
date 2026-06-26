"use client";

import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowDownCircle,
  ArrowRight,
  BadgeCheck,
  Check,
  CheckCircle2,
  Copy,
  History,
  RefreshCw,
  ShieldCheck,
  Wallet,
  Zap,
  AlertCircle,
} from "lucide-react";
import { LazyMotion, domAnimation, m, AnimatePresence, useReducedMotion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { DashboardAlert, DashboardEmptyState } from "@/components/dashboard/premium-states";
import { useRate } from "@/components/rate-provider";
import { fetchWalletDepositConfig } from "@/lib/db/settings";
import {
  fetchWalletOverview,
  fetchUserDepositAddresses,
  formatWalletDollarBalance,
  formatWalletUsdt,
  clearWalletOverviewCache,
  walletDepositAssetLabel,
  walletDepositRouteLabel,
  walletTransactionLabel,
  type WalletDepositNetwork,
  type WalletOverview,
  type UserDepositAddresses,
} from "@/lib/db/wallet";
import type { WalletDepositConfig } from "@/lib/wallet/deposit-config";
import { formatDateTime, truncateHash } from "@/lib/db/format";
import { cn } from "@/lib/utils";
import { QrAddress } from "@/components/wallet/qr-address";

/* ─── Types ──────────────────────────────────────────────────────────── */

type WalletView = "deposit" | "history";

/* ─── Lazy‑loaded Instant Deposit (Connect Wallet) ────────────────── */

const InstantWalletDeposit = dynamic(
  () =>
    import("@/components/wallet/instant-wallet-deposit-dynamic").then(
      (mod) => mod.InstantWalletDepositDynamic,
    ),
  {
    ssr: false,
    loading: () => (
      <div className="h-28 animate-pulse rounded-2xl bg-sidebar-accent/70" />
    ),
  },
);

/* ─── Network Definitions ─────────────────────────────────────────── */

type NetworkCard = {
  id: WalletDepositNetwork;
  label: string;
  asset: string;
  fee: string;
  speed: string;
  logo: string;
  iconClassName: string;
  supportsInstant: boolean;
};

const networks: NetworkCard[] = [
  {
    id: "trc20",
    label: "TRC20",
    asset: "USDT",
    fee: "~$1",
    speed: "~30s",
    logo: "/chains/trc.png",
    iconClassName: "bg-rose-50 text-rose-600 ring-rose-100 dark:bg-rose-400/10 dark:text-rose-200 dark:ring-rose-400/20",
    supportsInstant: false,
  },
  {
    id: "bep20",
    label: "BEP20",
    asset: "USDT",
    fee: "~$0.1",
    speed: "~5s",
    logo: "/chains/bnb.png",
    iconClassName: "bg-amber-50 text-amber-600 ring-amber-100 dark:bg-amber-400/10 dark:text-amber-200 dark:ring-amber-400/20",
    supportsInstant: true,
  },
  {
    id: "erc20",
    label: "ERC20",
    asset: "USDT",
    fee: "~$5",
    speed: "~15s",
    logo: "/chains/eth.svg",
    iconClassName: "bg-slate-50 text-slate-700 ring-slate-100 dark:bg-white/10 dark:text-slate-100 dark:ring-white/10",
    supportsInstant: true,
  },
  {
    id: "sol",
    label: "Solana",
    asset: "USDT",
    fee: "~$0.01",
    speed: "~2s",
    logo: "/chains/sol.svg",
    iconClassName: "bg-cyan-50 text-cyan-700 ring-cyan-100 dark:bg-cyan-400/10 dark:text-cyan-100 dark:ring-cyan-400/20",
    supportsInstant: true,
  },
  {
    id: "base",
    label: "Base",
    asset: "USDC",
    fee: "~$0.01",
    speed: "~2s",
    logo: "/chains/base.svg",
    iconClassName: "bg-[#0052ff]/10 text-[#0052ff] ring-[#0052ff]/15 dark:bg-[#0052ff]/18 dark:text-blue-100 dark:ring-[#0052ff]/30",
    supportsInstant: true,
  },
];

/* ─── Helpers ─────────────────────────────────────────────────────── */

const emptyOverview: WalletOverview = {
  balance: 0,
  transactions: [],
  deposits: [],
};

function formatInr(amount: number) {
  return amount.toLocaleString("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
    minimumFractionDigits: 2,
  });
}

function formatRelativeTime(value: string) {
  const timestamp = new Date(value).getTime();
  if (!Number.isFinite(timestamp)) return formatDateTime(value);

  const elapsed = Math.max(0, Date.now() - timestamp);
  const minute = 60 * 1000;
  const hour = 60 * minute;
  const day = 24 * hour;

  if (elapsed < minute) return "Just now";
  if (elapsed < hour) return `${Math.floor(elapsed / minute)}m ago`;
  if (elapsed < day) return `${Math.floor(elapsed / hour)}h ago`;
  if (elapsed < 7 * day) return `${Math.floor(elapsed / day)}d ago`;

  return formatDateTime(value);
}

function activityTone(type: string, metadata?: Record<string, unknown>) {
  if (type === "deposit") {
    return {
      icon: ArrowDownCircle,
      label: "Deposit",
      className: "bg-emerald-50 text-emerald-700 ring-emerald-100 dark:bg-emerald-400/10 dark:text-emerald-200 dark:ring-emerald-400/20",
    };
  }
  if (type === "order_refund") {
    return {
      icon: RefreshCw,
      label: "Refund",
      className: "bg-sky-50 text-sky-700 ring-sky-100 dark:bg-sky-400/10 dark:text-sky-200 dark:ring-sky-400/20",
    };
  }
  if (type === "admin_adjustment") {
    if (metadata?.source === "referral_claim") {
      return {
        icon: BadgeCheck,
        label: "Referral Reward",
        className: "bg-emerald-50 text-emerald-700 ring-emerald-100 dark:bg-emerald-400/10 dark:text-emerald-200 dark:ring-emerald-400/20",
      };
    }
    return {
      icon: BadgeCheck,
      label: "Adjustment",
      className: "bg-amber-50 text-amber-700 ring-amber-100 dark:bg-amber-400/10 dark:text-amber-200 dark:ring-amber-400/20",
    };
  }
  return {
    icon: Wallet,
    label: "Order",
    className: "bg-slate-50 text-slate-700 ring-slate-100 dark:bg-white/10 dark:text-slate-200 dark:ring-white/10",
  };
}

/* ─── Main Component ──────────────────────────────────────────────── */

export function WalletPage() {
  const { rate, loading: rateLoading } = useRate();
  const prefersReducedMotion = useReducedMotion();
  const [overview, setOverview] = useState<WalletOverview>(emptyOverview);
  const [depositConfig, setDepositConfig] = useState<WalletDepositConfig | null>(null);
  const [userAddresses, setUserAddresses] = useState<UserDepositAddresses | null>(null);
  const [network, setNetwork] = useState<WalletDepositNetwork | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [activeView, setActiveView] = useState<WalletView>("deposit");
  const [showInstant, setShowInstant] = useState(false);
  const copyTimeoutRef = useRef<number | null>(null);
  const pollRef = useRef<number | null>(null);
  const networkScrollRef = useRef<HTMLDivElement | null>(null);

  const activeNetwork = useMemo(
    () => networks.find((item) => item.id === network) ?? networks[0],
    [network],
  );

  // Use user's HD-derived address if available, fall back to platform config
  const activeAddress = network
    ? userAddresses?.[network]?.address ?? depositConfig?.[network]?.address ?? ""
    : "";

  const inrEquivalent = overview.balance * rate;
  const isUserAddress = Boolean(network && userAddresses?.[network]);

  /* ── Data loading ─────────────────────────────────────────────── */

  const load = useCallback(async (options?: { force?: boolean }) => {
    setLoading(true);
    setError(null);
    try {
      const [config, wallet, addresses] = await Promise.all([
        fetchWalletDepositConfig(),
        fetchWalletOverview(options),
        fetchUserDepositAddresses(options),
      ]);
      setDepositConfig(config);
      setOverview(wallet);
      if (addresses) setUserAddresses(addresses);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load wallet.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();

    // Auto-poll balance every 12 seconds
    pollRef.current = window.setInterval(() => {
      fetchWalletOverview({ force: true })
        .then((wallet) => setOverview(wallet))
        .catch(() => {});
    }, 12_000);

    return () => {
      if (pollRef.current) window.clearInterval(pollRef.current);
    };
  }, [load]);

  useEffect(() => {
    return () => {
      if (copyTimeoutRef.current) window.clearTimeout(copyTimeoutRef.current);
    };
  }, []);

  /* ── Actions ──────────────────────────────────────────────────── */

  async function copyAddress() {
    if (!activeAddress) return;
    await navigator.clipboard.writeText(activeAddress);
    setCopied(true);
    if (copyTimeoutRef.current) window.clearTimeout(copyTimeoutRef.current);
    copyTimeoutRef.current = window.setTimeout(() => setCopied(false), 2200);
  }

  function selectNetwork(id: WalletDepositNetwork) {
    setNetwork(id);
    setShowInstant(false);
    setMessage(null);
    setError(null);
  }

  /* ── Render ───────────────────────────────────────────────────── */

  const motionProps = prefersReducedMotion
    ? {}
    : {
        initial: { opacity: 0, y: 8 } as const,
        animate: { opacity: 1, y: 0 } as const,
        transition: { duration: 0.22, ease: [0.22, 1, 0.36, 1] as [number, number, number, number] },
      };

  return (
    <LazyMotion features={domAnimation}>
      <div className="dashboard-page">
        <div className="dashboard-page-inner dashboard-page-inner-wide space-y-3 sm:space-y-4">

          {/* ══════════════════════════════════════════════════════
              BALANCE CARD
              ══════════════════════════════════════════════════════ */}
          <m.section
            {...motionProps}
            className="relative overflow-hidden rounded-2xl border border-sidebar-border/60 bg-white/80 p-4 shadow-sm dark:border-emerald-400/12 dark:bg-white/[0.035] sm:rounded-3xl sm:p-5"
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-sidebar-primary ring-1 ring-emerald-100 dark:bg-emerald-400/10 dark:text-emerald-200 dark:ring-emerald-400/20">
                  <Wallet className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-widest text-sidebar-foreground/40">
                    Available Balance
                  </p>
                  {loading ? (
                    <Skeleton className="mt-1 h-7 w-36 rounded-xl" />
                  ) : (
                    <div className="mt-0.5 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                      <p className="financial-nums text-2xl font-bold leading-none text-sidebar-foreground sm:text-3xl">
                        {formatWalletDollarBalance(overview.balance)}
                      </p>
                      <p className="financial-nums text-xs font-medium text-sidebar-foreground/40">
                        {rateLoading ? "…" : formatInr(inrEquivalent)}
                      </p>
                    </div>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 sm:w-[260px]">
                <button
                  type="button"
                  onClick={() => setActiveView("deposit")}
                  className="premium-tap flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-sidebar-primary px-4 text-sm font-semibold text-white shadow-sm"
                >
                  <ArrowDownCircle className="h-4 w-4" />
                  Deposit
                </button>
                <Link
                  href="/create-order"
                  prefetch={false}
                  className="premium-tap flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-sidebar-border bg-white/70 px-4 text-sm font-semibold text-sidebar-foreground/65 shadow-sm dark:border-white/10 dark:bg-white/[0.04]"
                >
                  Withdraw
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </m.section>

          {/* ══════════════════════════════════════════════════════
              TAB BAR — Deposit / History
              ══════════════════════════════════════════════════════ */}
          <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-sidebar-border/60 bg-white/70 p-1 shadow-sm dark:border-white/8 dark:bg-white/[0.03]">
            {(
              [
                { id: "deposit" as const, label: "Deposit", icon: ArrowDownCircle },
                { id: "history" as const, label: "History", icon: History },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeView === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveView(tab.id)}
                  className={cn(
                    "premium-tap relative flex min-h-[44px] items-center justify-center gap-2 rounded-lg text-sm font-semibold transition-colors duration-150",
                    active
                      ? "bg-sidebar-primary text-white shadow-sm"
                      : "text-sidebar-foreground/50 hover:text-sidebar-foreground/70",
                  )}
                >
                  <Icon className="h-4 w-4" />
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* ══════════════════════════════════════════════════════
              MAIN CONTENT AREA
              ══════════════════════════════════════════════════════ */}
          <AnimatePresence mode="wait" initial={false}>
            {activeView === "deposit" ? (
              <m.div
                key="deposit"
                initial={prefersReducedMotion ? false : { opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={prefersReducedMotion ? undefined : { opacity: 0 }}
                transition={{ duration: 0.15 }}
              >
                {/* ── Network Selector ─────────────────────────── */}
                <section className="rounded-2xl border border-sidebar-border/60 bg-white/80 p-3 shadow-sm dark:border-white/8 dark:bg-white/[0.03] sm:rounded-3xl sm:p-4">
                  <p className="mb-2.5 px-1 text-xs font-semibold uppercase tracking-widest text-sidebar-foreground/40">
                    Select Network
                  </p>
                  <div
                    ref={networkScrollRef}
                    className="flex gap-2 overflow-x-auto pb-1 scrollbar-none sm:grid sm:grid-cols-5 sm:overflow-visible"
                    style={{ WebkitOverflowScrolling: "touch" }}
                  >
                    {networks.map((item) => {
                      const selected = network === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => selectNetwork(item.id)}
                          className={cn(
                            "premium-tap relative flex shrink-0 items-center gap-2.5 rounded-xl px-3 py-2.5 text-left transition-colors duration-150 sm:px-3 sm:py-3",
                            selected
                              ? "bg-sidebar-primary/[0.07] ring-1 ring-sidebar-primary/25 dark:bg-emerald-400/10 dark:ring-emerald-400/20"
                              : "hover:bg-sidebar-accent/60 dark:hover:bg-white/[0.04]",
                          )}
                        >
                          <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ring-1", item.iconClassName)}>
                            <Image
                              src={item.logo}
                              alt={item.label}
                              width={22}
                              height={22}
                              className="h-[22px] w-[22px] object-contain"
                            />
                          </span>
                          <span className="min-w-0">
                            <span className={cn("block text-sm font-semibold", selected ? "text-sidebar-foreground" : "text-sidebar-foreground/70")}>
                              {item.label}
                            </span>
                            <span className="mt-0.5 block text-[11px] text-sidebar-foreground/45">
                              {item.asset} · {item.fee}
                            </span>
                          </span>
                          {selected && (
                            <CheckCircle2 className="ml-auto h-4 w-4 shrink-0 text-sidebar-primary dark:text-emerald-300" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </section>

                {/* ── Deposit Card (shown when network selected) ── */}
                <AnimatePresence mode="wait">
                  {network && (
                    <m.section
                      key={`deposit-${network}`}
                      initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={prefersReducedMotion ? undefined : { opacity: 0, y: -6 }}
                      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                      className="mt-3 rounded-2xl border border-sidebar-border/60 bg-white/85 p-4 shadow-sm dark:border-white/8 dark:bg-white/[0.03] sm:mt-4 sm:rounded-3xl sm:p-5"
                    >
                      {/* Header */}
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <p className="text-xs font-semibold uppercase tracking-widest text-sidebar-primary">
                            Your {activeNetwork.label} Wallet
                          </p>
                          <h2 className="mt-1 text-lg font-bold text-sidebar-foreground sm:text-xl">
                            Deposit {activeNetwork.asset}
                          </h2>
                        </div>
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700 ring-1 ring-emerald-100 dark:bg-emerald-400/10 dark:text-emerald-200 dark:ring-emerald-400/20">
                          <Image src={activeNetwork.logo} alt="" width={14} height={14} className="h-3.5 w-3.5 object-contain" />
                          {walletDepositRouteLabel(network)}
                        </span>
                      </div>

                      {/* QR + Address */}
                      <div className="mt-5 flex flex-col items-center gap-5 lg:flex-row lg:items-start">
                        {/* QR Code */}
                        <div className="relative shrink-0">
                          <div className="rounded-2xl bg-white p-2 shadow-md ring-1 ring-black/5 dark:bg-white dark:shadow-lg dark:ring-black/10">
                            <QrAddress
                              address={activeAddress}
                              size={180}
                              logo={activeNetwork.logo}
                              className="rounded-xl"
                            />
                          </div>
                        </div>

                        {/* Address + Info */}
                        <div className="w-full min-w-0 space-y-3.5">
                          {/* Unique badge */}
                          {isUserAddress && (
                            <div className="flex items-center gap-2 rounded-xl bg-emerald-50/80 px-3 py-2 ring-1 ring-emerald-100 dark:bg-emerald-400/8 dark:ring-emerald-400/15">
                              <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-300" />
                              <p className="text-xs font-semibold text-emerald-800 dark:text-emerald-200">
                                This address is unique to your account — deposits are credited automatically
                              </p>
                            </div>
                          )}

                          {/* Address display */}
                          <div>
                            <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-widest text-sidebar-foreground/40">
                              Deposit Address
                            </p>
                            <div className="rounded-xl border border-sidebar-border/60 bg-sidebar-accent/30 p-3 dark:border-white/8 dark:bg-white/[0.03]">
                              <p className="break-all font-mono text-[13px] font-medium leading-relaxed text-sidebar-foreground/85 sm:text-sm">
                                {activeAddress || "Loading…"}
                              </p>
                            </div>
                          </div>

                          {/* Copy button — large, full-width on mobile */}
                          <button
                            type="button"
                            onClick={copyAddress}
                            disabled={!activeAddress}
                            className={cn(
                              "premium-tap flex w-full min-h-[48px] items-center justify-center gap-2.5 rounded-xl text-sm font-semibold transition-all duration-200 disabled:opacity-40",
                              copied
                                ? "bg-emerald-600 text-white shadow-sm"
                                : "bg-sidebar-primary/[0.08] text-sidebar-primary ring-1 ring-sidebar-primary/15 hover:bg-sidebar-primary/[0.12] dark:bg-emerald-400/10 dark:text-emerald-200 dark:ring-emerald-400/20",
                            )}
                          >
                            {copied ? (
                              <>
                                <Check className="h-4.5 w-4.5" />
                                Copied!
                              </>
                            ) : (
                              <>
                                <Copy className="h-4.5 w-4.5" />
                                Copy Address
                              </>
                            )}
                          </button>

                          {/* Warning */}
                          <div className="flex items-start gap-2.5 rounded-xl bg-amber-50/70 px-3 py-2.5 text-xs text-amber-900 ring-1 ring-amber-200/60 dark:bg-amber-400/8 dark:text-amber-100 dark:ring-amber-400/15">
                            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-300" />
                            <p className="leading-relaxed">
                              Send only <strong>{activeNetwork.asset}</strong> on <strong>{walletDepositRouteLabel(network)}</strong>. Sending other tokens may result in permanent loss.
                            </p>
                          </div>

                          {/* Live status */}
                          <div className="flex items-center gap-2.5 rounded-xl bg-emerald-50/60 px-3 py-2.5 ring-1 ring-emerald-100/60 dark:bg-emerald-400/6 dark:ring-emerald-400/12">
                            <span className="relative flex h-2.5 w-2.5 shrink-0">
                              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-60" />
                              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" />
                            </span>
                            <p className="text-xs font-medium text-emerald-800 dark:text-emerald-200">
                              Listening for deposits — balance updates automatically
                            </p>
                          </div>

                          {/* How it works — compact */}
                          <div className="grid grid-cols-3 gap-2 rounded-xl border border-sidebar-border/50 bg-white/50 p-2.5 dark:border-white/6 dark:bg-white/[0.02]">
                            {[
                              { icon: ArrowDownCircle, title: "Send", sub: "To your address" },
                              { icon: Zap, title: "Detect", sub: "Auto-verified" },
                              { icon: CheckCircle2, title: "Done", sub: "Balance updated" },
                            ].map((step) => {
                              const StepIcon = step.icon;
                              return (
                                <div key={step.title} className="text-center">
                                  <span className="mx-auto flex h-7 w-7 items-center justify-center rounded-full bg-sidebar-primary/10 text-sidebar-primary dark:bg-emerald-400/15 dark:text-emerald-300">
                                    <StepIcon className="h-3.5 w-3.5" />
                                  </span>
                                  <p className="mt-1 text-[11px] font-semibold text-sidebar-foreground/75">{step.title}</p>
                                  <p className="text-[10px] text-sidebar-foreground/40 hidden sm:block">{step.sub}</p>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      </div>

                      {/* ── OR: Instant Deposit ─────────────────────── */}
                      {activeNetwork.supportsInstant && (
                        <div className="mt-5">
                          {!showInstant ? (
                            <div className="relative">
                              <div className="absolute inset-0 flex items-center" aria-hidden>
                                <div className="w-full border-t border-sidebar-border/40 dark:border-white/6" />
                              </div>
                              <div className="relative flex justify-center">
                                <button
                                  type="button"
                                  onClick={() => setShowInstant(true)}
                                  className="premium-tap inline-flex items-center gap-2 rounded-full border border-sidebar-border/50 bg-white px-4 py-2 text-xs font-semibold text-sidebar-foreground/60 shadow-sm transition-colors hover:text-sidebar-primary dark:border-white/10 dark:bg-[var(--dashboard-panel-bg)]"
                                >
                                  <Zap className="h-3.5 w-3.5" />
                                  Or connect wallet to deposit instantly
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className="rounded-2xl border border-sidebar-border/50 bg-sidebar-accent/20 p-3 dark:border-white/8 dark:bg-white/[0.02] sm:p-4">
                              <div className="mb-3 flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                  <Zap className="h-4 w-4 text-sidebar-primary dark:text-emerald-300" />
                                  <p className="text-sm font-semibold text-sidebar-foreground">Instant Deposit</p>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => setShowInstant(false)}
                                  className="premium-tap rounded-full px-2.5 py-1 text-[11px] font-semibold text-sidebar-foreground/50 hover:text-sidebar-foreground"
                                >
                                  Close
                                </button>
                              </div>
                              <InstantWalletDeposit
                                network={network}
                                onVerified={async (amount) => {
                                  setMessage(
                                    amount > 0
                                      ? `${formatWalletUsdt(amount)} ${walletDepositAssetLabel(network)} credited.`
                                      : "Deposit already credited.",
                                  );
                                  clearWalletOverviewCache();
                                  await load({ force: true });
                                }}
                              />
                            </div>
                          )}
                        </div>
                      )}

                      {/* Success / Error messages */}
                      {message && (
                        <div className="mt-4">
                          <DashboardAlert tone="success" title={message} />
                        </div>
                      )}
                      {error && (
                        <div className="mt-4">
                          <DashboardAlert title={error} />
                        </div>
                      )}
                    </m.section>
                  )}
                </AnimatePresence>

                {/* Prompt to select network */}
                {!network && !loading && (
                  <div className="mt-3 flex flex-col items-center justify-center rounded-2xl border border-dashed border-sidebar-border/40 bg-sidebar-accent/20 p-8 text-center dark:border-white/6 dark:bg-white/[0.015]">
                    <ArrowDownCircle className="h-8 w-8 text-sidebar-foreground/20" />
                    <p className="mt-3 text-sm font-medium text-sidebar-foreground/45">
                      Select a network above to get your deposit address
                    </p>
                  </div>
                )}
              </m.div>
            ) : (
              /* ══════════════════════════════════════════════════
                 HISTORY VIEW
                 ══════════════════════════════════════════════════ */
              <m.section
                key="history"
                initial={prefersReducedMotion ? false : { opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={prefersReducedMotion ? undefined : { opacity: 0 }}
                transition={{ duration: 0.15 }}
                className="rounded-2xl border border-sidebar-border/60 bg-white/80 p-4 shadow-sm dark:border-white/8 dark:bg-white/[0.03] sm:rounded-3xl sm:p-5"
              >
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-widest text-sidebar-primary">
                      Activity
                    </p>
                    <h2 className="mt-1 text-lg font-bold text-sidebar-foreground sm:text-xl">
                      Transaction History
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => void load({ force: true })}
                    className="premium-tap inline-flex items-center gap-1.5 rounded-full border border-sidebar-border/50 bg-white/70 px-3 py-2 text-xs font-semibold text-sidebar-foreground/55 transition-colors hover:text-sidebar-foreground dark:border-white/8 dark:bg-white/5"
                  >
                    <RefreshCw className="h-3 w-3" />
                    Refresh
                  </button>
                </div>

                <div className="mt-4">
                  {loading ? (
                    <div className="grid gap-2.5">
                      {Array.from({ length: 3 }).map((_, i) => (
                        <Skeleton key={i} className="h-20 rounded-2xl" />
                      ))}
                    </div>
                  ) : overview.transactions.length ? (
                    <div className="grid gap-2.5" style={{ contentVisibility: "auto" }}>
                      {overview.transactions.map((entry) => {
                        const meta = activityTone(entry.transaction_type, entry.metadata);
                        const Icon = meta.icon;
                        const positive = Number(entry.amount) > 0;
                        const transactionLabel =
                          entry.transaction_type === "admin_adjustment" &&
                          entry.metadata?.source === "referral_claim"
                            ? "Referral claim"
                            : walletTransactionLabel(entry.transaction_type);
                        const routeLabel =
                          entry.transaction_type === "deposit" && entry.network
                            ? walletDepositRouteLabel(entry.network)
                            : null;
                        return (
                          <div
                            key={entry.id}
                            className="rounded-2xl border border-sidebar-border/50 bg-white/70 p-3.5 transition-colors dark:border-white/6 dark:bg-white/[0.02] sm:p-4"
                          >
                            <div className="flex items-start gap-3">
                              <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ring-1", meta.className)}>
                                <Icon className="h-4 w-4" />
                              </span>
                              <div className="min-w-0 flex-1">
                                <div className="flex items-start justify-between gap-2">
                                  <div className="min-w-0">
                                    <p className="text-sm font-semibold text-sidebar-foreground">{meta.label}</p>
                                    <p className="mt-0.5 text-[11px] text-sidebar-foreground/45">
                                      {transactionLabel}
                                      {entry.tx_hash ? ` · ${truncateHash(entry.tx_hash)}` : ""}
                                    </p>
                                  </div>
                                  <p
                                    className={cn(
                                      "financial-nums shrink-0 text-sm font-bold",
                                      positive ? "text-emerald-700 dark:text-emerald-200" : "text-sidebar-foreground",
                                    )}
                                  >
                                    {positive ? "+" : ""}
                                    {formatWalletUsdt(Number(entry.amount))}
                                  </p>
                                </div>
                                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-1.5 border-t border-sidebar-border/40 pt-2.5 dark:border-white/5">
                                  <span className="text-[11px] font-medium text-sidebar-foreground/40">
                                    {formatRelativeTime(entry.created_at)}
                                  </span>
                                  <div className="flex items-center gap-1.5">
                                    {routeLabel && (
                                      <span className="rounded-full bg-sidebar-accent/80 px-2 py-0.5 text-[10px] font-bold uppercase text-sidebar-foreground/50 ring-1 ring-sidebar-border/40 dark:bg-white/5 dark:ring-white/8">
                                        {routeLabel}
                                      </span>
                                    )}
                                    <span className="financial-nums text-[11px] text-sidebar-foreground/35">
                                      Bal: {formatWalletDollarBalance(Number(entry.balance_after))}
                                    </span>
                                  </div>
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <DashboardEmptyState
                      icon={ShieldCheck}
                      title="No activity yet"
                      description="Your deposits and transactions will appear here."
                    />
                  )}
                </div>
              </m.section>
            )}
          </AnimatePresence>
        </div>

        {/* ── Copied Toast ──────────────────────────────────────── */}
        <div
          aria-live="polite"
          className={cn(
            "pointer-events-none fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-full bg-sidebar-foreground px-4 py-2.5 text-sm font-semibold text-background shadow-2xl transition-all duration-200",
            copied ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0",
          )}
        >
          ✓ Address copied
        </div>
      </div>
    </LazyMotion>
  );
}
