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
  refreshWalletBalances,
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

const tabContentVariants = {
  enter: (dir: number) => ({
    x: dir > 0 ? 16 : -16,
    opacity: 0,
  }),
  center: {
    x: 0,
    opacity: 1,
    transition: {
      duration: 0.22,
      ease: [0.22, 1, 0.36, 1] as const,
    },
  },
  exit: (dir: number) => ({
    x: dir > 0 ? -16 : 16,
    opacity: 0,
    transition: {
      duration: 0.16,
      ease: [0.22, 1, 0.36, 1] as const,
    },
  }),
};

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
  maintenance?: boolean;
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

const manualDepositDisabledNetworks = new Set<WalletDepositNetwork>(["erc20", "sol"]);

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
  const [refreshing, setRefreshing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [scanNotice, setScanNotice] = useState<string | null>(null);
  const [activeView, setActiveView] = useState<WalletView>("deposit");
  const [viewDir, setViewDir] = useState(0);
  const [depositMode, setDepositMode] = useState<"instant" | "direct">("instant");
  const copyTimeoutRef = useRef<number | null>(null);
  const initialScanStartedRef = useRef(false);
  const refreshInFlightRef = useRef(false);
  const networkScrollRef = useRef<HTMLDivElement | null>(null);

  const activeNetwork = useMemo(
    () => networks.find((item) => item.id === network) ?? networks[0],
    [network],
  );
  const manualDepositDisabled = Boolean(network && manualDepositDisabledNetworks.has(network));

  // Use user's HD-derived address if available, fall back to platform config
  const activeAddress = network
    ? userAddresses?.[network]?.address ?? depositConfig?.[network]?.address ?? ""
    : "";

  const inrEquivalent = overview.balance * rate;
  const isUserAddress = Boolean(network && userAddresses?.[network]);
  const scanning = refreshing;

  /* ── Data loading ─────────────────────────────────────────────── */

  const load = useCallback(async (options?: { force?: boolean; reason?: string; startedAt?: number }) => {
    const startedAt = options?.startedAt ?? performance.now();
    const dbStartedAt = performance.now();
    setLoading(true);
    setError(null);
    try {
      const [config, addresses, wallet] = await Promise.all([
        fetchWalletDepositConfig(),
        fetchUserDepositAddresses(options),
        fetchWalletOverview(options),
      ]);
      const dbFetchMs = Math.round(performance.now() - dbStartedAt);
      setDepositConfig(config);
      setOverview(wallet);
      if (addresses) setUserAddresses(addresses);
      window.requestAnimationFrame(() => {
        console.info("[wallet-page] database render complete", {
          reason: options?.reason ?? "wallet-load",
          dbFetchMs,
          totalRenderMs: Math.round(performance.now() - startedAt),
        });
      });
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load wallet.");
      return false;
    } finally {
      setLoading(false);
    }
  }, []);

  const triggerRefresh = useCallback(async (options?: { background?: boolean }) => {
    if (refreshInFlightRef.current) return;
    refreshInFlightRef.current = true;
    setRefreshing(true);
    if (!options?.background) {
      setError(null);
      setMessage(null);
      setScanNotice(null);
    }
    const scanStartedAt = performance.now();
    try {
      const result = await refreshWalletBalances();
      console.info("[wallet-page] blockchain scan complete", {
        background: Boolean(options?.background),
        scanDurationMs: Math.round(performance.now() - scanStartedAt),
        depositsFound: result.depositsFound,
        scannedNetworks: result.scannedNetworks,
        networkErrors: result.networkErrors.map((item) => ({
          network: item.network,
          error: item.error,
        })),
      });

      if (result.depositsFound > 0 || !options?.background) {
        setOverview((prev) => ({ ...prev, balance: result.balance }));
        const wallet = await fetchWalletOverview({ force: true });
        setOverview(wallet);
      }

      if (result.depositsFound > 0) {
        setMessage(
          `${result.depositsFound} new deposit${result.depositsFound > 1 ? "s" : ""} detected and credited.`,
        );
      }

      if (result.errors && result.errors.length > 0) {
        console.warn("Wallet network scan warnings:", result.errors);
        if (!options?.background && result.depositsFound === 0) {
          setScanNotice("Network confirmation is taking a little longer. Use refresh again in a moment.");
        }
      }
    } catch (err) {
      console.error("Refresh balances failed:", err);
      if (!options?.background) {
        setError("Could not refresh right now. Your deposit is safe; try again in a moment.");
      }
    } finally {
      refreshInFlightRef.current = false;
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (initialScanStartedRef.current) return;
    initialScanStartedRef.current = true;
    let cancelled = false;
    const startedAt = performance.now();
    void load({ force: true, reason: "initial-wallet-load", startedAt }).then((loaded) => {
      if (!cancelled && loaded) void triggerRefresh({ background: true });
    });

    return () => {
      cancelled = true;
    };
  }, [load, triggerRefresh]);

  // Polling for direct deposits every 15 seconds
  useEffect(() => {
    if (activeView !== "deposit" || depositMode !== "direct") return;
    
    const intervalId = window.setInterval(() => {
      void triggerRefresh({ background: true });
    }, 15000);
    
    return () => window.clearInterval(intervalId);
  }, [activeView, depositMode, triggerRefresh]);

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
    const item = networks.find((n) => n.id === id);
    if (item?.maintenance) return;
    setNetwork(id);
    if (item?.supportsInstant) {
      setDepositMode("instant");
    } else {
      setDepositMode("direct");
    }
    setMessage(null);
    setError(null);
    setScanNotice(null);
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
        <div className="dashboard-page-inner dashboard-page-inner-wide space-y-3.5 sm:space-y-5">

          {/* ══════════════════════════════════════════════════════
              BALANCE CARD (Apple style, rounded-3xl, shadow, borderless look)
              ══════════════════════════════════════════════════════ */}
          <m.section
            {...motionProps}
            className="relative overflow-hidden rounded-[28px] bg-white dark:bg-[#0c1219]/60 shadow-[0_8px_30px_rgb(0,0,0,0.015)] dark:shadow-none p-5 sm:p-6 border border-neutral-100 dark:border-white/[0.02] backdrop-blur-xl"
          >
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-500/10 text-sidebar-primary ring-1 ring-emerald-500/10 dark:bg-emerald-400/10 dark:text-emerald-200">
                  <Wallet className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-[10px] font-bold uppercase tracking-widest text-sidebar-foreground/40">
                      Available Balance
                    </p>
                    <button
                      type="button"
                      onClick={() => void triggerRefresh()}
                      disabled={scanning}
                      className="text-sidebar-foreground/40 hover:text-sidebar-foreground/75 disabled:opacity-50 transition-colors p-1 rounded hover:bg-neutral-100 dark:hover:bg-white/5"
                      title="Refresh balances from blockchain"
                    >
                      <RefreshCw className={cn("h-3 w-3", scanning && "animate-spin")} />
                    </button>
                  </div>
                  {loading ? (
                    <Skeleton className="mt-1 h-7 w-36 rounded-xl" />
                  ) : (
                    <div className="mt-0.5 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                      <p className="financial-nums text-2xl font-bold leading-none text-sidebar-foreground sm:text-3xl">
                        {formatWalletDollarBalance(overview.balance)} USDT
                      </p>
                      <p className="financial-nums text-xs font-semibold text-sidebar-foreground/40">
                        {rateLoading ? "…" : formatInr(inrEquivalent)}
                      </p>
                    </div>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 sm:w-[260px]">
                <m.button
                  whileTap={prefersReducedMotion ? undefined : { scale: 0.96 }}
                  type="button"
                  onClick={() => setActiveView("deposit")}
                  className="premium-tap flex min-h-[46px] items-center justify-center gap-2 rounded-full bg-sidebar-primary px-4 text-sm font-semibold text-white shadow-sm"
                >
                  <ArrowDownCircle className="h-4 w-4" />
                  Deposit
                </m.button>
                <m.div
                  whileTap={prefersReducedMotion ? undefined : { scale: 0.96 }}
                  className="flex"
                >
                  <Link
                    href="/create-order"
                    prefetch={true}
                    className="flex flex-1 min-h-[46px] items-center justify-center gap-2 rounded-full border border-neutral-200/60 bg-neutral-50/50 dark:border-white/10 dark:bg-white/[0.02] px-4 text-sm font-semibold text-sidebar-foreground/65 shadow-sm"
                  >
                    Withdraw
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </m.div>
              </div>
            </div>
          </m.section>

          {/* ══════════════════════════════════════════════════════
              TAB BAR — Deposit / History (Apple segmented control)
              ══════════════════════════════════════════════════════ */}
          <div className="relative flex p-1 rounded-2xl bg-neutral-100/80 dark:bg-[#141c25]/60 border border-neutral-200/10 dark:border-white/[0.01]">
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
                  onClick={() => {
                    const oldIdx = activeView === "deposit" ? 0 : 1;
                    const newIdx = tab.id === "deposit" ? 0 : 1;
                    setViewDir(newIdx > oldIdx ? 1 : -1);
                    setActiveView(tab.id);
                  }}
                  className={cn(
                    "relative flex-1 flex min-h-[42px] items-center justify-center gap-2 rounded-xl text-sm font-semibold transition-colors duration-200 z-10",
                    active
                      ? "text-sidebar-foreground dark:text-white"
                      : "text-sidebar-foreground/50 hover:text-sidebar-foreground/75",
                  )}
                >
                  {active && (
                    <m.span
                      layoutId="activeTabPill"
                      className="absolute inset-0 -z-10 rounded-xl bg-white dark:bg-[#1c2633] shadow-sm"
                      transition={{ type: "spring", stiffness: 380, damping: 30 }}
                    />
                  )}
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
                custom={prefersReducedMotion ? 0 : viewDir}
                variants={tabContentVariants}
                initial="enter"
                animate="center"
                exit="exit"
                className="space-y-3.5 sm:space-y-5"
              >
                {/* ── Network Selector (Apple borderless pills) ── */}
                <section className="relative rounded-[28px] border border-neutral-100 bg-white p-4 shadow-[0_8px_30px_rgb(0,0,0,0.015)] backdrop-blur-xl dark:border-white/10 dark:bg-[#0f1720] dark:shadow-[0_18px_60px_-48px_rgba(0,0,0,0.85)] sm:p-5">
                  <div className="mb-3 px-1 flex items-center justify-between">
                    <p className="text-[10px] font-bold uppercase tracking-widest text-sidebar-foreground/40">
                      Select Network
                    </p>
                    <span className="flex items-center gap-1.5 rounded-full bg-sidebar-primary/10 px-2 py-0.5 text-[10px] font-semibold text-sidebar-primary dark:bg-emerald-400/10 dark:text-emerald-400 sm:hidden">
                      Swipe for all 5 chains <ArrowRight className="h-3 w-3" />
                    </span>
                  </div>
                  <div className="relative">
                    {/* Gradient fade to indicate scrollable content on mobile */}
                    <div className="absolute right-0 top-0 bottom-0 w-8 bg-gradient-to-l from-white to-transparent dark:from-[#0f1720] pointer-events-none z-20 sm:hidden rounded-r-2xl" />
                    <div
                      ref={networkScrollRef}
                      className="flex gap-2 overflow-x-auto pb-1.5 pr-6 no-scrollbar snap-x snap-mandatory sm:grid sm:grid-cols-5 sm:overflow-visible sm:pr-0 sm:!scroll-snap-type-none"
                      style={{ WebkitOverflowScrolling: "touch" }}
                    >
                      {networks.map((item) => {
                        const selected = network === item.id;
                        const disabled = Boolean(item.maintenance);
                        return (
                          <button
                            key={item.id}
                            type="button"
                            disabled={disabled}
                            onClick={() => selectNetwork(item.id)}
                            aria-disabled={disabled}
                            className={cn(
                              "relative z-10 flex min-h-[52px] w-[135px] shrink-0 snap-center items-center gap-3 rounded-2xl border px-3 py-3 text-left transition-colors duration-200 sm:w-auto sm:px-4 sm:py-3",
                              disabled
                                ? "cursor-not-allowed border-neutral-200/60 bg-neutral-50/80 text-sidebar-foreground/35 dark:border-white/[0.035] dark:bg-white/[0.02] dark:text-white/35"
                                : selected
                                ? "border-sidebar-primary/15 text-sidebar-foreground font-semibold dark:border-emerald-300/20 dark:bg-emerald-400/[0.055] dark:text-white"
                                : "border-transparent text-sidebar-foreground/60 hover:bg-neutral-50 hover:text-sidebar-foreground/80 dark:border-white/[0.035] dark:bg-white/[0.025] dark:text-white/62 dark:hover:border-white/10 dark:hover:bg-white/[0.055] dark:hover:text-white",
                            )}
                          >
                            {selected && (
                              <m.span
                                layoutId="activeNetworkPill"
                                className="absolute inset-0 -z-10 rounded-2xl bg-sidebar-primary/[0.06] ring-1 ring-sidebar-primary/10 dark:bg-emerald-400/[0.07] dark:ring-emerald-300/20"
                                transition={{ type: "spring", stiffness: 380, damping: 30 }}
                              />
                            )}
                            {item.id === "base" && (
                              <span className="absolute -top-2.5 right-3 rounded-full bg-[#0052ff] px-2 py-0.5 text-[8px] font-black uppercase tracking-[0.12em] text-white shadow-[0_8px_18px_-12px_rgba(0,82,255,0.8)] dark:bg-sky-400 dark:text-[#06111b]">
                                Recommended
                              </span>
                            )}
                            {disabled && (
                              <span className="absolute -top-2 right-3 rounded-full bg-amber-50 px-2 py-0.5 text-[8px] font-black uppercase tracking-[0.12em] text-amber-700 ring-1 ring-amber-100 dark:bg-amber-400/10 dark:text-amber-200 dark:ring-amber-400/20">
                                Maintenance
                              </span>
                            )}
                            <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ring-1 ring-neutral-200/10", item.iconClassName)}>
                              <Image
                                src={item.logo}
                                alt={item.label}
                                width={22}
                                height={22}
                                className="h-[22px] w-[22px] object-contain"
                              />
                            </span>
                            <span className="min-w-0">
                              <span className="block text-sm font-semibold">
                                {item.label}
                              </span>
                              <span className="mt-0.5 block text-[11px] opacity-75">
                                {item.asset}
                              </span>
                            </span>
                          </button>
                        );
                      })}
                    </div>
                    {/* Faded right overlay for scroll indicator */}
                    <div className="absolute right-0 top-0 bottom-1.5 w-12 pointer-events-none bg-gradient-to-l from-white dark:from-[#0c1219] to-transparent sm:hidden z-20" />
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
                      className="rounded-[28px] border border-neutral-100 bg-white p-5 shadow-[0_8px_30px_rgb(0,0,0,0.015)] backdrop-blur-xl dark:border-white/10 dark:bg-[#0f1720] dark:shadow-[0_18px_60px_-48px_rgba(0,0,0,0.85)] sm:p-6"
                    >
                      {/* Header */}
                      <div className="flex items-center justify-between gap-3 mb-5">
                        <div>
                          <p className="text-[10px] font-bold uppercase tracking-widest text-sidebar-primary">
                            Your {activeNetwork.label} Wallet
                          </p>
                          <h2 className="mt-1 text-lg font-bold text-sidebar-foreground sm:text-xl">
                            Deposit {activeNetwork.asset}
                          </h2>
                        </div>
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-bold text-emerald-700 ring-1 ring-emerald-100/60 dark:bg-emerald-400/10 dark:text-emerald-200 dark:ring-emerald-400/20">
                          <Image src={activeNetwork.logo} alt="" width={14} height={14} className="h-3.5 w-3.5 object-contain" />
                          {walletDepositRouteLabel(network)}
                        </span>
                      </div>

                      {/* Deposit Option Selector (HIGHLIGHTED / DEFAULTS TO INSTANT) */}
                      {activeNetwork.supportsInstant && (
                        <div className="relative mb-5 flex rounded-2xl border border-neutral-200/60 bg-neutral-50 p-1 dark:border-white/10 dark:bg-[#111b25]">
                          {(
                            [
                              { id: "instant" as const, label: "Instant Deposit", desc: "Connect wallet & transfer directly" },
                              { id: "direct" as const, label: "Direct Address", desc: "Send to deposit address manually" },
                            ] as const
                          ).map((mode) => {
                            const active = depositMode === mode.id;
                            const disabled = mode.id === "direct" && manualDepositDisabled;
                            return (
                              <button
                                key={mode.id}
                                type="button"
                                disabled={disabled}
                                aria-disabled={disabled}
                                onClick={() => {
                                  if (!disabled) setDepositMode(mode.id);
                                }}
                                className={cn(
                                  "relative flex-1 flex flex-col py-2 px-3 items-center justify-center rounded-xl transition-colors duration-200 z-10 min-h-[48px] disabled:cursor-not-allowed",
                                  disabled
                                    ? "text-sidebar-foreground/30 dark:text-white/30"
                                    : active
                                    ? "text-sidebar-foreground dark:text-white"
                                    : "text-sidebar-foreground/50 hover:text-sidebar-foreground/75",
                                )}
                              >
                                {active && (
                                  <m.span
                                    layoutId="activeDepositModePill"
                                    className="absolute inset-0 -z-10 rounded-xl bg-white dark:bg-[#1c2633] shadow-[0_2px_8px_rgba(0,0,0,0.04)]"
                                    transition={{ type: "spring", stiffness: 380, damping: 30 }}
                                  />
                                )}
                                {mode.id === "instant" && (
                                  <span className="absolute -top-2.5 right-3 rounded-full bg-emerald-600 px-2 py-0.5 text-[8px] font-black uppercase tracking-[0.12em] text-white shadow-[0_8px_18px_-12px_rgba(5,150,105,0.75)] dark:bg-emerald-300 dark:text-[#06111b]">
                                    Recommended
                                  </span>
                                )}
                                {disabled && (
                                  <span className="absolute -top-2.5 right-3 rounded-full bg-amber-50 px-2 py-0.5 text-[8px] font-black uppercase tracking-[0.12em] text-amber-700 ring-1 ring-amber-100 dark:bg-amber-400/10 dark:text-amber-200 dark:ring-amber-400/20">
                                    Maintenance
                                  </span>
                                )}
                                <span className="flex items-center gap-1.5 text-xs font-bold">
                                  {mode.label}
                                </span>
                                <span className="text-[9px] opacity-60 hidden sm:inline mt-0.5">{mode.desc}</span>
                              </button>
                            );
                          })}
                        </div>
                      )}

                      {/* Content Swapping Pane */}
                      <AnimatePresence mode="wait">
                        {depositMode === "instant" && activeNetwork.supportsInstant ? (
                          <m.div
                            key="instant-pane"
                            initial={{ opacity: 0, y: 6 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -6 }}
                            transition={{ duration: 0.15 }}
                            className="space-y-4"
                          >
                            <div className="flex items-start gap-3 rounded-2xl border border-emerald-500/10 bg-emerald-500/[0.04] p-4 text-xs text-emerald-800 dark:border-emerald-300/20 dark:bg-emerald-300/[0.08] dark:text-emerald-200">
                              <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
                              <div>
                                <p className="opacity-90 leading-relaxed">
                                  Connect your browser wallet (MetaMask, Coinbase Wallet, etc.) to deposit USDT directly to your AMOTCX account.
                                </p>
                              </div>
                            </div>

                            <InstantWalletDeposit
                              network={network}
                              onVerified={async (amount, _balance, _txHash) => {
                                setMessage(
                                  amount > 0
                                    ? `${formatWalletUsdt(amount)} ${walletDepositAssetLabel(network)} credited.`
                                    : "Deposit already credited.",
                                );
                                clearWalletOverviewCache();
                                await load({ force: true });
                              }}
                            />
                          </m.div>
                        ) : (
                          <m.div
                            key="direct-pane"
                            initial={{ opacity: 0, y: 6 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -6 }}
                            transition={{ duration: 0.15 }}
                            className="flex flex-col items-center gap-5 lg:flex-row lg:items-start"
                          >
                            {/* QR Code */}
                            <div className="relative shrink-0 rounded-[30px] bg-white p-2 shadow-[0_22px_55px_rgba(15,23,42,0.18)] ring-1 ring-black/5 dark:bg-white dark:shadow-[0_24px_70px_rgba(0,0,0,0.42)] dark:ring-white/12">
                              <div className="rounded-[24px] bg-white p-3 ring-1 ring-slate-900/5">
                                <QrAddress
                                  address={activeAddress}
                                  size={180}
                                  logo={activeNetwork.logo}
                                  className="rounded-2xl"
                                />
                              </div>
                              <div className="pointer-events-none absolute inset-2 rounded-[24px] ring-1 ring-white/80" />
                            </div>

                            {/* Address + Info */}
                            <div className="w-full min-w-0 space-y-4">
                              {/* Unique address badge (Changed text to "Your AMOTCX wallet address") */}
                              {isUserAddress && (
                                <div className="flex items-start gap-2.5 rounded-2xl bg-emerald-500/[0.04] p-3 border border-emerald-500/10">
                                  <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
                                  <p className="text-xs font-semibold text-emerald-800 dark:text-emerald-200 leading-relaxed">
                                    Your AMOTCX wallet address — deposits are credited automatically
                                  </p>
                                </div>
                              )}

                              {/* Address display */}
                              <div>
                                <p className="mb-1.5 text-[10px] font-bold uppercase tracking-widest text-sidebar-foreground/40">
                                  Deposit Address
                                </p>
                                <div className="rounded-2xl bg-neutral-50 dark:bg-white/[0.02] p-4 border border-neutral-200/10 dark:border-white/[0.01]">
                                  <p className="break-all font-mono text-[13px] font-medium leading-relaxed text-sidebar-foreground/85 sm:text-sm">
                                    {activeAddress || "Loading…"}
                                  </p>
                                </div>
                              </div>

                              {/* Copy button — large, full-width on mobile */}
                              <m.button
                                whileTap={prefersReducedMotion ? undefined : { scale: 0.98 }}
                                type="button"
                                onClick={copyAddress}
                                disabled={!activeAddress}
                                className={cn(
                                  "premium-tap flex w-full min-h-[48px] items-center justify-center gap-2.5 rounded-2xl text-sm font-semibold transition-all duration-200 disabled:opacity-40",
                                  copied
                                    ? "bg-emerald-600 text-white shadow-sm"
                                    : "bg-sidebar-primary/[0.08] text-sidebar-primary ring-1 ring-sidebar-primary/15 hover:bg-sidebar-primary/[0.12] dark:bg-emerald-400/10 dark:text-emerald-200 dark:ring-emerald-400/20",
                                )}
                              >
                                <AnimatePresence mode="wait" initial={false}>
                                  {copied ? (
                                    <m.span
                                      key="copied"
                                      initial={{ scale: 0.5, opacity: 0 }}
                                      animate={{ scale: 1, opacity: 1 }}
                                      exit={{ scale: 0.5, opacity: 0 }}
                                      transition={{ type: "spring", stiffness: 500, damping: 20 }}
                                      className="flex items-center gap-2"
                                    >
                                      <Check className="h-4.5 w-4.5" />
                                      Copied!
                                    </m.span>
                                  ) : (
                                    <m.span
                                      key="copy"
                                      initial={{ scale: 0.8, opacity: 0 }}
                                      animate={{ scale: 1, opacity: 1 }}
                                      exit={{ scale: 0.8, opacity: 0 }}
                                      transition={{ duration: 0.15 }}
                                      className="flex items-center gap-2"
                                    >
                                      <Copy className="h-4.5 w-4.5" />
                                      {activeAddress ? `Copy ${activeAddress.slice(0, 6)}...${activeAddress.slice(-4)}` : "Copy Address"}
                                    </m.span>
                                  )}
                                </AnimatePresence>
                              </m.button>

                              {/* Warning */}
                              <div className="flex items-start gap-2.5 rounded-2xl bg-rose-500/[0.06] p-3 text-xs text-rose-950 border border-rose-500/15 dark:text-rose-100">
                                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-600 dark:text-rose-400" />
                                <p className="leading-relaxed">
                                  Send only <strong>{activeNetwork.asset}</strong> on <strong>{walletDepositRouteLabel(network)}</strong>. Sending other tokens may result in permanent loss.
                                </p>
                              </div>

                              {/* Scan status */}
                              <div className="flex items-center gap-2.5 rounded-2xl bg-emerald-500/[0.04] p-3 border border-emerald-500/10">
                                <span className="relative flex h-2 w-2 shrink-0">
                                  {scanning && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-60" />}
                                  <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
                                </span>
                                <p className="text-xs font-semibold text-emerald-800 dark:text-emerald-200">
                                  {scanning ? "Checking blockchain deposits — you can keep using the wallet" : "Deposits are checked on page load and refresh"}
                                </p>
                              </div>

                              {/* How it works — compact */}
                              <div className="grid grid-cols-3 gap-2 rounded-2xl bg-neutral-50 dark:bg-white/[0.01] p-3 border border-neutral-200/10 dark:border-white/[0.01]">
                                {[
                                  { icon: ArrowDownCircle, title: "Send", sub: "To your address" },
                                  { icon: RefreshCw, title: "Detect", sub: "Auto-verified" },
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
                          </m.div>
                        )}
                      </AnimatePresence>

                      {/* Success / Error messages */}
                      {message && (
                        <div className="mt-4">
                          <DashboardAlert tone="success" title={message} />
                        </div>
                      )}
                      {scanNotice && !error && !message && (
                        <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-amber-500/15 bg-amber-500/[0.05] p-3 text-xs font-semibold leading-relaxed text-amber-900 dark:border-amber-300/15 dark:bg-amber-300/[0.06] dark:text-amber-100">
                          <RefreshCw className={cn("mt-0.5 h-3.5 w-3.5 shrink-0", scanning && "animate-spin")} />
                          <span>{scanNotice}</span>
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
                  <div className="mt-3 flex flex-col items-center justify-center rounded-[28px] bg-white dark:bg-[#0c1219]/60 p-8 text-center border border-neutral-100 dark:border-white/[0.02] shadow-[0_8px_30px_rgb(0,0,0,0.015)] dark:shadow-none">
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
                custom={prefersReducedMotion ? 0 : viewDir}
                variants={tabContentVariants}
                initial="enter"
                animate="center"
                exit="exit"
                className="rounded-[28px] bg-white dark:bg-[#0c1219]/60 p-5 shadow-[0_8px_30px_rgb(0,0,0,0.015)] dark:shadow-none border border-neutral-100 dark:border-white/[0.02] sm:p-6 backdrop-blur-xl"
              >
                <div className="flex items-center justify-between gap-3 mb-5">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-widest text-sidebar-primary">
                      Activity
                    </p>
                    <h2 className="mt-1 text-lg font-bold text-sidebar-foreground sm:text-xl">
                      Transaction History
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => void triggerRefresh()}
                    disabled={scanning}
                    className="premium-tap inline-flex items-center gap-1.5 rounded-full border border-neutral-200/60 bg-neutral-50/50 dark:border-white/10 dark:bg-white/[0.02] px-3.5 py-2 text-xs font-semibold text-sidebar-foreground/55 transition-colors hover:text-sidebar-foreground disabled:opacity-50"
                  >
                    <RefreshCw className={cn("h-3 w-3", scanning && "animate-spin")} />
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
                            className="rounded-2xl bg-neutral-50 dark:bg-white/[0.01] p-4 border border-neutral-200/10 dark:border-white/[0.01] transition-colors"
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
                                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-1.5 border-t border-neutral-200/10 dark:border-white/[0.01] pt-2.5">
                                  <span className="text-[11px] font-medium text-sidebar-foreground/40">
                                    {formatRelativeTime(entry.created_at)}
                                  </span>
                                  <div className="flex items-center gap-1.5">
                                    {routeLabel && (
                                      <span className="rounded-full bg-sidebar-accent/85 px-2 py-0.5 text-[10px] font-bold uppercase text-sidebar-foreground/50 ring-1 ring-neutral-200/10 dark:bg-white/5">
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

        {/* Copied Toast — spring entrance */}
        <AnimatePresence>
          {copied && (
            <m.div
              aria-live="polite"
              initial={{ y: 16, opacity: 0, scale: 0.92 }}
              animate={{ y: 0, opacity: 1, scale: 1 }}
              exit={{ y: 8, opacity: 0, scale: 0.95 }}
              transition={{ type: "spring", stiffness: 400, damping: 28 }}
              className="pointer-events-none fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-full bg-sidebar-foreground px-4 py-2.5 text-sm font-semibold text-background shadow-2xl"
            >
              Address copied
            </m.div>
          )}
        </AnimatePresence>
      </div>
    </LazyMotion>
  );
}
