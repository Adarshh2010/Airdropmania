"use client";

import { useEffect, useMemo, useRef, useState } from "react";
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
  ChevronDown,
  ClipboardPaste,
  Copy,
  History,
  Loader2,
  PlusCircle,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Wallet,
} from "lucide-react";
import { AnimatePresence, LazyMotion, domAnimation, m, useReducedMotion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { useRate } from "@/components/rate-provider";
import { fetchWalletDepositConfig } from "@/lib/db/settings";
import {
  fetchWalletOverview,
  formatWalletUsdt,
  clearWalletOverviewCache,
  normalizeWalletTxHash,
  submitWalletDeposit,
  walletTransactionLabel,
  type WalletDepositNetwork,
  type WalletOverview,
} from "@/lib/db/wallet";
import type { WalletDepositConfig } from "@/lib/wallet/deposit-config";
import { formatDateTime, truncateHash } from "@/lib/db/format";
import { cn } from "@/lib/utils";

type WalletView = "deposit" | "history";

type NetworkCard = {
  id: WalletDepositNetwork;
  label: string;
  description: string;
  token: string;
  status: string;
  fee: string;
  speed: string;
  logo: string;
  iconClassName: string;
};

const networks: NetworkCard[] = [
  {
    id: "trc20",
    label: "TRC20",
    description: "Fast & Low Cost",
    token: "USDT",
    status: "Active",
    fee: "Lowest fee",
    speed: "Fast",
    logo: "/chains/trc.png",
    iconClassName: "bg-rose-50 text-rose-600 ring-rose-100 dark:bg-rose-400/10 dark:text-rose-200 dark:ring-rose-400/20",
  },
  {
    id: "bep20",
    label: "BEP20",
    description: "Low Fee Network",
    token: "USDT",
    status: "Active",
    fee: "Low fee",
    speed: "Fast",
    logo: "/chains/bnb.png",
    iconClassName: "bg-amber-50 text-amber-600 ring-amber-100 dark:bg-amber-400/10 dark:text-amber-200 dark:ring-amber-400/20",
  },
  {
    id: "erc20",
    label: "ERC20",
    description: "Most Secure",
    token: "USDT",
    status: "Active",
    fee: "Higher gas",
    speed: "Standard",
    logo: "/chains/eth.png",
    iconClassName: "bg-slate-50 text-slate-700 ring-slate-100 dark:bg-white/10 dark:text-slate-100 dark:ring-white/10",
  },
  {
    id: "sol",
    label: "SOL",
    description: "Solana Network",
    token: "USDT",
    status: "Active",
    fee: "Low fee",
    speed: "Fast",
    logo: "/chains/sol.png",
    iconClassName: "bg-cyan-50 text-cyan-700 ring-cyan-100 dark:bg-cyan-400/10 dark:text-cyan-100 dark:ring-cyan-400/20",
  },
];

const depositSteps = [
  {
    title: "Send",
    text: "Deposit USDT",
    icon: ArrowDownCircle,
  },
  {
    title: "Confirm",
    text: "Network finalizes",
    icon: Activity,
  },
  {
    title: "Verify",
    text: "Paste TX hash",
    icon: ClipboardPaste,
  },
  {
    title: "Credited",
    text: "Funds added",
    icon: CheckCircle2,
  },
];

const trustItems = [
  "Secure blockchain verification",
  "Protected deposit flow",
  "Supported networks",
  "Live verification system",
];

const walletFaqs = [
  {
    question: "How long does deposit verification take?",
    answer: "Most verified deposits appear after the selected network confirms the transaction and the TX hash passes AMOTCX checks.",
  },
  {
    question: "What happens if I use the wrong network?",
    answer: "Wrong-network deposits may need manual support. Always send USDT only on the selected network shown on this page.",
  },
  {
    question: "Can I reuse a transaction hash?",
    answer: "No. Each blockchain transaction can be verified once to prevent duplicate wallet credits.",
  },
];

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
  const [network, setNetwork] = useState<WalletDepositNetwork>("trc20");
  const [txHash, setTxHash] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [activeView, setActiveView] = useState<WalletView>("deposit");
  const [openFaq, setOpenFaq] = useState(0);
  const copyTimeoutRef = useRef<number | null>(null);

  const activeNetwork = useMemo(
    () => networks.find((item) => item.id === network) ?? networks[0],
    [network],
  );
  const activeAddress = depositConfig?.[network]?.address ?? "";
  const activeQr = depositConfig?.[network]?.qr ?? "";
  const inrEquivalent = overview.balance * rate;
  const hasWalletSettings = Boolean(activeAddress && activeQr);
  const motionInitial = prefersReducedMotion ? false : { opacity: 0, y: 12 };
  const motionEnter = prefersReducedMotion ? undefined : { opacity: 1, y: 0 };
  const motionExit = prefersReducedMotion ? undefined : { opacity: 0, y: 8 };

  async function load(options?: { force?: boolean }) {
    setLoading(true);
    setError(null);
    try {
      const [config, wallet] = await Promise.all([
        fetchWalletDepositConfig(),
        fetchWalletOverview(options),
      ]);
      setDepositConfig(config);
      setOverview(wallet);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load wallet.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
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
      setError("Clipboard access blocked. Paste the TX hash manually.");
    }
  }

  async function submitDeposit() {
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
        `Funds added successfully. ${formatWalletUsdt(
          Number(result.deposit?.amount ?? 0),
        )} USDT credited.`,
      );
      clearWalletOverviewCache();
      await load({ force: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Deposit verification failed.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <LazyMotion features={domAnimation}>
      <div className="min-h-screen w-full max-w-full overflow-x-hidden bg-[var(--dashboard-bg)] p-3 sm:p-6 lg:p-8">
        <div className="mx-auto max-w-7xl space-y-3 sm:space-y-5 lg:space-y-6">
          <m.section
            initial={motionInitial}
            animate={motionEnter}
            transition={{ duration: 0.28, ease: "easeOut" }}
            className="relative overflow-hidden rounded-[1.5rem] border border-sidebar-border/70 bg-[radial-gradient(circle_at_top_left,rgba(16,185,129,0.14),transparent_34%),linear-gradient(135deg,rgba(255,255,255,0.94),rgba(247,250,247,0.82))] p-4 shadow-[0_24px_70px_-52px_rgba(12,40,24,0.55)] dark:border-emerald-400/15 dark:bg-[radial-gradient(circle_at_top_left,rgba(16,185,129,0.16),transparent_34%),linear-gradient(135deg,rgba(6,18,13,0.97),rgba(2,8,6,0.94))] sm:rounded-[2rem] sm:p-6 lg:p-7"
          >
            <div className="pointer-events-none absolute -right-14 -top-16 h-48 w-48 rounded-full bg-emerald-300/16 blur-3xl dark:bg-emerald-400/12" />
            <div className="relative grid gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(320px,0.8fr)] lg:items-end">
              <div className="min-w-0">
                <p className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-100 dark:bg-emerald-400/10 dark:text-emerald-200 dark:ring-emerald-400/25">
                  <Wallet className="h-3.5 w-3.5" />
                  AMOTCX Wallet
                </p>
                <div className="mt-4 min-h-[96px] sm:min-h-[108px]">
                  <p className="text-sm font-semibold text-sidebar-foreground/58">
                    Available Balance
                  </p>
                  {loading ? (
                    <div className="mt-3 space-y-3">
                      <Skeleton className="h-11 w-56 rounded-2xl" />
                      <Skeleton className="h-5 w-32 rounded-full" />
                    </div>
                  ) : (
                    <>
                      <p className="mt-2 text-[2.75rem] font-bold leading-none tracking-tight text-sidebar-foreground sm:text-5xl lg:text-6xl">
                        {formatWalletUsdt(overview.balance)} USDT
                      </p>
                      <p className="mt-2 text-base text-sidebar-foreground/58">
                        {rateLoading ? "Live INR value loading..." : `≈ ${formatInr(inrEquivalent)}`}
                      </p>
                    </>
                  )}
                </div>
              </div>

              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1">
                <div className="rounded-2xl border border-white/70 bg-white/70 p-3 shadow-sm backdrop-blur dark:border-white/10 dark:bg-white/[0.06] sm:rounded-3xl sm:p-4">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-sidebar-foreground/45 sm:text-xs">
                    Wallet Status
                  </p>
                  <div className="mt-2 flex items-center justify-between gap-3">
                    <p className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-700 dark:text-emerald-200">
                      <span className="h-2 w-2 rounded-full bg-emerald-500 shadow-[0_0_0_5px_rgba(16,185,129,0.12)]" />
                      Wallet Active
                    </p>
                    <span className="text-xs font-semibold text-sidebar-foreground/50">
                      USDT
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 lg:grid-cols-1">
                  <button
                    type="button"
                    onClick={() => setActiveView("deposit")}
                    className="flex min-h-12 items-center justify-between rounded-2xl bg-sidebar-primary px-3 text-sm font-semibold text-white shadow-[0_18px_38px_-28px_rgba(12,94,55,0.9)] transition-all duration-200 hover:scale-[1.015] active:scale-[0.985] sm:px-4"
                  >
                    <span className="truncate">Deposit USDT</span>
                    <ArrowDownCircle className="h-4 w-4" />
                  </button>
                  <Link
                    href="/create-order"
                    className="flex min-h-12 items-center justify-between rounded-2xl border border-sidebar-border bg-white/72 px-3 text-sm font-semibold text-sidebar-foreground/70 shadow-sm transition-all duration-200 hover:scale-[1.015] hover:border-sidebar-primary/35 hover:text-sidebar-primary active:scale-[0.985] dark:border-white/10 dark:bg-white/[0.04] dark:text-sidebar-foreground/72 dark:hover:border-emerald-400/35 dark:hover:text-emerald-200 sm:px-4"
                  >
                    <span className="truncate">Withdraw</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </div>
            </div>

            <div className="relative mt-5 hidden gap-2 lg:grid lg:grid-cols-4">
              {trustItems.map((item) => (
                <div
                  key={item}
                  className="flex items-center gap-2 rounded-2xl border border-white/65 bg-white/58 px-3 py-2 text-xs font-semibold text-sidebar-foreground/62 shadow-sm backdrop-blur dark:border-white/10 dark:bg-white/[0.045] dark:text-sidebar-foreground/70"
                >
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-sidebar-primary" />
                  <span className="min-w-0 truncate">{item}</span>
                </div>
              ))}
            </div>
          </m.section>

          <section className="rounded-[1.35rem] border border-sidebar-border/70 bg-white/72 p-2.5 shadow-[0_18px_52px_-44px_rgba(12,40,24,0.52)] backdrop-blur dark:border-emerald-400/15 dark:bg-white/[0.035] sm:rounded-[2rem] sm:p-4">
            <div className="flex items-center justify-between gap-3 px-1 pb-2 sm:px-2">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-sidebar-primary">
                  Deposit Network
                </p>
                <h2 className="mt-1 text-base font-semibold text-sidebar-foreground sm:text-xl">
                  Choose where you will send USDT
                </h2>
              </div>
              <p className="hidden rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-100 dark:bg-emerald-400/10 dark:text-emerald-200 dark:ring-emerald-400/20 sm:block">
                4 supported
              </p>
            </div>

            <div className="flex gap-2 overflow-x-auto rounded-2xl bg-sidebar-accent/60 p-1 [-webkit-overflow-scrolling:touch] [scrollbar-width:none] dark:bg-black/18 sm:grid sm:grid-cols-4 sm:overflow-visible [&::-webkit-scrollbar]:hidden">
              {networks.map((item) => {
                const selected = network === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setNetwork(item.id);
                      setMessage(null);
                      setError(null);
                    }}
                    className={cn(
                      "relative min-w-[154px] overflow-hidden rounded-[1.15rem] px-3 py-3 text-left transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-primary/40 active:scale-[0.985] sm:min-w-0 sm:px-4",
                      selected
                        ? "text-sidebar-foreground shadow-[0_18px_40px_-32px_rgba(12,94,55,0.75)]"
                        : "text-sidebar-foreground/64 hover:bg-white/45 dark:hover:bg-white/[0.04]",
                    )}
                  >
                    {selected && (
                      <m.span
                        layoutId="wallet-network-segment"
                        className="absolute inset-0 rounded-[1.15rem] border border-sidebar-primary/40 bg-white shadow-sm dark:border-emerald-400/25 dark:bg-emerald-400/8"
                        transition={{ type: "spring", stiffness: 420, damping: 36 }}
                      />
                    )}
                    <span className="relative flex items-center gap-3">
                      <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl ring-1", item.iconClassName)}>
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
                          {item.fee} · {item.speed}
                        </span>
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          <div className="grid grid-cols-2 gap-2 rounded-2xl border border-sidebar-border bg-white/72 p-1 shadow-sm backdrop-blur dark:border-emerald-400/15 dark:bg-white/[0.04]">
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
                      transition={{ type: "spring", stiffness: 430, damping: 36 }}
                    />
                  )}
                  <span className="relative inline-flex items-center gap-2">
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>

          <AnimatePresence mode="wait">
            {activeView === "deposit" ? (
              <m.div
                key="deposit"
                initial={motionInitial}
                animate={motionEnter}
                exit={motionExit}
                transition={{ duration: 0.24, ease: "easeOut" }}
                className="grid gap-3 lg:grid-cols-[minmax(0,1.05fr)_minmax(320px,0.75fr)]"
              >
                <section className="rounded-[1.5rem] border border-sidebar-border/70 bg-[linear-gradient(180deg,rgba(255,255,255,0.88),rgba(251,250,246,0.76))] p-4 shadow-[0_24px_70px_-54px_rgba(12,40,24,0.48)] backdrop-blur dark:border-emerald-400/15 dark:bg-[linear-gradient(180deg,rgba(255,255,255,0.055),rgba(255,255,255,0.025))] sm:rounded-[2rem] sm:p-5 lg:p-6">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-sidebar-primary sm:text-xs">
                        Your Deposit Address
                      </p>
                      <h2 className="mt-1.5 text-xl font-semibold text-sidebar-foreground sm:text-2xl">
                        Add USDT on {activeNetwork.label}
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
                      {activeNetwork.label}
                    </span>
                  </div>

                  <div className="mt-5 grid items-start gap-4 lg:grid-cols-[minmax(190px,260px)_1fr]">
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

                    <div className="min-w-0 space-y-3">
                      <div>
                        <div className="mb-2 flex items-center justify-between gap-3">
                          <Label className="text-sm font-semibold text-sidebar-foreground/75">
                            Wallet address
                          </Label>
                          <span className="hidden text-xs text-sidebar-foreground/45 sm:inline">
                            Full address is copied
                          </span>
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
                            className="absolute right-2 top-1/2 inline-flex h-9 -translate-y-1/2 items-center gap-1.5 rounded-xl bg-emerald-50 px-2.5 text-xs font-semibold text-sidebar-primary shadow-sm ring-1 ring-emerald-100 transition-all duration-200 hover:scale-[1.02] hover:bg-emerald-100 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50 dark:bg-emerald-400/10 dark:text-emerald-200 dark:ring-emerald-400/25 sm:h-10 sm:gap-2 sm:px-3 sm:text-sm"
                            aria-label="Copy deposit address"
                          >
                            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                            <span>{copied ? "Copied" : "Copy"}</span>
                          </button>
                        </div>
                      </div>

                      {!loading && !hasWalletSettings && (
                        <p className="rounded-2xl bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800 ring-1 ring-rose-100 dark:bg-rose-400/10 dark:text-rose-100 dark:ring-rose-400/20">
                          Deposit wallet settings are missing for {activeNetwork.label}. Please contact support.
                        </p>
                      )}

                      <div className="rounded-2xl border border-amber-200/70 bg-amber-50/70 p-3 text-xs text-amber-950 shadow-sm dark:border-amber-300/15 dark:bg-amber-400/10 dark:text-amber-100 sm:p-4 sm:text-sm">
                        <div className="flex gap-3">
                          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-200" />
                          <p className="leading-6">
                            Send only USDT on {activeNetwork.label}. Deposits on another network may need manual support.
                          </p>
                        </div>
                      </div>

                      <div className="grid grid-cols-4 gap-1.5 rounded-2xl border border-sidebar-border/65 bg-white/52 p-2 dark:bg-black/14">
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
                    </div>
                  </div>

                  <div className={cn("mt-5 rounded-[1.35rem] border border-sidebar-border/70 bg-white/62 p-3 shadow-sm dark:bg-black/14 sm:p-4", error && "motion-safe:animate-pulse")}>
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-sidebar-primary">
                          Verification
                        </p>
                        <h3 className="mt-1 text-lg font-semibold text-sidebar-foreground">
                          Confirm your deposit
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
                        placeholder="Paste TX hash after sending USDT"
                        className="h-[52px] min-h-[52px] rounded-2xl border-sidebar-border bg-white/90 px-4 font-mono text-sm shadow-sm transition-all focus-visible:ring-sidebar-primary/30 dark:bg-black/20"
                        aria-label="Transaction hash"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => void pasteTxHash()}
                        className="h-[52px] min-h-[52px] rounded-2xl border-sidebar-border px-5 transition-all duration-200 hover:scale-[1.02] active:scale-[0.98]"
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
                          className="mt-3 rounded-2xl border border-emerald-200/70 bg-emerald-50/65 p-3 text-sm text-emerald-900 shadow-sm dark:border-emerald-400/15 dark:bg-emerald-400/10 dark:text-emerald-100"
                        >
                          <div className="flex items-center gap-2 font-semibold">
                            <Loader2 className="h-4 w-4 animate-spin" />
                            Blockchain verification in progress
                          </div>
                          <div className="mt-2 grid gap-2 sm:grid-cols-3">
                            {["Reading hash", "Checking network", "Confirming credit"].map((item) => (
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
                      <p className="mt-3 flex items-start gap-3 rounded-2xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800 ring-1 ring-emerald-100 dark:bg-emerald-400/10 dark:text-emerald-100 dark:ring-emerald-400/20">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                        {message}
                      </p>
                    )}
                    {error && (
                      <p className="mt-3 flex items-start gap-3 rounded-2xl bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800 ring-1 ring-rose-100 dark:bg-rose-400/10 dark:text-rose-100 dark:ring-rose-400/20">
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                        {error}
                      </p>
                    )}

                    <Button
                      onClick={() => void submitDeposit()}
                      disabled={submitting || !txHash.trim() || !activeAddress}
                      className="mt-4 h-[52px] min-h-[52px] w-full rounded-2xl bg-sidebar-primary text-white shadow-[0_18px_34px_-24px_rgba(12,94,55,0.8)] transition-all duration-200 hover:scale-[1.01] hover:bg-sidebar-primary/90 active:scale-[0.985] disabled:scale-100"
                    >
                      {submitting ? (
                        <span className="inline-flex items-center gap-2">
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Verifying...
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-2">
                          <PlusCircle className="h-4 w-4" />
                          Verify Deposit
                        </span>
                      )}
                    </Button>
                  </div>
                </section>

                <section className="rounded-[1.5rem] border border-sidebar-border/70 bg-white/72 p-4 shadow-[0_24px_70px_-54px_rgba(12,40,24,0.42)] backdrop-blur dark:border-emerald-400/15 dark:bg-white/[0.035] sm:rounded-[2rem] sm:p-5 lg:p-6">
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-50 text-sidebar-primary ring-1 ring-emerald-100 dark:bg-emerald-400/10 dark:text-emerald-200 dark:ring-emerald-400/20">
                      <Sparkles className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-sidebar-primary">
                        How it works
                      </p>
                      <h2 className="text-lg font-semibold text-sidebar-foreground">
                        Verified funding
                      </h2>
                    </div>
                  </div>
                  <div className="mt-4 space-y-2">
                    {depositSteps.map((step, index) => {
                      const StepIcon = step.icon;
                      return (
                        <div
                          key={step.title}
                          className="flex items-center gap-3 rounded-2xl border border-sidebar-border/65 bg-white/58 p-3 dark:bg-black/14"
                        >
                          <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-sidebar-primary text-white shadow-[0_10px_24px_-18px_rgba(12,94,55,0.8)]">
                            <StepIcon className="h-4 w-4" />
                            <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-white text-[10px] font-bold text-sidebar-primary ring-1 ring-emerald-100 dark:bg-emerald-950 dark:ring-emerald-400/20">
                              {index + 1}
                            </span>
                          </span>
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-sidebar-foreground">
                              {step.text}
                            </p>
                            <p className="text-xs text-sidebar-foreground/52">
                              {step.title}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="mt-4 rounded-2xl border border-sidebar-border/65 bg-white/58 p-3 dark:bg-black/14">
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-sm font-semibold text-sidebar-foreground">
                        Deposit FAQ
                      </p>
                      <button
                        type="button"
                        onClick={() => setOpenFaq(openFaq === -1 ? 0 : -1)}
                        className="rounded-full border border-sidebar-border bg-white/70 px-3 py-1 text-xs font-semibold text-sidebar-foreground/60 transition hover:text-sidebar-foreground dark:bg-white/5"
                      >
                        {openFaq === -1 ? "Show" : "Hide"}
                      </button>
                    </div>
                    {openFaq !== -1 && (
                      <div className="mt-3 space-y-2">
                        {walletFaqs.map((faq, index) => {
                          const selected = openFaq === index;
                          return (
                            <button
                              key={faq.question}
                              type="button"
                              onClick={() => setOpenFaq(selected ? -1 : index)}
                              className="w-full rounded-2xl border border-sidebar-border/65 bg-white/66 p-3 text-left transition-all duration-200 hover:border-sidebar-primary/30 dark:bg-black/16"
                            >
                              <span className="flex items-center justify-between gap-3 text-sm font-semibold text-sidebar-foreground">
                                {faq.question}
                                <ChevronDown className={cn("h-4 w-4 shrink-0 transition-transform", selected && "rotate-180")} />
                              </span>
                              {selected && (
                                <span className="mt-2 block text-xs leading-5 text-sidebar-foreground/56">
                                  {faq.answer}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </section>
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
                      Activity Feed
                    </p>
                    <h2 className="mt-1.5 text-xl font-semibold text-sidebar-foreground sm:text-2xl">
                      Wallet timeline
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => void load()}
                    className="inline-flex items-center gap-1.5 rounded-full border border-sidebar-border bg-white/70 px-3 py-2 text-xs font-semibold text-sidebar-foreground/60 transition-all duration-200 hover:scale-[1.02] hover:text-sidebar-foreground active:scale-[0.98] dark:bg-white/5"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Refresh
                  </button>
                </div>

                <div className="mt-5">
                  {loading ? (
                    <div className="grid gap-3 sm:grid-cols-2">
                      {Array.from({ length: 4 }).map((_, index) => (
                        <Skeleton key={index} className="h-24 rounded-3xl" />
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
                                  </div>
                                  <p
                                    className={cn(
                                      "shrink-0 text-right text-sm font-bold",
                                      positive ? "text-emerald-700 dark:text-emerald-200" : "text-sidebar-foreground",
                                    )}
                                  >
                                    {positive ? "+" : ""}
                                    {formatWalletUsdt(Number(entry.amount))} USDT
                                  </p>
                                </div>
                                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-sidebar-border/55 pt-3">
                                  <span className="rounded-full bg-sidebar-accent px-2.5 py-1 text-[11px] font-semibold text-sidebar-foreground/55">
                                    {formatRelativeTime(entry.created_at)}
                                  </span>
                                  <span className="text-xs text-sidebar-foreground/45">
                                    Balance after {formatWalletUsdt(Number(entry.balance_after))} USDT
                                  </span>
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="rounded-[1.75rem] border border-dashed border-sidebar-border bg-white/45 p-8 text-center dark:bg-black/10">
                      <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-emerald-50 text-sidebar-primary ring-1 ring-emerald-100 dark:bg-emerald-400/10 dark:text-emerald-200 dark:ring-emerald-400/20">
                        <ShieldCheck className="h-8 w-8" />
                      </div>
                      <p className="mt-5 font-semibold text-sidebar-foreground">
                        No wallet activity yet
                      </p>
                      <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-sidebar-foreground/55">
                        Verified deposits and wallet-funded sell orders will appear here as a clean timeline.
                      </p>
                    </div>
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
