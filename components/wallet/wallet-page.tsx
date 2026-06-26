"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import {
  Activity,
  AlertCircle,
  ArrowDownCircle,
  ArrowRight,
  BadgeCheck,
  Check,
  CheckCircle2,
  ClipboardPaste,
  Copy,
  History,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Wallet,
  Zap,
} from "lucide-react";
import { AnimatePresence, LazyMotion, domAnimation, m, useReducedMotion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
  normalizeWalletTxHash,
  submitWalletDeposit,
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

type WalletView = "deposit" | "history";
type DepositMethod = "instant" | "manual";

const InstantWalletDeposit = dynamic(
  () =>
    import("@/components/wallet/instant-wallet-deposit-dynamic").then(
      (mod) => mod.InstantWalletDepositDynamic,
    ),
  {
    ssr: false,
    loading: () => (
      <section className="rounded-[1.5rem] border border-sidebar-border/70 bg-white/72 p-4 shadow-sm dark:border-emerald-400/15 dark:bg-white/[0.035] sm:rounded-[2rem] sm:p-5 lg:p-6">
        <div className="h-5 w-48 animate-pulse rounded-full bg-sidebar-accent" />
        <div className="mt-4 h-28 animate-pulse rounded-2xl bg-sidebar-accent/70" />
      </section>
    ),
  },
);

type NetworkCard = {
  id: WalletDepositNetwork;
  label: string;
  asset: string;
  fee: string;
  speed: string;
  logo: string;
  iconClassName: string;
};

const networks: NetworkCard[] = [
  {
    id: "trc20",
    label: "TRC20",
    asset: "USDT",
    fee: "Lowest fee",
    speed: "Fast",
    logo: "/chains/trc.png",
    iconClassName: "bg-rose-50 text-rose-600 ring-rose-100 dark:bg-rose-400/10 dark:text-rose-200 dark:ring-rose-400/20",
  },
  {
    id: "bep20",
    label: "BEP20",
    asset: "USDT",
    fee: "Low fee",
    speed: "Fast",
    logo: "/chains/bnb.png",
    iconClassName: "bg-amber-50 text-amber-600 ring-amber-100 dark:bg-amber-400/10 dark:text-amber-200 dark:ring-amber-400/20",
  },
  {
    id: "erc20",
    label: "ERC20",
    asset: "USDT",
    fee: "Higher gas",
    speed: "Standard",
    logo: "/chains/eth.svg",
    iconClassName: "bg-slate-50 text-slate-700 ring-slate-100 dark:bg-white/10 dark:text-slate-100 dark:ring-white/10",
  },
  {
    id: "sol",
    label: "SOL",
    asset: "USDT",
    fee: "Low fee",
    speed: "Fast",
    logo: "/chains/sol.svg",
    iconClassName: "bg-cyan-50 text-cyan-700 ring-cyan-100 dark:bg-cyan-400/10 dark:text-cyan-100 dark:ring-cyan-400/20",
  },
  {
    id: "base",
    label: "Base",
    asset: "USDC",
    fee: "Low fee",
    speed: "Fast",
    logo: "/chains/base.svg",
    iconClassName: "bg-[#0052ff]/10 text-[#0052ff] ring-[#0052ff]/15 dark:bg-[#0052ff]/18 dark:text-blue-100 dark:ring-[#0052ff]/30",
  },
];

const depositSteps = [
  {
    title: "Send",
    text: "To your address",
    icon: ArrowDownCircle,
  },
  {
    title: "Detect",
    text: "Auto-detected",
    icon: Activity,
  },
  {
    title: "Credited",
    text: "Balance updated",
    icon: CheckCircle2,
  },
];

const premiumEase = [0.22, 1, 0.36, 1] as [number, number, number, number];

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
  if (elapsed < hour) return `${Math.floor(elapsed / minute)} min ago`;
  if (elapsed < day) return `${Math.floor(elapsed / hour)} hr ago`;
  if (elapsed < 7 * day) return `${Math.floor(elapsed / day)} days ago`;

  return formatDateTime(value);
}

function activityTone(type: string, metadata?: Record<string, unknown>) {
  if (type === "deposit") {
    return {
      icon: ArrowDownCircle,
      label: "Deposit Verified",
      className: "bg-emerald-50 text-emerald-700 ring-emerald-100 dark:bg-emerald-400/10 dark:text-emerald-200 dark:ring-emerald-400/20",
    };
  }

  if (type === "order_refund") {
    return {
      icon: RefreshCw,
      label: "Order Refunded",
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
      label: "Wallet Adjustment",
      className: "bg-amber-50 text-amber-700 ring-amber-100 dark:bg-amber-400/10 dark:text-amber-200 dark:ring-amber-400/20",
    };
  }

  return {
    icon: Wallet,
    label: "Order Created",
    className: "bg-slate-50 text-slate-700 ring-slate-100 dark:bg-white/10 dark:text-slate-200 dark:ring-white/10",
  };
}

export function WalletPage() {
  const { rate, loading: rateLoading } = useRate();
  const prefersReducedMotion = useReducedMotion();
  const [overview, setOverview] = useState<WalletOverview>(emptyOverview);
  const [depositConfig, setDepositConfig] = useState<WalletDepositConfig | null>(null);
  const [userAddresses, setUserAddresses] = useState<UserDepositAddresses | null>(null);
  const [network, setNetwork] = useState<WalletDepositNetwork | null>(null);
  const [txHash, setTxHash] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [activeView, setActiveView] = useState<WalletView>("deposit");
  const [depositMethod, setDepositMethod] = useState<DepositMethod | null>(null);
  const [showMethodStep, setShowMethodStep] = useState(false);
  const [showManualFallback, setShowManualFallback] = useState(false);
  const copyTimeoutRef = useRef<number | null>(null);
  const methodSectionRef = useRef<HTMLElement | null>(null);
  const pollRef = useRef<number | null>(null);

  const activeNetwork = useMemo(
    () => networks.find((item) => item.id === network) ?? networks[0],
    [network],
  );
  // Use user's HD-derived address if available, fall back to platform config
  const activeAddress = network
    ? userAddresses?.[network]?.address ?? depositConfig?.[network]?.address ?? ""
    : "";
  const activeQr = network ? depositConfig?.[network]?.qr ?? "" : "";
  const inrEquivalent = overview.balance * rate;
  const hasWalletSettings = Boolean(activeAddress && activeQr);
  const motionInitial = prefersReducedMotion ? false : { opacity: 0, y: 12 };
  const motionEnter = prefersReducedMotion ? undefined : { opacity: 1, y: 0 };
  const motionExit = prefersReducedMotion ? undefined : { opacity: 0, y: 8 };

  async function load(options?: { force?: boolean }) {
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
  }

  useEffect(() => {
    void load();

    // Auto-poll balance every 15 seconds to detect new deposits
    pollRef.current = window.setInterval(() => {
      fetchWalletOverview({ force: true })
        .then((wallet) => setOverview(wallet))
        .catch(() => {});
    }, 15_000);

    return () => {
      if (pollRef.current) window.clearInterval(pollRef.current);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (copyTimeoutRef.current) window.clearTimeout(copyTimeoutRef.current);
    };
  }, []);

  async function copyAddress() {
    if (!activeAddress) return;
    await navigator.clipboard.writeText(activeAddress);
    setCopied(true);
    if (copyTimeoutRef.current) window.clearTimeout(copyTimeoutRef.current);
    copyTimeoutRef.current = window.setTimeout(() => setCopied(false), 2000);
  }

  async function pasteTxHash() {
    try {
      const text = await navigator.clipboard.readText();
      if (text) setTxHash(text.trim());
    } catch {
      setError("Paste the transaction hash to continue.");
    }
  }

  async function submitDeposit() {
    if (!network) return;
    setError(null);
    setMessage(null);
    try {
      const normalizedHash = normalizeWalletTxHash(txHash);
      setSubmitting(true);
      const result = await submitWalletDeposit({
        network,
        txHash: normalizedHash,
      });
      setTxHash("");
      setMessage(
        `${formatWalletUsdt(Number(result.deposit?.amount ?? 0))} ${walletDepositAssetLabel(network)} credited.`,
      );
      clearWalletOverviewCache();
      await load({ force: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Deposit verification failed.");
    } finally {
      setSubmitting(false);
    }
  }

  function continueToMethod() {
    if (!network) return;
    setActiveView("deposit");
    setShowMethodStep(true);
    window.requestAnimationFrame(() => {
      methodSectionRef.current?.scrollIntoView({
        behavior: prefersReducedMotion ? "auto" : "smooth",
        block: "start",
      });
    });
  }

  return (
    <LazyMotion features={domAnimation}>
      <div className="dashboard-page">
        <div className="dashboard-page-inner dashboard-page-inner-wide space-y-3 sm:space-y-4 lg:space-y-5">

          <m.section
            initial={motionInitial}
            animate={motionEnter}
            transition={{ duration: 0.28, ease: "easeOut" }}
            className="relative overflow-hidden rounded-[1.35rem] border border-sidebar-border/70 bg-white/72 p-3 shadow-[0_18px_52px_-46px_rgba(12,40,24,0.5)] backdrop-blur dark:border-emerald-400/15 dark:bg-white/[0.035] sm:rounded-[1.75rem] sm:p-4"
          >
            <div className="relative flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-sidebar-primary ring-1 ring-emerald-100 dark:bg-emerald-400/10 dark:text-emerald-200 dark:ring-emerald-400/20">
                  <Wallet className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-sidebar-foreground/45">Balance</p>
                  {loading ? (
                    <Skeleton className="premium-shimmer mt-1 h-7 w-36 rounded-xl" />
                  ) : (
                    <div className="mt-0.5 flex flex-wrap items-baseline gap-x-2 gap-y-1">
                      <p className="financial-nums text-2xl font-bold leading-none text-sidebar-foreground sm:text-3xl">
                        {formatWalletDollarBalance(overview.balance)}
                      </p>
                      <p className="financial-nums text-xs font-semibold text-sidebar-foreground/45">
                        {rateLoading ? "Rate loading" : formatInr(inrEquivalent)}
                      </p>
                    </div>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 sm:w-[280px]">
                <button
                  type="button"
                  onClick={() => setActiveView("deposit")}
                  className="flex min-h-11 items-center justify-center gap-2 rounded-2xl bg-sidebar-primary px-4 text-sm font-semibold text-white shadow-[0_16px_34px_-26px_rgba(12,94,55,0.9)] transition-all duration-200 hover:scale-[1.01] active:scale-[0.985]"
                >
                  <ArrowDownCircle className="h-4 w-4" />
                  Deposit
                </button>
                <Link
                  href="/create-order"
                  className="flex min-h-11 items-center justify-center gap-2 rounded-2xl border border-sidebar-border bg-white/70 px-4 text-sm font-semibold text-sidebar-foreground/70 shadow-sm transition-all duration-200 hover:scale-[1.01] hover:text-sidebar-primary active:scale-[0.985] dark:border-white/10 dark:bg-white/[0.04]"
                >
                  Withdraw
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </m.section>

          <section className="rounded-[1.35rem] border border-sidebar-border/70 bg-[var(--dashboard-panel-bg)] p-3 shadow-[0_22px_58px_-48px_rgba(18,25,32,0.34)] backdrop-blur dark:border-white/10 sm:rounded-[2rem] sm:p-4">
            <div className="flex items-center gap-3 px-1 pb-3 sm:px-2">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-sidebar-primary text-sm font-bold text-white shadow-[0_12px_26px_-18px_rgba(12,94,55,0.85)]">
                1
              </span>
              <div className="min-w-0">
                <p className="text-lg font-semibold leading-tight text-sidebar-foreground">
                  Choose network
                </p>
                <p className="mt-0.5 text-xs font-medium text-sidebar-foreground/48">
                  USDT and Base USDC
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 rounded-[1.15rem] bg-sidebar-accent/55 p-1 dark:bg-white/[0.04] sm:grid-cols-5">
              {networks.map((item) => {
                const selected = network === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setNetwork(item.id);
                      setDepositMethod(null);
                      setShowMethodStep(false);
                      setMessage(null);
                      setError(null);
                    }}
                    className={cn(
                      "relative min-w-0 overflow-hidden rounded-[1rem] px-2.5 py-3 text-left transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-primary/40 active:scale-[0.985] sm:px-4",
                      selected
                        ? "text-sidebar-foreground shadow-[0_18px_40px_-34px_rgba(18,25,32,0.42)]"
                        : "text-sidebar-foreground/64 hover:bg-white/45 dark:hover:bg-white/[0.05]",
                    )}
                  >
                    {selected && (
                      <m.span
                        layoutId="wallet-network-segment"
                        className="absolute inset-0 rounded-[1rem] border border-sidebar-primary/35 bg-white shadow-sm dark:border-emerald-400/20 dark:bg-[var(--dashboard-panel-bg-strong)]"
                        transition={{ duration: 0.2, ease: premiumEase }}
                      />
                    )}
                    <span className="relative flex items-center gap-3">
                      <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ring-1", item.iconClassName)}>
                        <Image
                          src={item.logo}
                          alt={`${item.label} logo`}
                          width={24}
                          height={24}
                          className="h-6 w-6 object-contain"
                        />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-sm font-semibold text-sidebar-foreground">
                          {item.label}
                        </span>
                        <span className="mt-0.5 block text-xs text-sidebar-foreground/52">
                          {item.asset} · {item.fee}
                        </span>
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>

            <AnimatePresence>
              {network && !showMethodStep && (
                <m.div
                  initial={motionInitial}
                  animate={motionEnter}
                  exit={motionExit}
                  transition={{ duration: 0.24, ease: "easeOut" }}
                  className="mt-3 flex flex-col gap-2 rounded-2xl border border-sidebar-border/70 bg-white/58 p-2.5 dark:border-white/10 dark:bg-white/[0.04] sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-center gap-2 px-1">
                    <CheckCircle2 className="h-4 w-4 text-sidebar-primary dark:text-emerald-300" />
                    <p className="text-sm font-semibold text-sidebar-foreground dark:text-emerald-50">
                      {activeNetwork.label} selected
                    </p>
                  </div>
                  <Button
                    type="button"
                    onClick={continueToMethod}
                    className="h-11 rounded-2xl bg-sidebar-primary px-5 text-white shadow-[0_14px_28px_-22px_rgba(12,94,55,0.9)]"
                  >
                    Continue
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </m.div>
              )}
            </AnimatePresence>
          </section>

          {network && showMethodStep && (
          <m.div
            initial={motionInitial}
            animate={motionEnter}
            transition={{ duration: 0.26, ease: "easeOut" }}
            className="grid grid-cols-2 gap-2 rounded-2xl border border-sidebar-border bg-white/72 p-1 shadow-sm backdrop-blur dark:border-white/10 dark:bg-white/[0.04]"
          >
            {[
              { id: "deposit" as const, label: "Deposit", icon: ArrowDownCircle },
              { id: "history" as const, label: "History", icon: History },
            ].map((item) => {
              const Icon = item.icon;
              const selected = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveView(item.id)}
                  className={cn(
                    "relative flex min-h-11 items-center justify-center gap-2 overflow-hidden rounded-xl text-sm font-semibold transition-all duration-200 active:scale-[0.98]",
                    selected ? "text-white" : "text-sidebar-foreground/56",
                  )}
                >
                  {selected && (
                    <m.span
                      layoutId="wallet-view-tab"
                      className="absolute inset-0 rounded-xl bg-sidebar-primary shadow-[0_12px_26px_-20px_rgba(12,94,55,0.75)]"
                      transition={{ duration: 0.2, ease: premiumEase }}
                    />
                  )}
                  <span className="relative inline-flex items-center gap-2">
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </span>
                </button>
              );
            })}
          </m.div>
          )}

          <AnimatePresence mode="wait">
            {activeView === "deposit" ? (
              <m.div key="deposit-stage" className="relative min-w-0 overflow-x-hidden">
                <AnimatePresence mode="wait" initial={false}>
                {network && showMethodStep && !depositMethod && (
                <m.section
                  ref={methodSectionRef}
                  key="deposit-method"
                  initial={prefersReducedMotion ? false : { opacity: 0, x: 42, scale: 0.985 }}
                  animate={prefersReducedMotion ? undefined : { opacity: 1, x: 0, scale: 1 }}
                  exit={prefersReducedMotion ? undefined : { opacity: 0, x: -42, scale: 0.985 }}
                  transition={{ duration: 0.22, ease: premiumEase }}
                  className="rounded-[1.35rem] border border-sidebar-border/70 bg-white/72 p-3 shadow-[0_18px_52px_-46px_rgba(18,25,32,0.34)] backdrop-blur dark:border-white/10 dark:bg-[var(--dashboard-panel-bg)] sm:rounded-[2rem] sm:p-4"
                >
                  <div className="mb-3 flex items-center gap-3 px-1 sm:px-2">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-sidebar-primary text-sm font-bold text-white shadow-[0_12px_26px_-18px_rgba(12,94,55,0.85)]">
                      2
                    </span>
                    <div>
                      <p className="text-lg font-semibold leading-tight text-sidebar-foreground">Choose Deposit Method</p>
                    </div>
                  </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {(() => {
                    const instantDisabled = network === "trc20";
                    return (
                  <button
                    type="button"
                    onClick={() => {
                      if (instantDisabled) return;
                      setDepositMethod("instant");
                      setMessage(null);
                      setError(null);
                    }}
                    disabled={instantDisabled}
                    className={cn(
                      "relative overflow-hidden rounded-[1.25rem] border p-4 text-left transition-all duration-200 active:translate-y-0 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-primary/40",
                      depositMethod === "instant"
                        ? "border-sidebar-primary/40 bg-sidebar-primary/[0.055] shadow-[0_14px_34px_-26px_rgba(12,94,55,0.48)] dark:border-emerald-400/20 dark:bg-white/[0.05]"
                        : "border-sidebar-border/70 bg-white/72 dark:border-white/10 dark:bg-white/[0.035]",
                      instantDisabled
                        ? "cursor-not-allowed opacity-60"
                        : "hover:border-sidebar-primary/35",
                    )}
                  >
                    {depositMethod === "instant" && (
                      <span className="pointer-events-none absolute inset-0 rounded-[1.25rem] ring-1 ring-inset ring-sidebar-primary/20 dark:ring-emerald-400/15" />
                    )}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <span className={cn(
                          "flex h-10 w-10 items-center justify-center rounded-xl ring-1 transition-all",
                          depositMethod === "instant"
                            ? "bg-sidebar-primary text-white ring-sidebar-primary/30 shadow-[0_10px_22px_-14px_rgba(12,94,55,0.8)]"
                            : "bg-sidebar-accent text-sidebar-foreground/50 ring-sidebar-border",
                        )}>
                          <Zap className="h-5 w-5" />
                        </span>
                        <div>
                          <p className="text-sm font-semibold text-sidebar-foreground">
                            Instant Deposit
                          </p>
                          <p className="mt-0.5 text-xs text-sidebar-foreground/55">
                            {instantDisabled ? "Instant deposit is currently unavailable on TRC20" : "Connect wallet and deposit instantly"}
                          </p>
                          {instantDisabled && (
                            <p className="mt-1 text-[11px] font-medium text-sidebar-foreground/40">
                              Use Manual Deposit or choose another network
                            </p>
                          )}
                        </div>
                      </div>
                      <span className="shrink-0 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-100 dark:bg-emerald-400/10 dark:text-emerald-200 dark:ring-emerald-400/20">
                        Recommended
                      </span>
                    </div>
                  </button>
                    );
                  })()}

                  <button
                    type="button"
                    onClick={() => {
                      setDepositMethod("manual");
                      setMessage(null);
                      setError(null);
                    }}
                    className={cn(
                      "relative overflow-hidden rounded-[1.25rem] border p-4 text-left transition-all duration-200 hover:border-sidebar-primary/35 active:translate-y-0 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-primary/40",
                      depositMethod === "manual"
                        ? "border-sidebar-primary/40 bg-sidebar-primary/[0.055] shadow-[0_14px_34px_-26px_rgba(12,94,55,0.48)] dark:border-emerald-400/20 dark:bg-white/[0.05]"
                        : "border-sidebar-border/70 bg-white/72 dark:border-white/10 dark:bg-white/[0.035]",
                    )}
                  >
                    {depositMethod === "manual" && (
                      <span className="pointer-events-none absolute inset-0 rounded-[1.25rem] ring-1 ring-inset ring-sidebar-primary/20 dark:ring-emerald-400/15" />
                    )}
                    <div className="flex items-center gap-3">
                      <span className={cn(
                        "flex h-10 w-10 items-center justify-center rounded-xl ring-1 transition-all",
                        depositMethod === "manual"
                          ? "bg-sidebar-primary text-white ring-sidebar-primary/30 shadow-[0_10px_22px_-14px_rgba(12,94,55,0.8)]"
                          : "bg-sidebar-accent text-sidebar-foreground/50 ring-sidebar-border",
                      )}>
                        <ClipboardPaste className="h-5 w-5" />
                      </span>
                      <div>
                        <p className="text-sm font-semibold text-sidebar-foreground">
                          Manual Deposit
                        </p>
                        <p className="mt-0.5 text-xs text-sidebar-foreground/55">
                          Send {activeNetwork.asset} and verify TX hash
                        </p>
                      </div>
                    </div>
                  </button>
                </div>
                </m.section>
                )}
                {network && showMethodStep && depositMethod && (
                <m.section
                  key={`deposit-section-${depositMethod}-${network}`}
                  initial={prefersReducedMotion ? false : { opacity: 0, x: 42, scale: 0.985 }}
                  animate={prefersReducedMotion ? undefined : { opacity: 1, x: 0, scale: 1 }}
                  exit={prefersReducedMotion ? undefined : { opacity: 0, x: -42, scale: 0.985 }}
                  transition={{ duration: 0.22, ease: premiumEase }}
                  className="rounded-[1.35rem] border border-sidebar-border/70 bg-white/72 p-3 pb-24 shadow-[0_18px_52px_-46px_rgba(18,25,32,0.34)] backdrop-blur dark:border-white/10 dark:bg-[var(--dashboard-panel-bg)] sm:rounded-[2rem] sm:p-4 sm:pb-4"
                >
                  <div className="mb-3 rounded-[1.15rem] border border-sidebar-border/70 bg-white/60 p-3 dark:border-white/10 dark:bg-white/[0.04]">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-sidebar-accent text-sm font-bold text-sidebar-foreground ring-1 ring-sidebar-border">
                          2
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-sidebar-foreground">
                            {depositMethod === "instant" ? "Instant Deposit" : "Manual Deposit"}
                          </p>
                          <p className="mt-0.5 text-xs text-sidebar-foreground/50">
                            {depositMethod === "instant"
                              ? "Wallet deposit"
                              : "TX hash verification"}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setDepositMethod(null)}
                        className="premium-tap shrink-0 rounded-full border border-sidebar-border/70 bg-white/70 px-3 py-1.5 text-xs font-semibold text-sidebar-foreground/60 transition hover:text-sidebar-foreground dark:border-white/10 dark:bg-white/[0.04]"
                      >
                        Change
                      </button>
                    </div>
                  </div>
                  <div className="mb-3 flex items-center justify-between gap-3 px-1 sm:px-2">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-sidebar-primary text-sm font-bold text-white shadow-[0_12px_26px_-18px_rgba(12,94,55,0.85)]">
                        3
                      </span>
                      <div className="min-w-0">
                        <p className="text-lg font-semibold leading-tight text-sidebar-foreground">Deposit</p>
                        <p className="mt-0.5 text-xs font-medium text-sidebar-foreground/48">
                          {depositMethod === "instant" ? "Connect. Confirm. Done." : "Send. Paste. Verify."}
                        </p>
                      </div>
                    </div>
                  </div>
                  <m.div
                    key={depositMethod}
                    initial={motionInitial}
                    animate={motionEnter}
                    exit={motionExit}
                    transition={{ duration: 0.24, ease: "easeOut" }}
                    className="grid gap-3"
                  >
                  {depositMethod === "instant" ? (
                    <InstantWalletDeposit
                      network={network}
                      onVerified={async (amount) => {
                        setMessage(
                          amount > 0
                            ? `${formatWalletUsdt(amount)} ${walletDepositAssetLabel(network)} credited.`
                            : "Deposit already credited.",
                        );
                        await load({ force: true });
                      }}
                    />
                  ) : (
                    <section className="rounded-[1.5rem] border border-sidebar-border/70 bg-[linear-gradient(180deg,rgba(255,255,255,0.88),rgba(251,250,246,0.76))] p-5 shadow-[0_24px_70px_-54px_rgba(12,40,24,0.48)] backdrop-blur dark:border-emerald-400/15 dark:bg-[linear-gradient(180deg,rgba(255,255,255,0.055),rgba(255,255,255,0.025))] sm:rounded-[2rem] sm:p-6 lg:p-7">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-sidebar-primary sm:text-xs">
                            Address
                          </p>
                          <h2 className="mt-1.5 text-xl font-semibold text-sidebar-foreground sm:text-2xl">
                            Send {activeNetwork.asset}
                          </h2>
                        </div>
                        <span className="inline-flex w-fit shrink-0 items-center gap-2 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-100 dark:bg-emerald-400/10 dark:text-emerald-200 dark:ring-emerald-400/20 sm:px-3">
                          <Image
                            src={activeNetwork.logo}
                            alt=""
                            width={14}
                            height={14}
                            className="h-3.5 w-3.5 object-contain"
                          />
                          {walletDepositRouteLabel(network)}
                        </span>
                      </div>

                      <div className="mt-5 grid items-start gap-5 lg:grid-cols-[minmax(190px,260px)_1fr]">
                        <m.div
                          key={activeQr || network}
                          initial={prefersReducedMotion ? false : { opacity: 0.75, scale: 0.985 }}
                          animate={prefersReducedMotion ? undefined : { opacity: 1, scale: 1 }}
                          transition={{ duration: 0.22, ease: "easeOut" }}
                          className="relative mx-auto w-full max-w-[190px] rounded-[1.65rem] bg-[linear-gradient(145deg,rgba(255,255,255,0.98),rgba(245,249,246,0.94))] p-[1px] shadow-[0_20px_54px_-42px_rgba(12,40,24,0.64)] ring-1 ring-slate-950/5 dark:bg-[linear-gradient(145deg,rgba(255,255,255,0.16),rgba(255,255,255,0.07)_48%,rgba(255,255,255,0.03))] dark:shadow-[0_24px_70px_-52px_rgba(0,0,0,0.85)] dark:ring-white/10 sm:max-w-[218px] lg:mx-0"
                        >
                          <div className="pointer-events-none absolute -inset-5 rounded-[2.2rem] bg-slate-950/5 blur-2xl dark:bg-white/5" />
                          <div className="relative rounded-[1.6rem] bg-white p-2.5 shadow-[inset_0_0_0_1px_rgba(15,23,42,0.06),0_1px_0_rgba(255,255,255,0.9)] dark:bg-white dark:shadow-[inset_0_0_0_1px_rgba(15,23,42,0.08),0_18px_42px_-30px_rgba(0,0,0,0.9)]">
                            <div className="pointer-events-none absolute inset-2 rounded-[1.3rem] border border-slate-950/5" />
                            <div className="relative aspect-square overflow-hidden rounded-[1.2rem] bg-white p-3">
                              {activeQr ? (
                                <Image
                                  src={activeQr}
                                  alt={`${activeNetwork.label} deposit QR`}
                                  fill
                                  unoptimized
                                  sizes="(max-width: 768px) 210px, 240px"
                                  className="object-contain p-1.5"
                                  priority
                                />
                              ) : (
                                <div className="flex h-full w-full items-center justify-center rounded-2xl bg-sidebar-accent text-center text-xs font-semibold text-sidebar-foreground/55 dark:bg-slate-950/10 dark:text-slate-500">
                                  QR not configured
                                </div>
                              )}
                            </div>
                          </div>
                        </m.div>

                        <div className="min-w-0 space-y-4">
                          <div>
                            <div className="mb-2 flex items-center justify-between gap-3">
                            <Label className="text-sm font-semibold text-sidebar-foreground/75">
                              {userAddresses?.[network!] ? "Your Deposit Address" : "AMOTCX Address"}
                            </Label>
                            {userAddresses?.[network!] && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 ring-1 ring-emerald-100 dark:bg-emerald-400/10 dark:text-emerald-200 dark:ring-emerald-400/20">
                                <ShieldCheck className="h-3 w-3" />
                                Unique to you
                              </span>
                            )}
                            </div>
                            <div className="relative">
                              <Input
                                readOnly
                                value={activeAddress || "Deposit address is not configured"}
                                className="h-12 min-w-0 truncate rounded-2xl border-sidebar-border bg-white/95 pr-24 font-mono text-xs shadow-[0_12px_26px_-24px_rgba(12,40,24,0.6)] transition-all focus-visible:ring-sidebar-primary/30 dark:bg-black/20 sm:h-14 sm:pr-28"
                              />
                              <button
                                type="button"
                                onClick={copyAddress}
                                disabled={!activeAddress}
                                className="absolute right-2 top-1/2 inline-flex h-9 -translate-y-1/2 items-center gap-1.5 rounded-xl bg-emerald-50 px-2.5 text-xs font-semibold text-sidebar-primary shadow-sm ring-1 ring-emerald-100 transition-all duration-200 hover:bg-emerald-100 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50 dark:bg-emerald-400/10 dark:text-emerald-200 dark:ring-emerald-400/25 sm:h-10 sm:gap-2 sm:px-3 sm:text-sm"
                                aria-label="Copy deposit address"
                              >
                                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                                <span>{copied ? "Copied" : "Copy"}</span>
                              </button>
                            </div>
                          </div>

                          {!loading && !hasWalletSettings && (
                            <DashboardAlert
                              title="Deposit address unavailable"
                              description="Contact support before sending funds."
                            />
                          )}

                          <div className="rounded-2xl border border-amber-200/70 bg-amber-50/70 p-3.5 text-xs text-amber-950 shadow-sm dark:border-amber-300/15 dark:bg-amber-400/10 dark:text-amber-100 sm:text-sm">
                            <div className="flex gap-3">
                              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-200" />
                              <p className="leading-6">
                                Send only {activeNetwork.asset} on {walletDepositRouteLabel(network)}.
                              </p>
                            </div>
                          </div>

                          <div className="grid grid-cols-3 gap-1.5 rounded-2xl border border-sidebar-border/65 bg-white/52 p-2.5 dark:bg-black/14">
                            {depositSteps.map((step, index) => {
                              const StepIcon = step.icon;
                              return (
                                <div key={step.title} className="min-w-0 text-center">
                                  <span className="mx-auto flex h-8 w-8 items-center justify-center rounded-full bg-sidebar-primary text-white shadow-[0_10px_24px_-18px_rgba(12,94,55,0.8)]">
                                    <StepIcon className="h-3.5 w-3.5" />
                                  </span>
                                  <p className="mt-1.5 truncate text-[11px] font-semibold text-sidebar-foreground">
                                    {step.title}
                                  </p>
                                  <p className="hidden text-[10px] text-sidebar-foreground/45 sm:block">
                                    {index + 1}. {step.text}
                                  </p>
                                </div>
                              );
                            })}
                          </div>

                          {/* Auto-detect deposit notice */}
                          {userAddresses?.[network!] && (
                            <div className="mt-3 rounded-2xl border border-emerald-200/70 bg-emerald-50/70 p-3.5 text-xs text-emerald-900 shadow-sm dark:border-emerald-400/15 dark:bg-emerald-400/10 dark:text-emerald-100 sm:text-sm">
                              <div className="flex items-center gap-3">
                                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-100 dark:bg-emerald-400/20">
                                  <Zap className="h-4 w-4 text-emerald-700 dark:text-emerald-200" />
                                </div>
                                <div>
                                  <p className="font-semibold">Auto-detection enabled</p>
                                  <p className="mt-0.5 text-emerald-800/70 dark:text-emerald-200/70">Your balance will update automatically within seconds of your deposit confirming on-chain.</p>
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>

                      <div className={cn(
                        "mt-5 rounded-[1.35rem] border border-sidebar-border/70 bg-white/62 p-4 shadow-sm dark:bg-black/14 sm:p-5",
                        error && "border-rose-200/70 dark:border-rose-400/20",
                      )}>
                        <div className="flex items-center justify-between gap-3">
                          <div>
                            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-sidebar-primary">
                              Verify
                            </p>
                            <h3 className="mt-1 text-lg font-semibold text-sidebar-foreground">
                              Paste transaction hash
                            </h3>
                          </div>
                          {message && (
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-100 dark:bg-emerald-400/10 dark:text-emerald-200 dark:ring-emerald-400/20">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Verified
                            </span>
                          )}
                        </div>

                        <div className="mt-4 grid gap-2 sm:grid-cols-[1fr_auto]">
                          <Input
                            value={txHash}
                            onChange={(event) => setTxHash(event.target.value)}
                            onBlur={() => setTxHash((value) => value.trim())}
                                placeholder="TX hash"
                            className="h-[52px] min-h-[52px] rounded-2xl border-sidebar-border bg-white/90 px-4 font-mono text-sm shadow-sm transition-all focus-visible:ring-sidebar-primary/30 dark:bg-black/20"
                            aria-label="Transaction hash"
                          />
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() => void pasteTxHash()}
                            className="h-[52px] min-h-[52px] rounded-2xl border-sidebar-border px-5 transition-all duration-200 active:scale-[0.98]"
                          >
                            <ClipboardPaste className="mr-2 h-4 w-4" />
                            Paste
                          </Button>
                        </div>

                        <AnimatePresence>
                          {submitting && (
                            <m.div
                              initial={motionInitial}
                              animate={motionEnter}
                              exit={motionExit}
                              transition={{ duration: 0.2 }}
                              className="mt-3 rounded-2xl border border-emerald-200/70 bg-emerald-50/65 p-3.5 text-sm text-emerald-900 shadow-sm dark:border-emerald-400/15 dark:bg-emerald-400/10 dark:text-emerald-100"
                            >
                              <div className="flex items-center gap-2 font-semibold">
                                <Loader2 className="h-4 w-4 animate-spin" />
                                Verifying
                              </div>
                              <div className="mt-2 grid gap-2 sm:grid-cols-3">
                                {["Hash", "Network", "Credit"].map((item) => (
                                  <span
                                    key={item}
                                    className="rounded-full bg-white/70 px-3 py-1.5 text-xs font-semibold text-emerald-800 ring-1 ring-emerald-100 dark:bg-black/20 dark:text-emerald-100 dark:ring-emerald-400/15"
                                  >
                                    {item}
                                  </span>
                                ))}
                              </div>
                            </m.div>
                          )}
                        </AnimatePresence>

                        {message && (
                          <DashboardAlert tone="success" title={message} />
                        )}
                        {error && (
                          <DashboardAlert title={error} />
                        )}

                        <Button
                          onClick={() => void submitDeposit()}
                          disabled={submitting || !txHash.trim() || !activeAddress}
                          className="mt-4 h-[52px] min-h-[52px] w-full rounded-2xl bg-sidebar-primary text-white shadow-[0_18px_34px_-24px_rgba(12,94,55,0.7)] transition-all duration-200 hover:bg-sidebar-primary/90 active:scale-[0.985] disabled:scale-100"
                        >
                          {submitting ? (
                            <span className="inline-flex items-center gap-2">
                              <Loader2 className="h-4 w-4 animate-spin" />
                              Verifying...
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-2">
                              <ShieldCheck className="h-4 w-4" />
                              Verify deposit
                            </span>
                          )}
                        </Button>
                      </div>
                    </section>
                  )}
                  </m.div>
                </m.section>
                )}
                </AnimatePresence>
              </m.div>
            ) : (
              <m.section
                key="history"
                initial={motionInitial}
                animate={motionEnter}
                exit={motionExit}
                transition={{ duration: 0.24, ease: "easeOut" }}
                className="rounded-[1.5rem] border border-sidebar-border/70 bg-white/76 p-4 shadow-[0_24px_70px_-54px_rgba(12,40,24,0.42)] backdrop-blur dark:border-emerald-400/15 dark:bg-white/[0.035] sm:rounded-[2rem] sm:p-5 lg:p-6"
              >
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-sidebar-primary sm:text-xs">
                      Activity
                    </p>
                    <h2 className="mt-1.5 text-xl font-semibold text-sidebar-foreground sm:text-2xl">
                      Timeline
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => void load()}
                    className="inline-flex items-center gap-1.5 rounded-full border border-sidebar-border bg-white/70 px-3 py-2 text-xs font-semibold text-sidebar-foreground/60 transition-all duration-200 hover:text-sidebar-foreground active:scale-[0.98] dark:bg-white/5"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Refresh
                  </button>
                </div>

                <div className="mt-5">
                  {loading ? (
                    <div className="grid gap-3 sm:grid-cols-2">
                      {Array.from({ length: 4 }).map((_, index) => (
                        <Skeleton key={index} className="premium-shimmer h-24 rounded-3xl" />
                      ))}
                    </div>
                  ) : overview.transactions.length ? (
                    <div className="grid gap-3 lg:grid-cols-2">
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
                            className="group rounded-3xl border border-sidebar-border/65 bg-white/68 p-4 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_16px_38px_-34px_rgba(12,40,24,0.55)] dark:bg-black/15"
                          >
                            <div className="flex items-start gap-3">
                              <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ring-1", meta.className)}>
                                <Icon className="h-5 w-5" />
                              </span>
                              <div className="min-w-0 flex-1">
                                <div className="flex items-start justify-between gap-3">
                                  <div className="min-w-0">
                                    <p className="font-semibold text-sidebar-foreground">
                                      {meta.label}
                                    </p>
                                    <p className="mt-1 text-xs text-sidebar-foreground/50">
                                      {transactionLabel}
                                      {entry.tx_hash ? ` · ${truncateHash(entry.tx_hash)}` : ""}
                                    </p>
                                    {routeLabel && (
                                      <span
                                        className={cn(
                                          "mt-2 inline-flex rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.08em] ring-1",
                                          entry.network === "base"
                                            ? "bg-[#0052ff]/10 text-[#0052ff] ring-[#0052ff]/15 dark:bg-[#0052ff]/18 dark:text-blue-100 dark:ring-[#0052ff]/30"
                                            : "bg-sidebar-accent text-sidebar-foreground/55 ring-sidebar-border",
                                        )}
                                      >
                                        {routeLabel}
                                      </span>
                                    )}
                                  </div>
                                  <p
                                    className={cn(
                                      "financial-nums shrink-0 text-right text-sm font-bold",
                                      positive ? "text-emerald-700 dark:text-emerald-200" : "text-sidebar-foreground",
                                    )}
                                  >
                                    {positive ? "+" : ""}
                                    {formatWalletUsdt(Number(entry.amount))} {walletDepositAssetLabel(entry.network)}
                                  </p>
                                </div>
                                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-sidebar-border/55 pt-3">
                                  <span className="rounded-full bg-sidebar-accent px-2.5 py-1 text-[11px] font-semibold text-sidebar-foreground/55">
                                    {formatRelativeTime(entry.created_at)}
                                  </span>
                                  <span className="financial-nums text-xs text-sidebar-foreground/45">
                                    {formatWalletDollarBalance(Number(entry.balance_after))}
                                  </span>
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
                      title="No wallet activity yet"
                      description="Deposits, credits, and balance updates will appear here."
                    />
                  )}
                </div>
              </m.section>
            )}
          </AnimatePresence>
        </div>

        <div
          aria-live="polite"
          className={cn(
            "pointer-events-none fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-full bg-sidebar-foreground px-4 py-2 text-sm font-semibold text-background shadow-2xl transition-all duration-200",
            copied ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0",
          )}
        >
          Address copied
        </div>
      </div>
    </LazyMotion>
  );
}
