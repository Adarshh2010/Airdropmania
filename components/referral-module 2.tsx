"use client";

import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  CircleDollarSign,
  Clock3,
  Gift,
  History,
  Network,
  ShieldCheck,
  Users,
} from "lucide-react";
import { TELEGRAM_SUPPORT_URL } from "@/lib/support-links";

const MAX_REWARD_SLOTS = 10;
const activeRewardSlots = 0;
const progress = (activeRewardSlots / MAX_REWARD_SLOTS) * 100;

const overview = [
  {
    label: "Active Reward Slots",
    value: `${activeRewardSlots}/${MAX_REWARD_SLOTS}`,
    icon: Users,
  },
  {
    label: "Claimable Rewards",
    value: "$0.00",
    icon: Gift,
  },
  {
    label: "Lifetime Referred Volume",
    value: "₹0",
    icon: CircleDollarSign,
  },
  {
    label: "Tier Status",
    value: "Not active",
    icon: ShieldCheck,
  },
];

const tiers = [
  {
    label: "Tier 1",
    range: "1-5 active referrals",
    reward: "0.3% rewards",
  },
  {
    label: "Tier 2",
    range: "6-10 active referrals",
    reward: "0.5% rewards",
  },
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
    question: "How long do reward payouts take?",
    answer:
      "Reward claims are typically reviewed within 30-120 minutes.",
  },
];

export function ReferralModule() {
  return (
    <section className="mb-5 lg:mb-8">
      <div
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
              <p className="inline-flex rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-100">
                Network Benefits
              </p>
              <h2 className="mt-3 text-[17px] font-semibold tracking-[-0.02em] text-sidebar-foreground lg:text-xl">
                Referral Rewards
              </h2>
              <p className="mt-1 text-sm leading-6 text-sidebar-foreground/60">
                Invite trusted traders and track eligible settlement rewards.
              </p>
            </div>
            <button
              type="button"
              disabled
              className="inline-flex h-10 items-center justify-center rounded-xl border border-sidebar-border bg-white/70 px-4 text-sm font-semibold text-sidebar-foreground/40 shadow-sm"
            >
              No rewards to claim
            </button>
          </div>
        </div>

        <div className="grid gap-4 p-4 lg:grid-cols-[0.9fr_1.1fr] lg:p-6">
          <div className="rounded-2xl bg-[var(--dashboard-bg)] p-4 ring-1 ring-emerald-950/8">
            <div className="flex items-center gap-5">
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
                    strokeDashoffset={`${2 * Math.PI * 50 * (1 - progress / 100)}`}
                    className="text-emerald-600 transition-all duration-700 ease-out"
                  />
                </svg>
                <div className="absolute text-center">
                  <p className="text-xl font-bold text-sidebar-foreground">
                    {activeRewardSlots}/{MAX_REWARD_SLOTS}
                  </p>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-sidebar-foreground/45">
                    Slots
                  </p>
                </div>
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-sidebar-foreground">
                  Premium circular progress
                </p>
                <p className="mt-1 text-sm leading-6 text-sidebar-foreground/60">
                  Active reward slots unlock after successful referral signups and completed settlement activity.
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {overview.map((item) => (
              <div
                key={item.label}
                className="min-w-0 rounded-2xl bg-[var(--dashboard-bg)] p-4 ring-1 ring-emerald-950/8"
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

        <div className="grid gap-4 border-t border-sidebar-border/60 p-4 lg:grid-cols-2 lg:p-6">
          <div className="rounded-2xl bg-[var(--dashboard-bg)] p-4 ring-1 ring-emerald-950/8">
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
                  className="flex items-center justify-between gap-3 rounded-xl bg-white/70 p-3 ring-1 ring-emerald-950/8"
                >
                  <div>
                    <p className="text-sm font-semibold text-sidebar-foreground">
                      {tier.label}
                    </p>
                    <p className="text-xs text-sidebar-foreground/55">{tier.range}</p>
                  </div>
                  <span className="shrink-0 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-100">
                    {tier.reward}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl bg-[var(--dashboard-bg)] p-4 ring-1 ring-emerald-950/8">
            <div className="mb-4 flex items-center gap-2">
              <History className="h-4 w-4 text-emerald-600" />
              <h3 className="text-sm font-semibold text-sidebar-foreground">
                Referral Tracking
              </h3>
            </div>
            <div className="rounded-xl border border-dashed border-sidebar-border p-5 text-center">
              <Users className="mx-auto mb-3 h-8 w-8 text-sidebar-foreground/25" />
              <p className="text-sm font-semibold text-sidebar-foreground">
                No active referrals yet
              </p>
              <p className="mx-auto mt-1 max-w-xs text-xs leading-5 text-sidebar-foreground/55">
                Referral display name, referred volume, reward status, last activity, and generated rewards will appear here.
              </p>
            </div>
          </div>
        </div>

        <div className="grid gap-4 border-t border-sidebar-border/60 p-4 lg:grid-cols-[0.9fr_1.1fr] lg:p-6">
          <div className="rounded-2xl bg-[var(--dashboard-bg)] p-4 ring-1 ring-emerald-950/8">
            <div className="mb-4 flex items-center gap-2">
              <Clock3 className="h-4 w-4 text-emerald-600" />
              <h3 className="text-sm font-semibold text-sidebar-foreground">
                Reward History
              </h3>
            </div>
            <div className="rounded-xl border border-dashed border-sidebar-border p-5 text-center">
              <CheckCircle2 className="mx-auto mb-3 h-8 w-8 text-sidebar-foreground/25" />
              <p className="text-sm font-semibold text-sidebar-foreground">
                No approved rewards yet
              </p>
              <p className="mt-1 text-xs text-sidebar-foreground/55">
                Approved rewards move here after admin review.
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-emerald-100 bg-emerald-50/70 p-4">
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
                className="inline-flex h-10 items-center justify-center rounded-xl bg-sidebar-primary px-4 text-sm font-semibold text-white shadow-[0_12px_30px_rgba(12,94,55,0.18)] transition-all active:scale-[0.985]"
              >
                Contact on Telegram
              </Link>
              <Link
                href={TELEGRAM_SUPPORT_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-sidebar-border bg-white/70 px-4 text-sm font-semibold text-sidebar-foreground transition-all active:scale-[0.985]"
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
                className="rounded-2xl bg-[var(--dashboard-bg)] p-4 ring-1 ring-emerald-950/8"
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
      </div>
    </section>
  );
}
