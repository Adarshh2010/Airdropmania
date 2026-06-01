"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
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
  Loader2,
  PlusCircle,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { useRate } from "@/components/rate-provider";
import { fetchWalletDepositConfig } from "@/lib/db/settings";
import {
  fetchWalletOverview,
  formatWalletUsdt,
  normalizeWalletTxHash,
  submitWalletDeposit,
  walletTransactionLabel,
  type WalletDepositNetwork,
  type WalletOverview,
} from "@/lib/db/wallet";
import type { WalletDepositConfig } from "@/lib/wallet/deposit-config";
import { formatDateTime, truncateHash } from "@/lib/db/format";
import { cn } from "@/lib/utils";

type MobileWalletPanel = "fund" | "verify" | "activity";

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
];

const depositSteps = [
  {
    title: "Deposit USDT",
    text: "Send only USDT to the selected network address.",
    icon: ArrowDownCircle,
  },
  {
    title: "Wait for confirmations",
    text: "Double check the transaction details.",
    icon: Activity,
  },
  {
    title: "Paste TX hash",
    text: "Submit the transaction hash for verification.",
    icon: ClipboardPaste,
  },
  {
    title: "Funds credited",
    text: "Verified funds appear in your wallet balance instantly.",
    icon: CheckCircle2,
  },
];

const trustItems = [
  "Secure blockchain verification",
  "Protected deposit flow",
  "Supported networks",
  "Live verification system",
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
  const [overview, setOverview] = useState<WalletOverview>(emptyOverview);
  const [depositConfig, setDepositConfig] = useState<WalletDepositConfig | null>(null);
  const [network, setNetwork] = useState<WalletDepositNetwork>("trc20");
  const [txHash, setTxHash] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [mobilePanel, setMobilePanel] = useState<MobileWalletPanel>("fund");
  const copyTimeoutRef = useRef<number | null>(null);

  const activeNetwork = useMemo(
    () => networks.find((item) => item.id === network) ?? networks[0],
    [network],
  );
  const activeAddress = depositConfig?.[network]?.address ?? "";
  const activeQr = depositConfig?.[network]?.qr ?? "";
  const inrEquivalent = overview.balance * rate;

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const [config, wallet] = await Promise.all([
        fetchWalletDepositConfig(),
        fetchWalletOverview(),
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
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Deposit verification failed.");
    } finally {
      setSubmitting(false);
    }
  }

  function openMobilePanel(panel: MobileWalletPanel) {
    setMobilePanel(panel);
    window.requestAnimationFrame(() => {
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  }

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-hidden bg-[var(--dashboard-bg)] p-4 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-7xl space-y-4 sm:space-y-6">
        <section className="relative overflow-hidden rounded-[1.65rem] border border-sidebar-border/70 bg-[radial-gradient(circle_at_top_left,rgba(16,185,129,0.16),transparent_36%),linear-gradient(135deg,rgba(255,255,255,0.94),rgba(247,250,247,0.82))] p-4 shadow-[0_24px_70px_-48px_rgba(12,40,24,0.45)] dark:border-emerald-400/15 dark:bg-[radial-gradient(circle_at_top_left,rgba(16,185,129,0.18),transparent_38%),linear-gradient(135deg,rgba(6,18,13,0.96),rgba(2,8,6,0.92))] sm:rounded-[2rem] sm:p-6 lg:p-8">
          <div className="absolute right-6 top-6 hidden h-28 w-28 rounded-full bg-emerald-300/10 blur-3xl dark:block" />
          <div className="relative flex flex-col gap-4 sm:gap-8 lg:flex-row lg:items-center lg:justify-between">
            <div className="min-w-0">
              <p className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-100 dark:bg-emerald-400/10 dark:text-emerald-200 dark:ring-emerald-400/25">
                <Wallet className="h-3.5 w-3.5" />
                AMOTCX Wallet
              </p>
              <h1 className="mt-4 text-[1.65rem] font-semibold tracking-tight text-sidebar-foreground sm:mt-5 sm:text-3xl lg:text-4xl">
                Available Balance
              </h1>
              <div className="mt-3 min-h-[70px] sm:mt-4 sm:min-h-[78px]">
                {loading ? (
                  <>
                    <Skeleton className="h-10 w-52 rounded-2xl sm:h-11 sm:w-56" />
                    <Skeleton className="mt-3 h-5 w-32 rounded-full" />
                  </>
                ) : (
                  <>
                    <p className="text-[2.65rem] font-bold leading-none tracking-tight text-sidebar-foreground sm:text-5xl">
                      {formatWalletUsdt(overview.balance)} USDT
                    </p>
                    <p className="mt-2 text-base text-sidebar-foreground/58">
                      {rateLoading ? "Live INR value loading..." : `≈ ${formatInr(inrEquivalent)}`}
                    </p>
                  </>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:w-[390px]">
              <div className="rounded-2xl border border-white/70 bg-white/70 p-3 shadow-sm backdrop-blur dark:border-white/10 dark:bg-white/[0.06] sm:rounded-3xl sm:p-4">
                <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-sidebar-foreground/45 sm:text-xs">
                  Wallet Status
                </p>
                <p className="mt-2 inline-flex items-center gap-2 text-sm font-semibold text-emerald-700 dark:text-emerald-200 sm:mt-3">
                  <span className="h-2 w-2 rounded-full bg-emerald-500 shadow-[0_0_0_5px_rgba(16,185,129,0.12)]" />
                  Wallet Active
                </p>
              </div>
              <div className="rounded-2xl border border-white/70 bg-white/70 p-3 shadow-sm backdrop-blur dark:border-white/10 dark:bg-white/[0.06] sm:rounded-3xl sm:p-4">
                <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-sidebar-foreground/45 sm:text-xs">
                  Settlement Asset
                </p>
                <p className="mt-2 text-sm font-semibold text-sidebar-foreground sm:mt-3">
                  USDT
                </p>
              </div>
            </div>
          </div>
          <div className="relative mt-6 hidden gap-2 lg:grid lg:grid-cols-4">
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
        </section>

        <div className="grid grid-cols-3 gap-2 rounded-2xl border border-sidebar-border bg-white/72 p-1 shadow-sm backdrop-blur dark:border-emerald-400/15 dark:bg-white/[0.04] sm:hidden">
          {[
            { id: "fund" as const, label: "Deposit", icon: ArrowDownCircle },
            { id: "verify" as const, label: "Verify", icon: ClipboardPaste },
            { id: "activity" as const, label: "Activity", icon: Activity },
          ].map((item) => {
            const Icon = item.icon;
            const selected = mobilePanel === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => openMobilePanel(item.id)}
                className={cn(
                  "flex min-h-11 items-center justify-center gap-1.5 rounded-xl text-xs font-semibold transition-all duration-200 active:scale-[0.98]",
                  selected
                    ? "bg-sidebar-primary text-white shadow-[0_12px_26px_-20px_rgba(12,94,55,0.75)]"
                    : "text-sidebar-foreground/56",
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>

        <section className={cn(
          "rounded-[1.65rem] border border-sidebar-border/70 bg-white/72 p-3.5 shadow-[0_24px_70px_-54px_rgba(12,40,24,0.42)] backdrop-blur dark:border-emerald-400/15 dark:bg-white/[0.035] sm:block sm:rounded-[2rem] sm:p-5 lg:p-6",
          mobilePanel !== "fund" && "hidden",
        )}>
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-sidebar-primary">
                Deposit Network
              </p>
              <h2 className="mt-1.5 text-base font-semibold text-sidebar-foreground sm:mt-2 sm:text-xl">
                Choose where you will deposit USDT
              </h2>
            </div>
            <p className="hidden rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-100 dark:bg-emerald-400/10 dark:text-emerald-200 dark:ring-emerald-400/20 sm:block">
              3 networks supported
            </p>
          </div>

          <div className="mt-4 flex snap-x snap-mandatory gap-2.5 overflow-x-auto pb-0 [-webkit-overflow-scrolling:touch] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:mt-5 sm:grid sm:grid-cols-3 sm:gap-3 sm:overflow-visible">
            {networks.map((item) => {
              const selected = network === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setNetwork(item.id)}
                  className={cn(
                    "group relative min-w-[62%] snap-start overflow-hidden rounded-2xl border p-3 text-left transition-all duration-200 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-primary/40 active:scale-[0.985] sm:min-w-0 sm:rounded-3xl sm:p-5",
                    selected
                      ? "border-sidebar-primary/70 bg-sidebar-primary/10 shadow-[0_18px_42px_-28px_rgba(12,94,55,0.65)] ring-2 ring-sidebar-primary/12"
                      : "border-sidebar-border bg-white/74 hover:-translate-y-0.5 hover:border-sidebar-primary/35 hover:shadow-[0_14px_34px_-30px_rgba(12,40,24,0.45)] dark:bg-white/[0.035]",
                  )}
                >
                  <div
                    className={cn(
                      "pointer-events-none absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-sidebar-primary/50 to-transparent opacity-0 transition-opacity duration-200",
                      selected && "opacity-100",
                    )}
                  />
                  <div className="flex items-start justify-between gap-3">
                    <span className={cn("flex h-10 w-10 items-center justify-center rounded-2xl ring-1 sm:h-11 sm:w-11", item.iconClassName)}>
                      <Image
                        src={item.logo}
                        alt={`${item.label} logo`}
                        width={28}
                        height={28}
                        className="h-6 w-6 object-contain sm:h-7 sm:w-7"
                      />
                    </span>
                    <span
                      className={cn(
                        "rounded-full px-2.5 py-1 text-[11px] font-semibold",
                        selected
                          ? "bg-emerald-600 text-white dark:bg-emerald-400 dark:text-emerald-950"
                          : "bg-sidebar-accent text-sidebar-foreground/55",
                      )}
                    >
                      {item.status}
                    </span>
                  </div>
                  <p className="mt-3 text-base font-semibold text-sidebar-foreground sm:mt-4 sm:text-lg">
                    {item.label}
                  </p>
                  <p className="mt-0.5 text-xs text-sidebar-foreground/58 sm:mt-1 sm:text-sm">
                    {item.description}
                  </p>
                  <div className="mt-3 hidden grid-cols-2 gap-2 sm:grid">
                    <span className="rounded-full bg-sidebar-accent px-2.5 py-1 text-center text-[11px] font-semibold text-sidebar-foreground/58">
                      {item.fee}
                    </span>
                    <span className="rounded-full bg-sidebar-accent px-2.5 py-1 text-center text-[11px] font-semibold text-sidebar-foreground/58">
                      {item.speed}
                    </span>
                  </div>
                  <div className="mt-3 hidden items-center justify-between gap-3 border-t border-sidebar-border/55 pt-3 text-xs text-sidebar-foreground/50 sm:flex">
                    <span>Supported token</span>
                    <span className="font-semibold text-sidebar-foreground">{item.token}</span>
                  </div>
                  <div className="mt-3 flex items-center gap-1.5 text-[11px] font-semibold text-sidebar-foreground/50 sm:hidden">
                    <span>{item.speed}</span>
                    <span className="h-1 w-1 rounded-full bg-sidebar-foreground/25" />
                    <span>{item.token}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        <div className="grid gap-6 xl:grid-cols-[minmax(0,1.05fr)_minmax(360px,0.95fr)]">
          <div className="space-y-6">
            <section className={cn(
              "rounded-[1.65rem] border border-sidebar-border/70 bg-[linear-gradient(180deg,rgba(255,255,255,0.86),rgba(251,250,246,0.74))] p-4 shadow-[0_24px_70px_-54px_rgba(12,40,24,0.42)] backdrop-blur dark:border-emerald-400/15 dark:bg-[linear-gradient(180deg,rgba(255,255,255,0.055),rgba(255,255,255,0.025))] sm:block sm:rounded-[2rem] sm:p-5 lg:p-6",
              mobilePanel !== "fund" && "hidden",
            )}>
              <div className="flex items-start justify-between gap-3 sm:items-center">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-sidebar-primary">
                    Your Deposit Address
                  </p>
                  <h2 className="mt-1.5 text-lg font-semibold text-sidebar-foreground sm:mt-2 sm:text-xl">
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

              <div className="mt-3 grid items-start gap-4 sm:mt-5 lg:grid-cols-[minmax(180px,240px)_1fr]">
                <div className="relative mx-auto w-full max-w-[158px] rounded-[1.5rem] bg-[linear-gradient(145deg,rgba(255,255,255,0.96),rgba(236,246,240,0.88))] p-[1px] shadow-[0_22px_54px_-42px_rgba(12,40,24,0.75)] ring-1 ring-emerald-900/5 dark:bg-[linear-gradient(145deg,rgba(187,247,208,0.22),rgba(255,255,255,0.06)_42%,rgba(2,6,4,0.24))] dark:shadow-[0_34px_84px_-54px_rgba(16,185,129,0.75)] dark:ring-emerald-300/18 sm:max-w-[228px] sm:rounded-[1.9rem] lg:mx-0">
                  <div className="pointer-events-none absolute -inset-5 rounded-[2rem] bg-emerald-300/10 blur-3xl dark:bg-emerald-400/16" />
                  <div className="relative rounded-[1.45rem] bg-white p-2.5 shadow-[inset_0_0_0_1px_rgba(15,23,42,0.05),0_1px_0_rgba(255,255,255,0.9)] dark:bg-white sm:rounded-[1.8rem] sm:p-3">
                    <div className="pointer-events-none absolute inset-2 rounded-[1.15rem] border border-slate-950/5 dark:border-slate-950/10 sm:inset-2.5 sm:rounded-[1.45rem]" />
                    <div className="relative aspect-square overflow-hidden rounded-[1rem] bg-white p-1.5 sm:rounded-[1.25rem] sm:p-2">
                      <span className="pointer-events-none absolute left-1.5 top-1.5 z-10 h-6 w-6 rounded-tl-[0.9rem] border-l-2 border-t-2 border-emerald-600/45 sm:left-2 sm:top-2" />
                      <span className="pointer-events-none absolute right-1.5 top-1.5 z-10 h-6 w-6 rounded-tr-[0.9rem] border-r-2 border-t-2 border-emerald-600/45 sm:right-2 sm:top-2" />
                      <span className="pointer-events-none absolute bottom-1.5 left-1.5 z-10 h-6 w-6 rounded-bl-[0.9rem] border-b-2 border-l-2 border-emerald-600/45 sm:bottom-2 sm:left-2" />
                      <span className="pointer-events-none absolute bottom-1.5 right-1.5 z-10 h-6 w-6 rounded-br-[0.9rem] border-b-2 border-r-2 border-emerald-600/45 sm:bottom-2 sm:right-2" />
                    {activeQr ? (
                      <Image
                        src={activeQr}
                        alt={`${activeNetwork.label} deposit QR`}
                        fill
                        sizes="(max-width: 768px) 158px, 228px"
                        className="object-contain p-1.5"
                        priority
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center rounded-xl bg-sidebar-accent text-center text-xs font-semibold text-sidebar-foreground/55 dark:bg-slate-950/10 dark:text-slate-500">
                        QR not configured
                      </div>
                    )}
                    </div>
                  </div>
                </div>

                <div className="min-w-0 space-y-3 sm:space-y-4">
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
                        className="absolute right-2 top-1/2 inline-flex h-9 -translate-y-1/2 items-center gap-1.5 rounded-xl bg-emerald-50 px-2.5 text-xs font-semibold text-sidebar-primary shadow-sm ring-1 ring-emerald-100 transition-all duration-200 hover:bg-emerald-100 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50 dark:bg-emerald-400/10 dark:text-emerald-200 dark:ring-emerald-400/25 sm:h-10 sm:gap-2 sm:px-3 sm:text-sm"
                        aria-label="Copy deposit address"
                      >
                        {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                        <span>{copied ? "Copied" : "Copy"}</span>
                      </button>
                    </div>
                  </div>
                  {!loading && (!activeAddress || !activeQr) && (
                    <p className="rounded-2xl bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800 ring-1 ring-rose-100 dark:bg-rose-400/10 dark:text-rose-100 dark:ring-rose-400/20">
                      Deposit wallet settings are missing for {activeNetwork.label}. Please contact support.
                    </p>
                  )}

                  <div className="rounded-2xl border border-amber-200/70 bg-amber-50/70 p-3 text-xs text-amber-950 shadow-sm dark:border-amber-300/15 dark:bg-amber-400/10 dark:text-amber-100 sm:p-4 sm:text-sm">
                    <div className="flex gap-3">
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-200" />
                      <p className="leading-6">
                        Send only USDT on {activeNetwork.label}.
                        <span className="hidden sm:inline"> Deposits on another network may need manual support.</span>
                      </p>
                    </div>
                  </div>
                  <div className="grid gap-2 sm:hidden">
                    <Button
                      type="button"
                      onClick={() => openMobilePanel("verify")}
                      disabled={!activeAddress}
                      className="h-12 rounded-2xl bg-[linear-gradient(135deg,#04773b,#0f8f54)] text-white shadow-[0_18px_34px_-24px_rgba(4,119,59,0.9)] active:scale-[0.985]"
                    >
                      I've sent USDT
                      <ArrowRight className="ml-2 h-4 w-4" />
                    </Button>
                    <button
                      type="button"
                      onClick={() => openMobilePanel("activity")}
                      className="flex min-h-12 items-center justify-between rounded-2xl border border-sidebar-border bg-white/82 px-4 text-left text-sm font-semibold text-sidebar-foreground shadow-[0_12px_26px_-24px_rgba(12,40,24,0.55)] transition-all active:scale-[0.985] dark:bg-black/15"
                    >
                      <span className="inline-flex items-center gap-2">
                        <Activity className="h-4 w-4 text-sidebar-primary" />
                        Ledger history
                      </span>
                      <span className="text-xs text-sidebar-foreground/50">
                        {overview.transactions.length
                          ? `${overview.transactions.length} entries`
                          : "View"}
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            </section>

            <section className="hidden rounded-[2rem] border border-sidebar-border/70 bg-white/76 p-4 shadow-[0_24px_70px_-54px_rgba(12,40,24,0.42)] backdrop-blur dark:border-emerald-400/15 dark:bg-white/[0.035] sm:block sm:p-5 lg:p-6">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-50 text-sidebar-primary ring-1 ring-emerald-100 dark:bg-emerald-400/10 dark:text-emerald-200 dark:ring-emerald-400/20">
                  <Sparkles className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-sidebar-primary">
                    How to Deposit
                  </p>
                  <h2 className="text-xl font-semibold text-sidebar-foreground">
                    Simple verified funding
                  </h2>
                </div>
              </div>
              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                {depositSteps.map((step, index) => {
                  const StepIcon = step.icon;
                  return (
                    <div
                      key={step.title}
                      className="flex items-start gap-3 rounded-2xl border border-sidebar-border/65 bg-white/62 p-3 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-sm dark:bg-black/15"
                    >
                      <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-sidebar-primary text-xs font-bold text-white shadow-[0_10px_24px_-18px_rgba(12,94,55,0.8)]">
                        <StepIcon className="h-4 w-4" />
                        <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-white text-[10px] font-bold text-sidebar-primary ring-1 ring-emerald-100 dark:bg-emerald-950 dark:ring-emerald-400/20">
                          {index + 1}
                        </span>
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-sidebar-foreground">
                          {step.title}
                        </p>
                        <p className="mt-1 text-xs leading-5 text-sidebar-foreground/56">
                          {step.text}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            <section
              className={cn(
                "rounded-[1.65rem] border border-sidebar-border/70 bg-white/76 p-4 shadow-[0_24px_70px_-54px_rgba(12,40,24,0.42)] backdrop-blur transition-transform duration-200 dark:border-emerald-400/15 dark:bg-white/[0.035] sm:block sm:rounded-[2rem] sm:p-5 lg:p-6",
                mobilePanel !== "verify" && "hidden",
                error && "motion-safe:animate-pulse",
              )}
            >
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-sidebar-primary">
                    Verification
                  </p>
                  <h2 className="mt-2 text-xl font-semibold text-sidebar-foreground">
                    Confirm your deposit
                  </h2>
                </div>
                {message && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-100 dark:bg-emerald-400/10 dark:text-emerald-200 dark:ring-emerald-400/20">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Verified
                  </span>
                )}
              </div>

              <div className="mt-5">
                <Label className="text-sm font-semibold text-sidebar-foreground/75">
                  TX Hash
                </Label>
                <div className="mt-2 flex flex-col gap-3 sm:flex-row">
                  <Input
                    value={txHash}
                    onChange={(event) => setTxHash(event.target.value)}
                    onBlur={() => setTxHash((value) => value.trim())}
                    placeholder="Paste TX hash after sending USDT"
                    className="h-[52px] min-h-[52px] flex-1 rounded-2xl border-sidebar-border bg-white/90 px-4 font-mono text-sm shadow-sm transition-all focus-visible:ring-sidebar-primary/30 dark:bg-black/20"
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
              </div>

              {submitting && (
                <div className="mt-4 rounded-2xl border border-emerald-200/70 bg-emerald-50/65 p-4 text-sm text-emerald-900 shadow-sm dark:border-emerald-400/15 dark:bg-emerald-400/10 dark:text-emerald-100">
                  <div className="flex items-center gap-2 font-semibold">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Blockchain verification in progress
                  </div>
                  <div className="mt-3 grid gap-2 sm:grid-cols-3">
                    {["Reading hash", "Checking network", "Confirming credit"].map((item) => (
                      <span
                        key={item}
                        className="rounded-full bg-white/70 px-3 py-1.5 text-xs font-semibold text-emerald-800 ring-1 ring-emerald-100 dark:bg-black/20 dark:text-emerald-100 dark:ring-emerald-400/15"
                      >
                        {item}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {message && (
                <p className="mt-4 flex items-start gap-3 rounded-2xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800 ring-1 ring-emerald-100 dark:bg-emerald-400/10 dark:text-emerald-100 dark:ring-emerald-400/20">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                  {message}
                </p>
              )}
              {error && (
                <p className="mt-4 flex items-start gap-3 rounded-2xl bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800 ring-1 ring-rose-100 dark:bg-rose-400/10 dark:text-rose-100 dark:ring-rose-400/20">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  {error}
                </p>
              )}

              <Button
                onClick={() => void submitDeposit()}
                disabled={submitting || !txHash.trim() || !activeAddress}
                className="mt-5 h-[52px] min-h-[52px] w-full rounded-2xl bg-sidebar-primary text-white shadow-[0_18px_34px_-24px_rgba(12,94,55,0.8)] transition-all duration-200 hover:scale-[1.01] hover:bg-sidebar-primary/90 active:scale-[0.985] disabled:scale-100"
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
            </section>
          </div>

          <section className={cn(
            "rounded-[1.65rem] border border-sidebar-border/70 bg-white/76 p-4 shadow-[0_24px_70px_-54px_rgba(12,40,24,0.42)] backdrop-blur dark:border-emerald-400/15 dark:bg-white/[0.035] sm:block sm:rounded-[2rem] sm:p-5 lg:p-6 xl:sticky xl:top-6 xl:self-start",
            mobilePanel !== "activity" && "hidden",
          )}>
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-sidebar-primary">
                  Activity Feed
                </p>
                <h2 className="mt-2 text-xl font-semibold text-sidebar-foreground">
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
                <div className="space-y-3">
                  {Array.from({ length: 4 }).map((_, index) => (
                    <Skeleton key={index} className="h-20 rounded-3xl" />
                  ))}
                </div>
              ) : overview.transactions.length ? (
                <div className="relative space-y-3">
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
          </section>
        </div>
      </div>

      <div
        aria-live="polite"
        className={cn(
          "pointer-events-none fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-full bg-sidebar-foreground px-4 py-2 text-sm font-semibold text-background shadow-2xl transition-all duration-200",
          copied ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0",
        )}
      >
        Copied
      </div>
    </div>
  );
}
