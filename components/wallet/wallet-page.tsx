"use client";

import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowDownCircle,
  ArrowRight,
  Copy,
  Gift,
  History,
  RefreshCw,
  SlidersHorizontal,
  Wallet,
  AlertCircle,
} from "lucide-react";
import { LazyMotion, domAnimation, m, AnimatePresence, useReducedMotion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { DashboardAlert, DashboardEmptyState } from "@/components/dashboard/premium-states";
import { useRate } from "@/components/rate-provider";
import { createClient } from "@/lib/supabase/client";
import { hasSupabasePublicEnv } from "@/lib/supabase/env";
import { fetchWalletDepositConfig } from "@/lib/db/settings";
import {
  fetchWalletOverview,
  fetchUserDepositAddresses,
  formatWalletDollarBalance,
  formatWalletUsdt,
  clearWalletOverviewCache,
  refreshWalletBalances,
  WALLET_SCAN_EVENT,
  type RefreshResult,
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

/** How often the open Direct Address view checks the chain for new deposits. */
const DIRECT_POLL_MS = 4_000;
const ADDRESS_RETRY_MS = 2_500;
const ADDRESS_MAX_RETRIES = 6;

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
        icon: Gift,
        label: "Referral Reward",
        className: "bg-emerald-50 text-emerald-700 ring-emerald-100 dark:bg-emerald-400/10 dark:text-emerald-200 dark:ring-emerald-400/20",
      };
    }
    return {
      icon: SlidersHorizontal,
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
  const [lastCheckedAt, setLastCheckedAt] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [addressRetries, setAddressRetries] = useState(0);
  const copyTimeoutRef = useRef<number | null>(null);
  const balanceRef = useRef(0);
  const initialScanStartedRef = useRef(false);
  const refreshInFlightRef = useRef(false);
  const networkScrollRef = useRef<HTMLDivElement | null>(null);

  const activeNetwork = useMemo(
    () => networks.find((item) => item.id === network) ?? networks[0],
    [network],
  );
  const manualDepositDisabled = false;

  // Direct deposits are only auto-credited on the user's own HD-derived
  // address, so never fall back to the shared treasury address here.
  const activeAddress = network ? userAddresses?.[network]?.address ?? "" : "";
  const addressUnavailable = Boolean(network) && !activeAddress && !loading && addressRetries >= ADDRESS_MAX_RETRIES;

  const inrEquivalent = overview.balance * rate;
  const scanning = refreshing;
  const checkedAgoSec = lastCheckedAt ? Math.max(0, Math.round((now - lastCheckedAt) / 1000)) : null;

  useEffect(() => {
    balanceRef.current = overview.balance;
  }, [overview.balance]);

  const announceCredit = useCallback((previous: number, next: number) => {
    const delta = next - previous;
    if (delta <= 0.0000001) return;
    setScanNotice(null);
    setError(null);
    setMessage(`Deposit received — ${formatWalletUsdt(delta)} USDT added to your balance.`);
  }, []);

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

  const triggerRefresh = useCallback(async (options?: {
    background?: boolean;
    networks?: WalletDepositNetwork[];
    minIntervalMs?: number;
  }) => {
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
      const previousBalance = balanceRef.current;
      const result = await refreshWalletBalances({
        networks: options?.networks,
        minIntervalMs: options?.minIntervalMs,
      });
      setLastCheckedAt(Date.now());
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

      const balanceChanged = Math.abs(result.balance - previousBalance) > 0.0000001;
      if (result.depositsFound > 0 || balanceChanged || !options?.background) {
        balanceRef.current = result.balance;
        setOverview((prev) => ({ ...prev, balance: result.balance }));
        const wallet = await fetchWalletOverview({ force: true });
        setOverview(wallet);
      }

      if (result.depositsFound > 0 || result.balance > previousBalance) {
        announceCredit(previousBalance, result.balance);
      }

      if (result.errors && result.errors.length > 0) {
        console.warn("Wallet network scan warnings:", result.errors);
        if (!options?.background && result.depositsFound === 0) {
          setScanNotice("A network is responding slowly. We keep checking automatically.");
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
  }, [announceCredit]);

  useEffect(() => {
    if (initialScanStartedRef.current) return;
    initialScanStartedRef.current = true;
    let cancelled = false;
    const startedAt = performance.now();
    void load({ force: true, reason: "initial-wallet-load", startedAt }).then((loaded) => {
      if (!cancelled && loaded) void triggerRefresh({ background: true, minIntervalMs: 5_000 });
    });

    return () => {
      cancelled = true;
    };
  }, [load, triggerRefresh]);

  // While the Direct Address view is open, check the selected chain every 4s
  // (tab visible only), on top of the site-wide 15s check of all chains.
  const directWatching = activeView === "deposit" && depositMode === "direct" && Boolean(network);
  useEffect(() => {
    if (!directWatching || !network) return;
    let stopped = false;
    let timer: number | null = null;
    const networks = [network];

    const tick = async () => {
      if (stopped) return;
      if (document.visibilityState === "visible") {
        await triggerRefresh({ background: true, networks, minIntervalMs: DIRECT_POLL_MS - 1_000 });
      }
      if (!stopped) timer = window.setTimeout(tick, DIRECT_POLL_MS);
    };

    const onFocus = () => {
      if (document.visibilityState === "visible") void triggerRefresh({ background: true, networks });
    };

    void tick();
    document.addEventListener("visibilitychange", onFocus);
    window.addEventListener("focus", onFocus);
    return () => {
      stopped = true;
      if (timer) window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onFocus);
      window.removeEventListener("focus", onFocus);
    };
  }, [directWatching, network, triggerRefresh]);

  // Scans started by the site-wide poller update this page too.
  useEffect(() => {
    const onScan = (event: Event) => {
      const result = (event as CustomEvent<RefreshResult>).detail;
      if (!result) return;
      setLastCheckedAt(Date.now());
      const previous = balanceRef.current;
      if (Math.abs(result.balance - previous) < 0.0000001) return;
      balanceRef.current = result.balance;
      setOverview((prev) => ({ ...prev, balance: result.balance }));
      announceCredit(previous, result.balance);
      void fetchWalletOverview({ force: true }).then(setOverview).catch(() => undefined);
    };
    window.addEventListener(WALLET_SCAN_EVENT, onScan);
    return () => window.removeEventListener(WALLET_SCAN_EVENT, onScan);
  }, [announceCredit]);

  // Tick the "checked Xs ago" label.
  useEffect(() => {
    if (!directWatching) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [directWatching]);

  // Retry address generation if it was not ready on first load.
  useEffect(() => {
    if (!network || activeAddress || loading || addressRetries >= ADDRESS_MAX_RETRIES) return;
    const id = window.setTimeout(async () => {
      const addresses = await fetchUserDepositAddresses({ force: true }).catch(() => null);
      if (addresses) setUserAddresses(addresses);
      setAddressRetries((count) => count + 1);
    }, ADDRESS_RETRY_MS);
    return () => window.clearTimeout(id);
  }, [network, activeAddress, loading, addressRetries]);

  // Realtime: credits made by the background worker, webhooks or another tab
  // update this page the moment the balance row changes.
  useEffect(() => {
    if (!hasSupabasePublicEnv()) return;
    const supabase = createClient();
    let cancelled = false;
    let channel: ReturnType<typeof supabase.channel> | null = null;

    void supabase.auth.getUser().then(({ data }) => {
      const userId = data.user?.id;
      if (cancelled || !userId) return;
      channel = supabase
        .channel(`wallet-balance-${userId}`)
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "wallet_balances", filter: `user_id=eq.${userId}` },
          (payload: { new: Record<string, unknown> }) => {
            const next = Number(payload.new?.available_balance);
            if (!Number.isFinite(next)) return;
            const previous = balanceRef.current;
            if (Math.abs(next - previous) < 0.0000001) return;
            balanceRef.current = next;
            setOverview((prev) => ({ ...prev, balance: next }));
            announceCredit(previous, next);
            clearWalletOverviewCache();
            void fetchWalletOverview({ force: true }).then(setOverview).catch(() => undefined);
          },
        )
        .subscribe();
    });

    return () => {
      cancelled = true;
      if (channel) void supabase.removeChannel(channel);
    };
  }, [announceCredit]);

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
                            <p className="px-1 text-xs leading-relaxed text-sidebar-foreground/55">
                              Connect MetaMask, Trust Wallet, Coinbase Wallet or Phantom and send in one step. The amount is verified on-chain and added to your balance.
                            </p>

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
                            <div className="relative shrink-0 rounded-[26px] bg-white p-3 shadow-[0_1px_0_rgba(15,23,42,0.04),0_18px_44px_-24px_rgba(15,23,42,0.28)] ring-1 ring-slate-900/[0.06] dark:shadow-[0_24px_60px_-30px_rgba(0,0,0,0.7)] dark:ring-white/10">
                              {activeAddress ? (
                                <QrAddress
                                  address={activeAddress}
                                  size={176}
                                  logo={activeNetwork.logo}
                                  className="rounded-2xl"
                                />
                              ) : (
                                <Skeleton className="h-[176px] w-[176px] rounded-2xl" />
                              )}
                            </div>

                            {/* Address + Info */}
                            <div className="w-full min-w-0 space-y-3.5">
                              {/* Address display */}
                              <div>
                                <div className="mb-1.5 flex items-baseline justify-between gap-3">
                                  <p className="text-[10px] font-bold uppercase tracking-widest text-sidebar-foreground/40">
                                    Your deposit address
                                  </p>
                                  <p className="text-[10px] font-semibold text-sidebar-foreground/40">
                                    {walletDepositRouteLabel(network)}
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  onClick={copyAddress}
                                  disabled={!activeAddress}
                                  className="group block w-full rounded-2xl border border-neutral-200/70 bg-neutral-50/80 px-4 py-3.5 text-left transition-colors hover:border-neutral-300/80 dark:border-white/[0.06] dark:bg-white/[0.025] dark:hover:border-white/15"
                                >
                                  {activeAddress ? (
                                    <p className="break-all font-mono text-[13px] font-medium leading-relaxed tracking-[0.01em] text-sidebar-foreground/85 sm:text-sm">
                                      <span className="text-sidebar-foreground">{activeAddress.slice(0, 6)}</span>
                                      {activeAddress.slice(6, -6)}
                                      <span className="text-sidebar-foreground">{activeAddress.slice(-6)}</span>
                                    </p>
                                  ) : addressUnavailable ? (
                                    <p className="text-sm font-medium text-rose-700 dark:text-rose-300">
                                      Your address could not be loaded. Please reload the page.
                                    </p>
                                  ) : (
                                    <Skeleton className="h-5 w-full max-w-[22rem] rounded-lg" />
                                  )}
                                </button>
                                <p className="mt-1.5 text-[11px] leading-relaxed text-sidebar-foreground/45">
                                  Personal to your account. Deposits here are credited to your balance automatically.
                                </p>
                              </div>

                              {/* Copy button — large, full-width on mobile */}
                              <m.button
                                whileTap={prefersReducedMotion ? undefined : { scale: 0.985 }}
                                type="button"
                                onClick={copyAddress}
                                disabled={!activeAddress}
                                className={cn(
                                  "premium-tap flex w-full min-h-[48px] items-center justify-center gap-2.5 rounded-2xl text-sm font-semibold transition-colors duration-200 disabled:opacity-40",
                                  copied
                                    ? "bg-sidebar-foreground text-background"
                                    : "bg-sidebar-primary text-white hover:bg-sidebar-primary/90 dark:bg-emerald-400 dark:text-[#06111b] dark:hover:bg-emerald-300",
                                )}
                              >
                                <Copy className="h-4 w-4" />
                                <AnimatePresence mode="wait" initial={false}>
                                  <m.span
                                    key={copied ? "copied" : "copy"}
                                    initial={{ y: 6, opacity: 0 }}
                                    animate={{ y: 0, opacity: 1 }}
                                    exit={{ y: -6, opacity: 0 }}
                                    transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                                  >
                                    {copied ? "Address copied" : "Copy address"}
                                  </m.span>
                                </AnimatePresence>
                              </m.button>

                              {/* Warning */}
                              <div className="flex items-start gap-2.5 rounded-2xl border border-amber-500/20 bg-amber-500/[0.06] px-3.5 py-3 text-xs text-amber-950 dark:border-amber-300/15 dark:bg-amber-300/[0.06] dark:text-amber-100">
                                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-300" />
                                <p className="leading-relaxed">
                                  Send only <strong>{activeNetwork.asset}</strong> on <strong>{walletDepositRouteLabel(network)}</strong>. Other tokens or networks cannot be recovered.
                                </p>
                              </div>

                              {/* Live status */}
                              <div className="relative overflow-hidden rounded-2xl border border-neutral-200/70 bg-white px-3.5 py-3 dark:border-white/[0.06] dark:bg-white/[0.02]">
                                <div className="flex items-center justify-between gap-3">
                                  <div className="flex min-w-0 items-center gap-2.5">
                                    <RefreshCw
                                      className={cn(
                                        "h-3.5 w-3.5 shrink-0 text-sidebar-primary transition-transform dark:text-emerald-300",
                                        scanning && "animate-spin",
                                      )}
                                    />
                                    <p className="truncate text-xs font-semibold text-sidebar-foreground/80">
                                      Watching for incoming {activeNetwork.asset}
                                    </p>
                                  </div>
                                  <p className="financial-nums shrink-0 text-[11px] font-medium text-sidebar-foreground/45">
                                    {scanning
                                      ? "Checking…"
                                      : checkedAgoSec === null
                                        ? "Starting…"
                                        : checkedAgoSec < 2
                                          ? "Just checked"
                                          : `Checked ${checkedAgoSec}s ago`}
                                  </p>
                                </div>
                                <p className="mt-1 pl-6 text-[11px] leading-relaxed text-sidebar-foreground/45">
                                  Usually credited within seconds of network confirmation ({activeNetwork.speed}). If you leave, it is credited the next time you open AMOTCX.
                                </p>
                                {!prefersReducedMotion && (
                                  <span aria-hidden className="wallet-scan-line pointer-events-none absolute inset-x-0 bottom-0 h-px" />
                                )}
                              </div>

                              {/* How it works — compact */}
                              <ol className="grid grid-cols-3 gap-2 rounded-2xl border border-neutral-200/60 bg-neutral-50/70 p-3 dark:border-white/[0.05] dark:bg-white/[0.015]">
                                {[
                                  { title: "Send", sub: "To your address" },
                                  { title: "Confirm", sub: "On-chain check" },
                                  { title: "Credited", sub: "Balance updates" },
                                ].map((step, index) => (
                                  <li key={step.title} className="text-center">
                                    <span className="financial-nums mx-auto flex h-6 w-6 items-center justify-center rounded-full bg-white text-[11px] font-bold text-sidebar-foreground/70 ring-1 ring-neutral-200 dark:bg-white/[0.06] dark:text-white/75 dark:ring-white/10">
                                      {index + 1}
                                    </span>
                                    <p className="mt-1.5 text-[11px] font-semibold text-sidebar-foreground/75">{step.title}</p>
                                    <p className="hidden text-[10px] text-sidebar-foreground/40 sm:block">{step.sub}</p>
                                  </li>
                                ))}
                              </ol>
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
                      icon={History}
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
