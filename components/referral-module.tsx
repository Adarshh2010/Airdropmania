"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  CircleDollarSign,
  Clipboard,
  Clock3,
  Gift,
  History,
  Loader2,
  Network,
  ShieldCheck,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useDashboardUser } from "@/lib/hooks/use-dashboard-user";
import {
  claimReferralRewardsToWallet,
  fetchReferralDashboard,
  referralConfig,
  type ReferralDashboardData,
} from "@/lib/db/referrals";
import { formatUsd } from "@/lib/db/format";
import { TELEGRAM_SUPPORT_URL } from "@/lib/support-links";

const MAX_REWARD_SLOTS = 10;

const tiers = [
  { label: "Tier 1", range: "1-5 active referrals", reward: "0.3% rewards" },
  { label: "Tier 2", range: "6-10 active referrals", reward: "0.5% rewards" },
];

const faqs = [
  {
    question: "How are rewards calculated?",
    answer:
      "Rewards are based on successful settlement volume completed by active referrals.",
  },
  {
    question: "When do rewards appear?",
    answer:
      "Rewards are reflected shortly after successful settlement completion.",
  },
  {
    question: "How do reward claims work?",
    answer:
      "Once rewards reach the minimum threshold, they are credited instantly into your AMOTCX wallet as USDT balance. Your claim progress resets and the credited balance can be used for sell orders.",
  },
];

function safeDate(value: string | null) {
  if (!value) return "No settlement yet";
  return new Date(value).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function joinedDate(value?: string | null) {
  if (!value) return "Joined recently";
  return `Joined ${new Date(value).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  })}`;
}

export function ReferralModule() {
  const user = useDashboardUser();
  const prefersReducedMotion = useReducedMotion();
  const [data, setData] = useState<ReferralDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [claimStatus, setClaimStatus] = useState<"idle" | "credited">("idle");

  const load = useCallback(async () => {
    if (!user.id) return;
    setLoading(true);
    setError(null);
    try {
      setData(await fetchReferralDashboard(user.id));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not load referral data.",
      );
    } finally {
      setLoading(false);
    }
  }, [user.id]);

  useEffect(() => {
    void load();
  }, [load]);

  const immediateReferralCode =
    data?.profile.referral_code ?? user.profile?.referral_code ?? "";
  const referralCode = immediateReferralCode || "—";
  const referralLink = useMemo(() => {
    if (!immediateReferralCode) return "";
    return `${referralConfig.REFERRAL_BASE_URL}?ref=${immediateReferralCode}`;
  }, [immediateReferralCode]);

  const progressPercent = data
    ? Math.min(100, (data.activeReferrals / MAX_REWARD_SLOTS) * 100)
    : 0;
  const claimProgress = data
    ? Math.min(
        100,
        (data.availableBalance / referralConfig.REFERRAL_MINIMUM_CLAIM_USD) * 100,
      )
    : 0;
  const canClaim =
    !!data &&
    data.availableBalance >= referralConfig.REFERRAL_MINIMUM_CLAIM_USD &&
    !claiming;

  const overview = [
    {
      label: "Active Reward Slots",
      value: loading ? "…" : `${data?.activeReferrals ?? 0}/${MAX_REWARD_SLOTS}`,
      icon: Users,
    },
    {
      label: "Available Balance",
      value: loading ? "…" : formatUsd(data?.availableBalance ?? 0),
      icon: Gift,
    },
    {
      label: "Claimed Balance",
      value: loading ? "…" : formatUsd(data?.claimedBalance ?? 0),
      icon: CircleDollarSign,
    },
    {
      label: "Tier Status",
      value: loading
        ? "…"
        : (data?.activeReferrals ?? 0) >= 6
          ? "Tier 2"
          : (data?.activeReferrals ?? 0) >= 1
            ? "Tier 1"
            : "Not active",
      icon: ShieldCheck,
    },
  ];

  const copyReferralLink = async () => {
    if (!referralLink) return;
    await navigator.clipboard.writeText(referralLink);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  const submitClaim = async () => {
    if (!canClaim) return;
    setClaiming(true);
    setError(null);
    try {
      await claimReferralRewardsToWallet();
      setClaimStatus("credited");
      await load();
      window.setTimeout(() => setClaimStatus("idle"), 2500);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Claim failed.");
    } finally {
      setClaiming(false);
    }
  };

  return (
    <section className="mb-5 lg:mb-8">
      <motion.div
        initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
        animate={prefersReducedMotion ? undefined : { opacity: 1, y: 0 }}
        transition={{ duration: 0.24, ease: "easeOut" }}
        className="overflow-hidden rounded-2xl"
        style={{
          background: "var(--dashboard-panel-bg)",
          border: "1px solid var(--dashboard-panel-border)",
          boxShadow: "var(--dashboard-panel-shadow)",
        }}
      >
        <div className="border-b border-sidebar-border/70 px-4 py-4 lg:px-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-sidebar-foreground/45">
                Referrals
              </p>
              <h2 className="mt-2 text-2xl font-semibold tracking-[-0.03em] text-sidebar-foreground lg:text-3xl">
                {loading ? "..." : formatUsd(data?.availableBalance ?? 0)}
              </h2>
              <p className="mt-1 text-sm text-sidebar-foreground/60">
                Available to claim
              </p>
            </div>
            <Button
              type="button"
              disabled={!canClaim}
              onClick={() => void submitClaim()}
              className="hidden h-10 rounded-xl border border-sidebar-primary/20 bg-sidebar-primary px-4 text-sm font-semibold text-white shadow-[0_12px_30px_rgba(12,94,55,0.14)] hover:bg-sidebar-primary/90 disabled:border-sidebar-border disabled:bg-[var(--dashboard-card-surface)] disabled:text-sidebar-foreground/55 disabled:shadow-none dark:border-emerald-400/25 dark:text-[#06120c] dark:disabled:border-emerald-400/15 dark:disabled:bg-black/25 dark:disabled:text-emerald-50/55 sm:inline-flex"
            >
              {claiming ? (
                <span className="inline-flex items-center gap-1.5">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Crediting...
                </span>
              ) : claimStatus === "credited" ? (
                <span className="inline-flex items-center gap-1.5">
                  <Check className="h-4 w-4" />
                  Credited to wallet
                </span>
              ) : canClaim ? (
                "Claim to Wallet"
              ) : (
                "Claim"
              )}
            </Button>
          </div>
        </div>

        {error && (
          <div className="border-b border-red-200/70 bg-red-50 px-4 py-3 text-sm font-medium text-red-700 lg:px-6">
            {error}
          </div>
        )}

        <div className="grid gap-4 p-4 lg:grid-cols-[0.9fr_1.1fr] lg:p-6">
          <div className="rounded-2xl bg-[var(--dashboard-bg)] p-4 ring-1 ring-emerald-950/8 dark:bg-black/20 dark:ring-emerald-400/15">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
              <div className="relative flex h-28 w-28 shrink-0 items-center justify-center">
                <svg className="h-full w-full -rotate-90" viewBox="0 0 120 120" aria-hidden="true">
                  <circle
                    cx="60"
                    cy="60"
                    r="50"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="10"
                    className="text-sidebar-border/70"
                  />
                  <circle
                    cx="60"
                    cy="60"
                    r="50"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="10"
                    strokeLinecap="round"
                    strokeDasharray={`${2 * Math.PI * 50}`}
                    strokeDashoffset={`${2 * Math.PI * 50 * (1 - progressPercent / 100)}`}
                    className="text-emerald-600 transition-all duration-700 ease-out"
                  />
                </svg>
                <div className="absolute text-center">
                  <p className="text-xl font-bold text-sidebar-foreground">
                    {loading ? "…" : `${data?.activeReferrals ?? 0}/${MAX_REWARD_SLOTS}`}
                  </p>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-sidebar-foreground/45">
                    Slots
                  </p>
                </div>
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-sidebar-foreground">
                  Referral link
                </p>
                <div className="mt-2 flex min-w-0 items-center gap-2 rounded-xl bg-white/70 p-2 ring-1 ring-emerald-950/8 dark:bg-black/25 dark:ring-emerald-400/15">
                  {loading && !referralLink ? (
                    <Skeleton className="h-8 flex-1 rounded-lg" />
                  ) : (
                    <span className="min-w-0 flex-1 truncate px-2 text-xs font-semibold text-sidebar-foreground sm:text-sm">
                      {referralLink || "Referral link appears after your profile loads."}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={copyReferralLink}
                    disabled={!referralLink}
                    className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg bg-sidebar-primary px-3 text-xs font-semibold text-white transition-all active:scale-[0.985] disabled:opacity-50 dark:text-[#06120c]"
                  >
                    {copied ? <Check className="h-3.5 w-3.5" /> : <Clipboard className="h-3.5 w-3.5" />}
                    {copied ? "Copied" : "Copy"}
                  </button>
                </div>
                <p className="mt-2 truncate text-xs text-sidebar-foreground/55">
                  Code: {referralCode}
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {overview.map((item) => (
              <div
                key={item.label}
                className="min-w-0 rounded-2xl bg-[var(--dashboard-bg)] p-4 ring-1 ring-emerald-950/8 dark:bg-black/20 dark:ring-emerald-400/15"
              >
                <item.icon className="mb-3 h-4 w-4 text-emerald-600" />
                <p className="truncate text-lg font-bold tracking-[-0.02em] text-sidebar-foreground">
                  {item.value}
                </p>
                <p className="mt-1 text-[11px] leading-tight text-sidebar-foreground/50">
                  {item.label}
                </p>
              </div>
            ))}
          </div>
        </div>

        <div className="border-t border-sidebar-border/60 p-4 lg:p-6">
          <div className="rounded-2xl bg-[var(--dashboard-bg)] p-4 ring-1 ring-emerald-950/8 dark:bg-black/20 dark:ring-emerald-400/15">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-sidebar-foreground">
                  Claim Progress
                </p>
                <p className="mt-1 text-xs text-sidebar-foreground/55">
                  {formatUsd(data?.availableBalance ?? 0)} available · minimum {referralConfig.REFERRAL_MINIMUM_CLAIM_USD_LABEL} equivalent
                </p>
              </div>
              <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-100 dark:bg-emerald-400/10 dark:text-emerald-200 dark:ring-emerald-400/25">
                Minimum {referralConfig.REFERRAL_MINIMUM_CLAIM_USD_LABEL}
              </span>
            </div>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-white ring-1 ring-emerald-950/8 dark:bg-black/35 dark:ring-emerald-400/15">
              <div
                className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-amber-400 transition-all duration-500"
                style={{ width: `${claimProgress}%` }}
              />
            </div>
            <Button
              type="button"
              disabled={!canClaim}
              onClick={() => void submitClaim()}
              className="mt-4 inline-flex h-11 w-full rounded-xl border border-sidebar-primary/20 bg-sidebar-primary px-4 text-sm font-semibold text-white shadow-[0_12px_30px_rgba(12,94,55,0.14)] hover:bg-sidebar-primary/90 disabled:border-sidebar-border disabled:bg-[var(--dashboard-card-surface)] disabled:text-sidebar-foreground/60 disabled:shadow-none dark:border-emerald-400/25 dark:text-[#06120c] dark:disabled:border-emerald-400/15 dark:disabled:bg-black/25 dark:disabled:text-emerald-50/60 sm:hidden"
            >
              {claiming ? (
                <span className="inline-flex items-center gap-1.5">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Crediting...
                </span>
              ) : claimStatus === "credited" ? (
                <span className="inline-flex items-center gap-1.5">
                  <Check className="h-4 w-4" />
                  Credited to wallet
                </span>
              ) : canClaim ? (
                "Claim to Wallet"
              ) : (
                "Claim"
              )}
            </Button>
          </div>
        </div>

        <div className="grid gap-4 border-t border-sidebar-border/60 p-4 lg:grid-cols-2 lg:p-6">
          <div className="rounded-2xl bg-[var(--dashboard-bg)] p-4 ring-1 ring-emerald-950/8 dark:bg-black/20 dark:ring-emerald-400/15">
            <div className="mb-4 flex items-center gap-2">
              <Network className="h-4 w-4 text-emerald-600" />
              <h3 className="text-sm font-semibold text-sidebar-foreground">
                Referral Structure
              </h3>
            </div>
            <div className="space-y-3">
              {tiers.map((tier) => (
                <div
                  key={tier.label}
                  className="flex items-center justify-between gap-3 rounded-xl bg-white/70 p-3 ring-1 ring-emerald-950/8 dark:bg-white/5 dark:ring-emerald-400/15"
                >
                  <div>
                    <p className="text-sm font-semibold text-sidebar-foreground">
                      {tier.label}
                    </p>
                    <p className="text-xs text-sidebar-foreground/55">{tier.range}</p>
                  </div>
                  <span className="shrink-0 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-100 dark:bg-emerald-400/10 dark:text-emerald-200 dark:ring-emerald-400/25">
                    {tier.reward}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl bg-[var(--dashboard-bg)] p-4 ring-1 ring-emerald-950/8 dark:bg-black/20 dark:ring-emerald-400/15">
            <div className="mb-4 flex items-center gap-2">
              <History className="h-4 w-4 text-emerald-600" />
              <h3 className="text-sm font-semibold text-sidebar-foreground">
                Referral Tracking
              </h3>
            </div>
            {loading ? (
              <div className="space-y-2">
                <Skeleton className="h-14 rounded-xl" />
                <Skeleton className="h-14 rounded-xl" />
              </div>
            ) : data?.referredUsers.length ? (
              <div className="space-y-2">
                {data.referredUsers.map((referral) => (
                  <div
                    key={referral.id}
                    className="rounded-xl bg-white/70 p-3 ring-1 ring-emerald-950/8 dark:bg-white/5 dark:ring-emerald-400/15"
                  >
                    <div className="flex min-w-0 items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-sidebar-foreground">
                          {referral.displayName}
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-2">
                          <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 ring-1 ring-emerald-100 dark:bg-emerald-400/10 dark:text-emerald-200 dark:ring-emerald-400/20">
                            Volume {formatUsd(referral.referredVolume)}
                          </span>
                          <span className="rounded-full bg-white/70 px-2 py-0.5 text-[10px] font-semibold text-sidebar-foreground/55 ring-1 ring-emerald-950/8 dark:bg-black/25 dark:ring-emerald-400/15">
                            {referral.rewardStatus}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-sidebar-foreground/50">
                          {referral.rewardStatus} · {referral.lastActivity ? safeDate(referral.lastActivity) : joinedDate(referral.joinedAt)}
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="text-sm font-semibold text-sidebar-primary">
                          {formatUsd(referral.generatedRewards)}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-sidebar-border p-5 text-center dark:border-emerald-400/15 dark:bg-black/15">
                <Users className="mx-auto mb-3 h-8 w-8 text-sidebar-foreground/25" />
                <p className="text-sm font-semibold text-sidebar-foreground">
                  No active referrals yet
                </p>
                <p className="mx-auto mt-1 max-w-xs text-xs leading-5 text-sidebar-foreground/55">
                  Referral display name, referred volume, reward status, last activity, and generated rewards will appear here.
                </p>
              </div>
            )}
          </div>
        </div>

        <div className="grid gap-4 border-t border-sidebar-border/60 p-4 lg:grid-cols-[0.9fr_1.1fr] lg:p-6">
          <div className="rounded-2xl bg-[var(--dashboard-bg)] p-4 ring-1 ring-emerald-950/8 dark:bg-black/20 dark:ring-emerald-400/15">
            <div className="mb-4 flex items-center gap-2">
              <Clock3 className="h-4 w-4 text-emerald-600" />
              <h3 className="text-sm font-semibold text-sidebar-foreground">
                Reward History
              </h3>
            </div>
            {data?.payoutRequests.length ? (
              <div className="space-y-2">
                {data.payoutRequests.slice(0, 5).map((request) => (
                  <div
                    key={request.id}
                    className="flex items-center justify-between gap-3 rounded-xl bg-white/70 p-3 ring-1 ring-emerald-950/8 dark:bg-white/5 dark:ring-emerald-400/15"
                  >
                    <div>
                      <p className="text-sm font-semibold text-sidebar-foreground">
                        {formatUsd(request.amount)}
                      </p>
                      <p className="text-xs text-sidebar-foreground/50">
                        {safeDate(request.created_at)}
                      </p>
                    </div>
                    <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold capitalize text-emerald-700 ring-1 ring-emerald-100 dark:bg-emerald-400/10 dark:text-emerald-200 dark:ring-emerald-400/25">
                      {request.upi_id === "AMOTCX Wallet"
                        ? "Wallet credited"
                        : request.status}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-sidebar-border p-5 text-center dark:border-emerald-400/15 dark:bg-black/15">
                <CheckCircle2 className="mx-auto mb-3 h-8 w-8 text-sidebar-foreground/25" />
                <p className="text-sm font-semibold text-sidebar-foreground">
                  No reward claims yet
                </p>
                <p className="mt-1 text-xs text-sidebar-foreground/55">
                  Wallet reward credits appear here after claiming.
                </p>
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-emerald-100 bg-emerald-50/70 p-4 dark:border-emerald-400/20 dark:bg-[linear-gradient(135deg,rgba(18,51,38,0.76),rgba(9,18,14,0.94))] dark:shadow-[0_18px_54px_-34px_rgba(0,0,0,0.9)]">
            <p className="text-sm font-semibold text-sidebar-foreground">
              Have a trading community?
            </p>
            <p className="mt-1 text-sm leading-6 text-sidebar-foreground/60">
              Apply for partner benefits and custom rewards.
            </p>
            <div className="mt-4 flex flex-col gap-2 sm:flex-row">
              <Link
                href={TELEGRAM_SUPPORT_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-10 items-center justify-center rounded-xl bg-sidebar-primary px-4 text-sm font-semibold text-white shadow-[0_12px_30px_rgba(12,94,55,0.18)] transition-all active:scale-[0.985] dark:bg-emerald-500/90 dark:text-[#06120c] dark:hover:bg-emerald-400"
              >
                Contact on Telegram
              </Link>
              <Link
                href={TELEGRAM_SUPPORT_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-sidebar-border bg-white/70 px-4 text-sm font-semibold text-sidebar-foreground transition-all active:scale-[0.985] dark:border-emerald-400/20 dark:bg-black/25 dark:text-emerald-50 dark:hover:bg-emerald-400/10"
              >
                Join Community
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>

        <div className="border-t border-sidebar-border/60 p-4 lg:p-6">
          <h3 className="mb-3 text-sm font-semibold text-sidebar-foreground">
            Referral FAQ
          </h3>
          <div className="grid gap-3 lg:grid-cols-3">
            {faqs.map((faq) => (
              <div
                key={faq.question}
                className="rounded-2xl bg-[var(--dashboard-bg)] p-4 ring-1 ring-emerald-950/8 dark:bg-black/20 dark:ring-emerald-400/15"
              >
                <p className="text-sm font-semibold text-sidebar-foreground">
                  {faq.question}
                </p>
                <p className="mt-2 text-xs leading-5 text-sidebar-foreground/60">
                  {faq.answer}
                </p>
              </div>
            ))}
          </div>
        </div>
      </motion.div>
    </section>
  );
}
