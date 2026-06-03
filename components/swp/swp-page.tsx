"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  Ban,
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  Clock3,
  Edit3,
  Loader2,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Repeat2,
  ShieldCheck,
  X,
  Check,
  AlertCircle,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useDashboardUser } from "@/lib/hooks/use-dashboard-user";
import { formatInr } from "@/lib/db/format";
import { maskAccountNumber } from "@/lib/db/format";
import {
  createSwpPlan,
  daysUntilSwp,
  describePaymentMethod,
  fetchSwpOverview,
  formatSwpDate,
  formatSwpShortDate,
  setSwpPlanStatus,
  updateSwpPlan,
  type SwpPlan,
  type SwpOverview,
} from "@/lib/db/swp";
import {
  fetchPaymentMethodsForCheckout,
  type PaymentMethod,
} from "@/lib/db/payment-methods";
import { cn } from "@/lib/utils";

/* ────────────────────────────────────────────────────────────
   TYPES
──────────────────────────────────────────────────────────── */

type FormState = {
  amount: string;
  executionDay: string;
  paymentMethodId: string;
};

type FormStep = "amount" | "date" | "destination" | "review";

const STEPS: { id: FormStep; label: string; short: string }[] = [
  { id: "amount",      label: "Amount",      short: "₹" },
  { id: "date",        label: "Date",         short: "📅" },
  { id: "destination", label: "Destination",  short: "→" },
  { id: "review",      label: "Review",       short: "✓" },
];

const emptyOverview: SwpOverview = { plans: [], logs: [] };

/* ────────────────────────────────────────────────────────────
   MOTION PRESETS  — 180 ms, decelerate (no bounce)
──────────────────────────────────────────────────────────── */

const EASE = [0.22, 1, 0.36, 1] as const;
const DUR  = 0.18;

const fadeSlideUp = {
  initial:    { opacity: 0, y: 10 },
  animate:    { opacity: 1, y: 0  },
  exit:       { opacity: 0, y: 6  },
  transition: { duration: DUR, ease: EASE },
};

const fadeIn = {
  initial:    { opacity: 0 },
  animate:    { opacity: 1 },
  exit:       { opacity: 0 },
  transition: { duration: DUR, ease: EASE },
};

/* ────────────────────────────────────────────────────────────
   HELPERS
──────────────────────────────────────────────────────────── */

function describeUiMethod(m: PaymentMethod) {
  if (m.type === "upi") return m.upiId ? `UPI · ${m.upiId}` : "UPI";
  const last4 = maskAccountNumber(m.accountNumber).slice(-4);
  return `${m.bankName ?? "Bank"} ····${last4}`;
}

function minimumFor(m?: PaymentMethod) {
  if (!m) return 0;
  return m.type === "upi" ? 3000 : 10000;
}

/* Status pill — inline styles so theme-independent */
type StatusKey = "active"|"paused"|"processing"|"scheduled"|"completed"|"cancelled"|"failed";

const STATUS_META: Record<StatusKey, { label: string; bg: string; color: string; border: string }> = {
  active:     { label: "Active",     bg: "rgba(16,185,129,0.10)", color: "#059669", border: "rgba(16,185,129,0.25)" },
  completed:  { label: "Completed",  bg: "rgba(16,185,129,0.10)", color: "#059669", border: "rgba(16,185,129,0.25)" },
  paused:     { label: "Paused",     bg: "rgba(245,158,11,0.10)", color: "#d97706", border: "rgba(245,158,11,0.25)" },
  processing: { label: "Processing", bg: "rgba(59,130,246,0.10)", color: "#2563eb", border: "rgba(59,130,246,0.25)" },
  scheduled:  { label: "Scheduled",  bg: "rgba(59,130,246,0.10)", color: "#2563eb", border: "rgba(59,130,246,0.25)" },
  cancelled:  { label: "Cancelled",  bg: "rgba(239,68,68,0.10)",  color: "#dc2626", border: "rgba(239,68,68,0.25)"  },
  failed:     { label: "Failed",     bg: "rgba(239,68,68,0.10)",  color: "#dc2626", border: "rgba(239,68,68,0.25)"  },
};

function formatStatusLabel(status: string) {
  return status
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function getStatusMeta(status: string) {
  return STATUS_META[status as StatusKey] ?? {
    label:  formatStatusLabel(status),
    bg:     "rgba(100,116,139,0.10)",
    color:  "#64748b",
    border: "rgba(100,116,139,0.25)",
  };
}

function StatusPill({ status }: { status: string }) {
  const m = getStatusMeta(status);
  return (
    <span
      style={{
        background:   m.bg,
        color:        m.color,
        border:       `1px solid ${m.border}`,
        borderRadius: "999px",
        padding:      "2px 10px",
        fontSize:     "11px",
        fontWeight:   600,
        lineHeight:   "18px",
        letterSpacing: "0.02em",
        whiteSpace:   "nowrap",
      }}
    >
      {m.label}
    </span>
  );
}

/* ────────────────────────────────────────────────────────────
   SKELETON ROWS
──────────────────────────────────────────────────────────── */

function SkeletonRows({ n = 3, h = "h-16" }: { n?: number; h?: string }) {
  return (
    <div className="space-y-2">
      {Array.from({ length: n }).map((_, i) => (
        <Skeleton key={i} className={cn(h, "rounded-2xl")} />
      ))}
    </div>
  );
}

/* ────────────────────────────────────────────────────────────
   CARD SHELL  — consistent card surface
──────────────────────────────────────────────────────────── */

function Card({
  children,
  className,
  noPad,
}: {
  children: React.ReactNode;
  className?: string;
  noPad?: boolean;
}) {
  return (
    <div
      className={cn(
        "rounded-[20px] border border-[var(--dashboard-panel-border)] bg-[var(--dashboard-card-surface)] shadow-[0_1px_4px_rgba(0,0,0,0.06)]",
        !noPad && "p-5 sm:p-6",
        className,
      )}
    >
      {children}
    </div>
  );
}

/* thin divider */
function Divider({ className }: { className?: string }) {
  return (
    <div
      className={cn("h-px bg-[var(--dashboard-panel-border)]", className)}
    />
  );
}

/* ────────────────────────────────────────────────────────────
   MAIN PAGE
──────────────────────────────────────────────────────────── */

export function SwpPage() {
  const user           = useDashboardUser();
  const [overview,    setOverview]    = useState<SwpOverview>(emptyOverview);
  const [methods,     setMethods]     = useState<PaymentMethod[]>([]);
  const [loading,     setLoading]     = useState(true);
  const [saving,      setSaving]      = useState(false);
  const [error,       setError]       = useState<string | null>(null);
  const [formOpen,    setFormOpen]    = useState(false);
  const [editingPlan, setEditingPlan] = useState<SwpPlan | null>(null);
  const [successPlan, setSuccessPlan] = useState<SwpPlan | null>(null);
  const [form,        setForm]        = useState<FormState>({
    amount: "", executionDay: "5", paymentMethodId: "",
  });

  /* ── load ── */
  const load = useCallback(async () => {
    if (!user.id) return;
    setLoading(true); setError(null);
    try {
      const [swp, pm] = await Promise.all([
        fetchSwpOverview(user.id),
        fetchPaymentMethodsForCheckout(user.id),
      ]);
      setOverview(swp);
      setMethods(pm);
      setForm(c => ({ ...c, paymentMethodId: c.paymentMethodId || pm[0]?.id || "" }));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load SWP.");
    } finally {
      setLoading(false);
    }
  }, [user.id]);

  useEffect(() => { load(); }, [load]);

  /* ── derived ── */
  const activePlan = useMemo(() =>
    overview.plans.find(p => p.status === "active") ??
    overview.plans.find(p => p.status !== "cancelled") ??
    overview.plans[0] ?? null,
  [overview.plans]);

  /* One-SWP rule: only allow create when no non-cancelled plan exists */
  const hasLivePlan = useMemo(() =>
    overview.plans.some(p => p.status !== "cancelled"),
  [overview.plans]);

  const selectedMethod = useMemo(() =>
    methods.find(m => m.id === form.paymentMethodId),
  [form.paymentMethodId, methods]);

  const minAmount  = minimumFor(selectedMethod);
  const amountNum  = Number(form.amount);
  const formValid  =
    Number.isFinite(amountNum) && amountNum >= minAmount &&
    Number(form.executionDay) >= 1 && Number(form.executionDay) <= 28 &&
    Boolean(form.paymentMethodId);

  const daysLeft   = activePlan ? (daysUntilSwp(activePlan.next_execution_date) ?? 0) : 0;

  /* ── handlers ── */
  const openCreate = () => {
    setEditingPlan(null);
    setForm({ amount: "", executionDay: "5", paymentMethodId: methods[0]?.id || "" });
    setFormOpen(true);
  };

  const openEdit = (plan: SwpPlan) => {
    setEditingPlan(plan);
    setForm({
      amount:          String(plan.amount),
      executionDay:    String(plan.execution_day),
      paymentMethodId: plan.payment_method_id ?? methods[0]?.id ?? "",
    });
    setFormOpen(true);
  };

  const submitPlan = async () => {
    if (!user.id || !formValid) return;
    setSaving(true); setError(null);
    try {
      if (editingPlan) {
        await updateSwpPlan(user.id, editingPlan.id, {
          amount: amountNum,
          executionDay: Number(form.executionDay),
          paymentMethodId: form.paymentMethodId,
        });
      } else {
        await createSwpPlan(user.id, {
          amount: amountNum,
          executionDay: Number(form.executionDay),
          paymentMethodId: form.paymentMethodId,
        });
      }
      setFormOpen(false);
      await load();
      const latest = (await fetchSwpOverview(user.id)).plans[0] ?? null;
      setSuccessPlan(latest);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save SWP.");
    } finally {
      setSaving(false);
    }
  };

  const changeStatus = async (
    plan: SwpPlan, status: "active" | "paused" | "cancelled",
  ) => {
    if (!user.id) return;
    setSaving(true); setError(null);
    try {
      await setSwpPlanStatus(user.id, plan.id, status, plan.execution_day);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not update SWP.");
    } finally {
      setSaving(false);
    }
  };

  /* ── page ── */
  return (
    <div className="w-full max-w-full overflow-x-hidden">

      {/* ── page-level CSS ── */}
      <style>{`
        .swp-section { margin-top: 16px; }
        @media (min-width: 640px) { .swp-section { margin-top: 20px; } }

        /* hairline divider inside cards */
        .swp-row-divider { height: 1px; background: var(--dashboard-panel-border); margin: 0; }

        /* tab-like step indicator active state */
        .swp-step-active  { background: var(--dashboard-card-surface); box-shadow: 0 1px 3px rgba(0,0,0,0.10); }

        /* primary action button */
        .swp-btn-primary {
          display: inline-flex; align-items: center; justify-content: center; gap: 6px;
          height: 48px; border-radius: 14px;
          background: var(--sidebar-primary, #2563eb);
          color: #fff; font-size: 14px; font-weight: 600;
          border: none; cursor: pointer; width: 100%;
          transition: opacity 0.15s, transform 0.12s;
        }
        .swp-btn-primary:hover  { opacity: 0.92; }
        .swp-btn-primary:active { transform: scale(0.985); }
        .swp-btn-primary:disabled { opacity: 0.4; cursor: not-allowed; }

        /* secondary action button */
        .swp-btn-secondary {
          display: inline-flex; align-items: center; justify-content: center; gap: 6px;
          height: 48px; border-radius: 14px;
          background: var(--dashboard-chip-bg);
          color: var(--sidebar-foreground); font-size: 14px; font-weight: 600;
          border: 1px solid var(--dashboard-panel-border); cursor: pointer; width: 100%;
          transition: background 0.15s, transform 0.12s;
        }
        .swp-btn-secondary:hover  { background: var(--dashboard-panel-border); }
        .swp-btn-secondary:active { transform: scale(0.985); }

        /* danger button */
        .swp-btn-danger {
          display: inline-flex; align-items: center; justify-content: center; gap: 6px;
          height: 40px; padding: 0 16px; border-radius: 12px;
          background: rgba(239,68,68,0.08); color: #dc2626;
          border: 1px solid rgba(239,68,68,0.20); font-size: 13px; font-weight: 600;
          cursor: pointer; transition: background 0.15s, transform 0.12s;
        }
        .swp-btn-danger:hover  { background: rgba(239,68,68,0.14); }
        .swp-btn-danger:active { transform: scale(0.985); }
        .swp-btn-danger:disabled { opacity: 0.4; cursor: not-allowed; }

        /* icon action button */
        .swp-btn-icon {
          display: inline-flex; align-items: center; justify-content: center; gap: 6px;
          height: 40px; padding: 0 16px; border-radius: 12px;
          background: var(--dashboard-chip-bg);
          color: var(--sidebar-foreground); font-size: 13px; font-weight: 600;
          border: 1px solid var(--dashboard-panel-border); cursor: pointer;
          transition: background 0.15s, transform 0.12s;
        }
        .swp-btn-icon:hover  { background: var(--dashboard-panel-border); }
        .swp-btn-icon:active { transform: scale(0.985); }
        .swp-btn-icon:disabled { opacity: 0.4; cursor: not-allowed; }

        /* tap target: no highlight on mobile */
        .swp-tappable { -webkit-tap-highlight-color: transparent; }

        /* amount input — large */
        .swp-amount-input {
          width: 100%; height: 60px; border-radius: 14px; padding: 0 16px 0 40px;
          font-size: 22px; font-weight: 600; letter-spacing: -0.02em;
          background: var(--dashboard-chip-bg);
          border: 1.5px solid var(--dashboard-panel-border);
          color: var(--sidebar-foreground); outline: none;
          transition: border-color 0.15s, box-shadow 0.15s;
        }
        .swp-amount-input:focus {
          border-color: var(--sidebar-primary, #2563eb);
          box-shadow: 0 0 0 3px rgba(37,99,235,0.12);
        }
        .swp-amount-input::placeholder { color: var(--sidebar-foreground); opacity: 0.3; font-weight: 400; }

        /* regular input */
        .swp-input {
          width: 100%; height: 52px; border-radius: 14px; padding: 0 16px;
          font-size: 15px; font-weight: 500;
          background: var(--dashboard-chip-bg);
          border: 1.5px solid var(--dashboard-panel-border);
          color: var(--sidebar-foreground); outline: none;
          transition: border-color 0.15s, box-shadow 0.15s;
        }
        .swp-input:focus {
          border-color: var(--sidebar-primary, #2563eb);
          box-shadow: 0 0 0 3px rgba(37,99,235,0.12);
        }

        /* method selector */
        .swp-method-item {
          display: flex; align-items: center; justify-content: space-between; gap: 12px;
          padding: 14px 16px; border-radius: 14px;
          border: 1.5px solid var(--dashboard-panel-border);
          background: var(--dashboard-chip-bg);
          cursor: pointer; width: 100%; text-align: left;
          transition: border-color 0.15s, background 0.15s, transform 0.12s;
        }
        .swp-method-item:active { transform: scale(0.99); }
        .swp-method-item.selected {
          border-color: var(--sidebar-primary, #2563eb);
          background: rgba(37,99,235,0.06);
        }

        /* day quick-pick chip */
        .swp-day-chip {
          height: 44px; width: 44px; border-radius: 12px;
          display: flex; align-items: center; justify-content: center;
          font-size: 14px; font-weight: 600;
          border: 1.5px solid var(--dashboard-panel-border);
          background: var(--dashboard-chip-bg);
          color: var(--sidebar-foreground);
          cursor: pointer; transition: border-color 0.13s, background 0.13s, transform 0.11s;
        }
        .swp-day-chip:active { transform: scale(0.93); }
        .swp-day-chip.selected {
          border-color: var(--sidebar-primary, #2563eb);
          background: rgba(37,99,235,0.10);
          color: var(--sidebar-primary, #2563eb);
        }

        /* hero amount */
        .swp-hero-amount {
          font-size: clamp(28px, 7vw, 40px);
          font-weight: 700;
          letter-spacing: -0.03em;
          line-height: 1.05;
          color: var(--sidebar-foreground);
        }

        /* progress track */
        .swp-progress-track {
          height: 4px; border-radius: 99px;
          background: var(--dashboard-panel-border);
          overflow: hidden;
        }
        .swp-progress-fill {
          height: 100%; border-radius: 99px;
          background: var(--sidebar-primary, #2563eb);
          transition: width 0.6s cubic-bezier(0.22,1,0.36,1);
        }

        /* review row */
        .swp-review-row {
          display: flex; align-items: center; justify-content: space-between; gap: 16px;
          padding: 13px 16px;
        }
      `}</style>

      {/* ── header ─────────────────────────────────────────── */}
      <motion.div
        initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
        transition={{ duration: DUR, ease: EASE }}
        className="px-4 pt-5 sm:px-6 lg:px-8 lg:pt-7"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="mb-2.5 inline-flex items-center gap-1.5 rounded-full border border-[var(--dashboard-panel-border)] bg-[var(--dashboard-chip-bg)] px-3 py-1 text-xs font-semibold text-sidebar-foreground/50">
              <Repeat2 className="h-3 w-3 text-sidebar-primary" />
              Automated Payouts
            </div>
            <h1 className="text-2xl font-bold tracking-[-0.03em] text-sidebar-foreground sm:text-3xl">
              Smart Withdrawal Plan
            </h1>
            <p className="mt-1.5 text-sm text-sidebar-foreground/50 max-w-md">
              Schedule automatic monthly withdrawals from your AMOTCX wallet.
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2 pt-1">
            <button
              type="button" onClick={load} disabled={loading}
              aria-label="Refresh"
              className="swp-tappable swp-btn-icon !h-9 !w-9 !p-0"
            >
              <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />
            </button>
          </div>
        </div>
      </motion.div>

      {/* ── error ──────────────────────────────────────────── */}
      <AnimatePresence>
        {error && (
          <motion.div {...fadeSlideUp} className="mx-4 mt-4 sm:mx-6 lg:mx-8">
            <div className="flex items-start gap-3 rounded-2xl border border-red-500/20 bg-red-500/8 px-4 py-3">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-500" />
              <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── content ────────────────────────────────────────── */}
      <div className="px-4 pb-20 sm:px-6 lg:px-8">

        {/* ── HERO ── */}
        <motion.div
          initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
          transition={{ duration: DUR, ease: EASE, delay: 0.04 }}
          className="swp-section"
        >
          {loading ? (
            <Skeleton className="h-56 rounded-[20px]" />
          ) : activePlan ? (
            <HeroCard
              plan={activePlan}
              daysLeft={daysLeft}
              saving={saving}
              onEdit={() => openEdit(activePlan)}
              onPause={() => changeStatus(activePlan, "paused")}
              onResume={() => changeStatus(activePlan, "active")}
              onCancel={() => changeStatus(activePlan, "cancelled")}
            />
          ) : (
            <EmptyHero onCreateClick={openCreate} />
          )}
        </motion.div>

        {/* ── UPCOMING ── */}
        <AnimatePresence>
          {!loading && activePlan && activePlan.status === "active" && (
            <motion.div
              {...fadeSlideUp}
              transition={{ duration: DUR, ease: EASE, delay: 0.06 }}
              className="swp-section"
            >
              <UpcomingCard plan={activePlan} daysLeft={daysLeft} />
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── PLANS LIST ── */}
        <motion.div
          initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
          transition={{ duration: DUR, ease: EASE, delay: 0.08 }}
          className="swp-section"
        >
          <Card noPad>
            {/* header */}
            <div className="flex items-center justify-between gap-3 px-5 py-4 sm:px-6">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-sidebar-foreground/40">
                  Withdrawal Plans
                </p>
                <h2 className="mt-0.5 text-base font-semibold tracking-[-0.02em] text-sidebar-foreground">
                  {overview.plans.length === 0 ? "No plans yet" : `${overview.plans.length} plan${overview.plans.length > 1 ? "s" : ""}`}
                </h2>
              </div>
              {/* Only show create button if no live plan exists */}
              {!hasLivePlan && !loading && (
                <button
                  type="button" onClick={openCreate}
                  className="swp-tappable swp-btn-icon !h-9 gap-1.5 !px-3"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span className="text-xs">New SWP</span>
                </button>
              )}
            </div>

            <Divider />

            {/* rows */}
            {loading ? (
              <div className="p-5">
                <SkeletonRows n={2} />
              </div>
            ) : overview.plans.length === 0 ? (
              <div className="flex flex-col items-center gap-3 py-10 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--dashboard-panel-border)] bg-[var(--dashboard-chip-bg)] text-sidebar-foreground/40">
                  <Repeat2 className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-sidebar-foreground">No plans yet</p>
                  <p className="mt-0.5 text-xs text-sidebar-foreground/45">Create your first withdrawal plan below.</p>
                </div>
                <button type="button" onClick={openCreate} className="swp-tappable swp-btn-primary !h-10 !w-auto px-5 text-sm">
                  Create SWP <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <ul>
                {overview.plans.map((plan, i) => (
                  <li key={plan.id}>
                    <button
                      type="button"
                      onClick={() => openEdit(plan)}
                      className="swp-tappable flex w-full items-center justify-between gap-3 px-5 py-4 text-left transition-colors hover:bg-[var(--dashboard-chip-bg)] active:scale-[0.99] sm:px-6"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold tracking-[-0.015em] text-sidebar-foreground">
                            {formatInr(plan.amount)}
                          </span>
                          <StatusPill status={plan.status} />
                        </div>
                        <p className="mt-1 truncate text-xs text-sidebar-foreground/45">
                          Day {plan.execution_day} of every month · {describePaymentMethod(plan.paymentMethod)}
                        </p>
                      </div>
                      <ChevronRight className="h-4 w-4 shrink-0 text-sidebar-foreground/30" />
                    </button>
                    {i < overview.plans.length - 1 && <Divider className="mx-5" />}
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </motion.div>

        {/* ── HISTORY ── */}
        <motion.div
          initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
          transition={{ duration: DUR, ease: EASE, delay: 0.10 }}
          className="swp-section"
        >
          <Card noPad>
            <div className="px-5 py-4 sm:px-6">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-sidebar-foreground/40">
                Transaction History
              </p>
              <h2 className="mt-0.5 text-base font-semibold tracking-[-0.02em] text-sidebar-foreground">
                Past withdrawals
              </h2>
            </div>

            <Divider />

            {loading ? (
              <div className="p-5"><SkeletonRows n={3} h="h-14" /></div>
            ) : overview.logs.length === 0 ? (
              <div className="py-10 text-center text-sm text-sidebar-foreground/45">
                Your withdrawal history will appear here.
              </div>
            ) : (
              <ul>
                {overview.logs.map((log, i) => (
                  <li key={log.id}>
                    <div className="flex items-center justify-between gap-3 px-5 py-3.5 sm:px-6">
                      <div className="min-w-0">
                        <p className="font-semibold tracking-[-0.01em] text-sidebar-foreground">
                          {formatInr(log.amount)}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-sidebar-foreground/45">
                          {formatSwpDate(log.scheduled_for)}
                          {log.order_id  ? ` · ${log.order_id.slice(0, 8).toUpperCase()}` : ""}
                          {log.failure_reason ? ` · ${log.failure_reason}` : ""}
                        </p>
                      </div>
                      <StatusPill status={log.status} />
                    </div>
                    {i < overview.logs.length - 1 && <Divider className="mx-5" />}
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </motion.div>

      </div>

      {/* ── MODALS ── */}
      <AnimatePresence>
        {formOpen && (
          <PlanFormModal
            form={form}
            setForm={setForm}
            paymentMethods={methods}
            selectedMethod={selectedMethod}
            minAmount={minAmount}
            amountNum={amountNum}
            formValid={formValid}
            editing={Boolean(editingPlan)}
            saving={saving}
            error={error}
            onClose={() => setFormOpen(false)}
            onSubmit={submitPlan}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {successPlan && (
          <SuccessModal plan={successPlan} onClose={() => setSuccessPlan(null)} />
        )}
      </AnimatePresence>
    </div>
  );
}

/* ────────────────────────────────────────────────────────────
   HERO CARD
──────────────────────────────────────────────────────────── */

function HeroCard({
  plan, daysLeft, saving, onEdit, onPause, onResume, onCancel,
}: {
  plan: SwpPlan; daysLeft: number; saving: boolean;
  onEdit: () => void; onPause: () => void;
  onResume: () => void; onCancel: () => void;
}) {
  return (
    <Card noPad>
      {/* ── top: amount + status ── */}
      <div className="px-5 pt-5 sm:px-6 sm:pt-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-sidebar-foreground/40">
              Monthly Withdrawal
            </p>
            <p className="swp-hero-amount mt-2">
              {formatInr(plan.amount)}
            </p>
          </div>
          <div className="mt-1">
            <StatusPill status={plan.status} />
          </div>
        </div>

        {/* ── meta strip ── */}
        <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          <MetaBlock
            label="Next payout"
            value={formatSwpShortDate(plan.next_execution_date)}
            icon={<CalendarClock className="h-3.5 w-3.5" />}
          />
          <MetaBlock
            label="Days away"
            value={`${daysLeft} days`}
            icon={<Clock3 className="h-3.5 w-3.5" />}
          />
          <MetaBlock
            label="Destination"
            value={describePaymentMethod(plan.paymentMethod)}
            icon={<Wallet className="h-3.5 w-3.5" />}
            className="col-span-2 sm:col-span-1"
          />
        </div>
      </div>

      <Divider className="mt-5" />

      {/* ── action bar ── */}
      <div className="flex flex-wrap items-center gap-2 px-5 py-3.5 sm:px-6">
        <button type="button" onClick={onEdit} className="swp-tappable swp-btn-icon gap-1.5">
          <Edit3 className="h-3.5 w-3.5" />
          Edit plan
        </button>

        {plan.status === "active" && (
          <button type="button" disabled={saving} onClick={onPause} className="swp-tappable swp-btn-icon gap-1.5 disabled:opacity-40">
            <Pause className="h-3.5 w-3.5" />
            Pause
          </button>
        )}

        {plan.status === "paused" && (
          <button
            type="button" disabled={saving} onClick={onResume}
            className="swp-tappable swp-btn-icon gap-1.5 disabled:opacity-40"
            style={{ background: "var(--sidebar-primary,#2563eb)", color: "#fff", borderColor: "transparent" }}
          >
            <Play className="h-3.5 w-3.5" />
            Resume
          </button>
        )}

        {plan.status !== "cancelled" && (
          <button type="button" disabled={saving} onClick={onCancel} className="swp-tappable swp-btn-danger ml-auto disabled:opacity-40">
            {saving
              ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
              : <><Ban className="h-3.5 w-3.5" /> Cancel plan</>
            }
          </button>
        )}
      </div>
    </Card>
  );
}

/* meta block inside hero */
function MetaBlock({
  label, value, icon, className,
}: {
  label: string; value: string; icon: React.ReactNode; className?: string;
}) {
  return (
    <div className={cn(
      "rounded-[12px] border border-[var(--dashboard-panel-border)] bg-[var(--dashboard-chip-bg)] px-3.5 py-3",
      className,
    )}>
      <div className="flex items-center gap-1.5 text-sidebar-foreground/40">
        {icon}
        <span className="text-[10px] font-semibold uppercase tracking-[0.1em]">{label}</span>
      </div>
      <p className="mt-1.5 truncate text-sm font-semibold tracking-[-0.01em] text-sidebar-foreground">
        {value}
      </p>
    </div>
  );
}

/* ────────────────────────────────────────────────────────────
   EMPTY HERO
──────────────────────────────────────────────────────────── */

function EmptyHero({ onCreateClick }: { onCreateClick: () => void }) {
  return (
    <Card className="text-center">
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-[var(--dashboard-panel-border)] bg-[var(--dashboard-chip-bg)]">
        <Repeat2 className="h-6 w-6 text-sidebar-primary" />
      </div>
      <h2 className="mt-4 text-lg font-semibold tracking-[-0.02em] text-sidebar-foreground">
        No active withdrawal plan
      </h2>
      <p className="mx-auto mt-2 max-w-xs text-sm text-sidebar-foreground/50">
        Set up a recurring monthly payout to your bank account or UPI in under a minute.
      </p>
      <div className="mt-5 flex justify-center">
        <button type="button" onClick={onCreateClick} className="swp-tappable swp-btn-primary !h-11 !w-auto px-6">
          Set up SWP <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </Card>
  );
}

/* ────────────────────────────────────────────────────────────
   UPCOMING CARD
──────────────────────────────────────────────────────────── */

function UpcomingCard({ plan, daysLeft }: { plan: SwpPlan; daysLeft: number }) {
  const progress = Math.max(0, Math.min(1, 1 - daysLeft / 30));
  const pct      = Math.round(progress * 100);

  return (
    <Card>
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-sidebar-foreground/40">
            Next payout
          </p>
          <p className="mt-1 text-sm font-semibold text-sidebar-foreground">
            {formatSwpDate(plan.next_execution_date)}
          </p>
        </div>
        <div className="text-right">
          <span
            className="text-3xl font-bold tracking-[-0.04em]"
            style={{ color: "var(--sidebar-primary,#2563eb)" }}
          >
            {daysLeft}
          </span>
          <p className="text-xs text-sidebar-foreground/45">days away</p>
        </div>
      </div>

      {/* progress track */}
      <div className="swp-progress-track mt-4">
        <div className="swp-progress-fill" style={{ width: `${pct}%` }} />
      </div>
      <div className="mt-2 flex items-center justify-between text-[10px] text-sidebar-foreground/35">
        <span>Cycle start</span>
        <span>{pct}% through cycle</span>
        <span>{formatSwpShortDate(plan.next_execution_date)}</span>
      </div>

      <div className="mt-4 flex items-center gap-2 rounded-[12px] border border-[var(--dashboard-panel-border)] bg-[var(--dashboard-chip-bg)] px-3.5 py-3">
        <ShieldCheck className="h-4 w-4 shrink-0 text-sidebar-primary" />
        <p className="text-xs text-sidebar-foreground/55">
          <span className="font-semibold text-sidebar-foreground">{formatInr(plan.amount)}</span> will be transferred to {describePaymentMethod(plan.paymentMethod)} on day {plan.execution_day}.
        </p>
      </div>
    </Card>
  );
}

/* ────────────────────────────────────────────────────────────
   PLAN FORM MODAL — 4-step
──────────────────────────────────────────────────────────── */

function PlanFormModal({
  form, setForm, paymentMethods, selectedMethod,
  minAmount, amountNum, formValid, editing, saving,
  error, onClose, onSubmit,
}: {
  form: FormState;
  setForm: React.Dispatch<React.SetStateAction<FormState>>;
  paymentMethods: PaymentMethod[];
  selectedMethod?: PaymentMethod;
  minAmount: number;
  amountNum: number;
  formValid: boolean;
  editing: boolean;
  saving: boolean;
  error: string | null;
  onClose: () => void;
  onSubmit: () => void;
}) {
  /* when editing, start on amount so user sees all fields */
  const [step, setStep] = useState<FormStep>("amount");

  const stepIndex = STEPS.findIndex(s => s.id === step);

  /* per-step validation */
  const amountOk  = Number.isFinite(amountNum) && amountNum >= minAmount && amountNum > 0;
  const dateOk    = Number(form.executionDay) >= 1 && Number(form.executionDay) <= 28;
  const destOk    = Boolean(form.paymentMethodId);

  const canNext: Record<FormStep, boolean> = {
    amount:      amountOk,
    date:        dateOk,
    destination: destOk,
    review:      formValid,
  };

  const nextStep: Record<FormStep, FormStep | null> = {
    amount:      "date",
    date:        "destination",
    destination: "review",
    review:      null,
  };

  const prevStep: Record<FormStep, FormStep | null> = {
    amount:      null,
    date:        "amount",
    destination: "date",
    review:      "destination",
  };

  function goNext() {
    const n = nextStep[step];
    if (n) setStep(n);
  }
  function goBack() {
    const p = prevStep[step];
    if (p) setStep(p);
    else onClose();
  }

  return (
    <motion.div
      className="fixed inset-0 z-[90] flex items-end justify-center sm:items-center"
      style={{ background: "rgba(0,0,0,0.45)", backdropFilter: "blur(6px)" }}
      {...fadeIn}
      onMouseDown={onClose}
    >
      <motion.div
        initial={{ opacity: 0, y: 32 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 20 }}
        transition={{ duration: DUR, ease: EASE }}
        className="w-full max-w-md overflow-hidden rounded-t-[24px] border border-[var(--dashboard-panel-border)] bg-[var(--dashboard-panel-bg)] shadow-[0_-4px_40px_rgba(0,0,0,0.18)] sm:rounded-[24px] sm:shadow-[0_8px_40px_rgba(0,0,0,0.22)]"
        style={{ maxHeight: "92dvh", overflowY: "auto" }}
        onMouseDown={e => e.stopPropagation()}
      >
        {/* ── drag handle on mobile ── */}
        <div className="flex justify-center pt-3 sm:hidden">
          <div className="h-1 w-10 rounded-full bg-sidebar-foreground/20" />
        </div>

        {/* ── modal header ── */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 sm:px-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-sidebar-foreground/40">
              {editing ? "Edit Plan" : "New SWP"}
            </p>
            <h2 className="mt-0.5 text-lg font-bold tracking-[-0.025em] text-sidebar-foreground">
              {STEPS.find(s => s.id === step)?.label}
            </h2>
          </div>
          <button
            type="button" onClick={onClose} aria-label="Close"
            className="swp-tappable flex h-9 w-9 items-center justify-center rounded-full border border-[var(--dashboard-panel-border)] bg-[var(--dashboard-chip-bg)] text-sidebar-foreground/50 hover:text-sidebar-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* ── step indicator ── */}
        <div className="px-5 pb-4 sm:px-6">
          <div className="flex items-center gap-1.5 rounded-2xl border border-[var(--dashboard-panel-border)] bg-[var(--dashboard-chip-bg)] p-1">
            {STEPS.map((s, i) => {
              const done    = i < stepIndex;
              const current = i === stepIndex;
              return (
                <button
                  key={s.id}
                  type="button"
                  disabled={!done && !current}
                  onClick={() => { if (done) setStep(s.id); }}
                  className={cn(
                    "swp-tappable flex h-8 flex-1 items-center justify-center gap-1.5 rounded-xl text-xs font-semibold transition-all duration-200",
                    current ? "swp-step-active text-sidebar-foreground" : "",
                    done    ? "text-sidebar-primary cursor-pointer" : "",
                    !done && !current ? "text-sidebar-foreground/30 cursor-default" : "",
                  )}
                >
                  {done
                    ? <Check className="h-3 w-3" />
                    : <span className="text-[10px] opacity-60">{i + 1}</span>
                  }
                  <span className="hidden xs:inline sm:inline">{s.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <Divider />

        {/* ── step content ── */}
        <div className="px-5 py-5 sm:px-6">
          <AnimatePresence mode="wait">
            {step === "amount" && (
              <motion.div key="amount" {...fadeSlideUp}>
                <StepAmount
                  form={form} setForm={setForm}
                  minAmount={minAmount} amountNum={amountNum}
                  amountOk={amountOk} selectedMethod={selectedMethod}
                />
              </motion.div>
            )}
            {step === "date" && (
              <motion.div key="date" {...fadeSlideUp}>
                <StepDate form={form} setForm={setForm} />
              </motion.div>
            )}
            {step === "destination" && (
              <motion.div key="destination" {...fadeSlideUp}>
                <StepDestination
                  form={form} setForm={setForm}
                  paymentMethods={paymentMethods}
                />
              </motion.div>
            )}
            {step === "review" && (
              <motion.div key="review" {...fadeSlideUp}>
                <StepReview
                  form={form} amountNum={amountNum}
                  selectedMethod={selectedMethod}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* ── modal footer ── */}
        <div className="border-t border-[var(--dashboard-panel-border)] px-5 pb-6 pt-4 sm:px-6">
          {error && (
            <div className="mb-3 flex items-start gap-2 rounded-xl border border-red-500/20 bg-red-500/8 px-3 py-2.5">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-500" />
              <p className="text-xs text-red-600 dark:text-red-400">{error}</p>
            </div>
          )}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button" onClick={goBack}
              className="swp-tappable swp-btn-secondary"
            >
              {prevStep[step] ? "Back" : "Cancel"}
            </button>

            {step !== "review" ? (
              <button
                type="button"
                disabled={!canNext[step]}
                onClick={goNext}
                className="swp-tappable swp-btn-primary"
              >
                Continue <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                disabled={saving || !formValid}
                onClick={onSubmit}
                className="swp-tappable swp-btn-primary"
              >
                {saving
                  ? <Loader2 className="h-4 w-4 animate-spin" />
                  : <>{editing ? "Save changes" : "Confirm SWP"} <Check className="h-4 w-4" /></>
                }
              </button>
            )}
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

/* ────────────────────────────────────────────────────────────
   STEP: AMOUNT
──────────────────────────────────────────────────────────── */

function StepAmount({
  form, setForm, minAmount, amountNum, amountOk, selectedMethod,
}: {
  form: FormState;
  setForm: React.Dispatch<React.SetStateAction<FormState>>;
  minAmount: number;
  amountNum: number;
  amountOk: boolean;
  selectedMethod?: PaymentMethod;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => { inputRef.current?.focus(); }, []);

  const presets = [5000, 10000, 25000, 50000];

  return (
    <div className="space-y-4">
      <div>
        <label className="mb-2 block text-sm font-semibold text-sidebar-foreground">
          Monthly withdrawal amount
        </label>
        <div className="relative">
          <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xl font-bold text-sidebar-foreground/35 select-none">
            ₹
          </span>
          <input
            ref={inputRef}
            value={form.amount}
            onChange={e => setForm(c => ({ ...c, amount: e.target.value }))}
            inputMode="decimal"
            placeholder="0"
            className="swp-amount-input"
            style={{ paddingLeft: "38px" }}
          />
        </div>

        {/* validation hint */}
        <p className={cn(
          "mt-1.5 text-xs transition-colors",
          form.amount && !amountOk
            ? "text-red-500"
            : "text-sidebar-foreground/40",
        )}>
          {form.amount && !amountOk
            ? `Minimum is ${formatInr(minAmount)}${selectedMethod ? ` for ${selectedMethod.type === "upi" ? "UPI" : "bank transfer"}` : ""}`
            : `Minimum ${formatInr(minAmount)}${selectedMethod ? ` for ${selectedMethod.type === "upi" ? "UPI" : "bank transfer"}` : ""}`
          }
        </p>
      </div>

      {/* quick presets */}
      <div>
        <p className="mb-2 text-xs font-semibold text-sidebar-foreground/40">Quick amounts</p>
        <div className="grid grid-cols-4 gap-2">
          {presets.map(p => (
            <button
              key={p}
              type="button"
              onClick={() => setForm(c => ({ ...c, amount: String(p) }))}
              className={cn(
                "swp-tappable rounded-[12px] border py-2.5 text-xs font-semibold transition-all",
                form.amount === String(p)
                  ? "border-sidebar-primary bg-sidebar-primary/8 text-sidebar-primary"
                  : "border-[var(--dashboard-panel-border)] bg-[var(--dashboard-chip-bg)] text-sidebar-foreground hover:border-sidebar-foreground/30",
              )}
            >
              {p >= 100000 ? `${p / 100000}L` : `${p / 1000}K`}
            </button>
          ))}
        </div>
      </div>

      {/* live formatted preview */}
      {amountOk && (
        <motion.div {...fadeSlideUp} className="rounded-[12px] border border-[var(--dashboard-panel-border)] bg-[var(--dashboard-chip-bg)] px-4 py-3">
          <p className="text-xs text-sidebar-foreground/45">
            You will receive
            <span className="mx-1 font-semibold text-sidebar-foreground">{formatInr(amountNum)}</span>
            every month
          </p>
        </motion.div>
      )}
    </div>
  );
}

/* ────────────────────────────────────────────────────────────
   STEP: DATE
──────────────────────────────────────────────────────────── */

function StepDate({
  form, setForm,
}: {
  form: FormState;
  setForm: React.Dispatch<React.SetStateAction<FormState>>;
}) {
  const quickDays = [1, 5, 7, 10, 15, 20, 25, 28];

  return (
    <div className="space-y-4">
      <div>
        <p className="mb-1 text-sm font-semibold text-sidebar-foreground">
          Which day of the month?
        </p>
        <p className="text-xs text-sidebar-foreground/45">
          Your withdrawal runs on this day every month. Choose 1–28.
        </p>
      </div>

      {/* quick day chips */}
      <div className="grid grid-cols-4 gap-2">
        {quickDays.map(d => (
          <button
            key={d}
            type="button"
            onClick={() => setForm(c => ({ ...c, executionDay: String(d) }))}
            className={cn(
              "swp-tappable swp-day-chip",
              form.executionDay === String(d) ? "selected" : "",
            )}
          >
            {d}
          </button>
        ))}
      </div>

      {/* manual override */}
      <div>
        <label className="mb-1.5 block text-xs font-semibold text-sidebar-foreground/40">
          Custom day
        </label>
        <input
          value={form.executionDay}
          onChange={e => setForm(c => ({ ...c, executionDay: e.target.value }))}
          inputMode="numeric"
          placeholder="e.g. 12"
          className="swp-input"
        />
      </div>

      {/* context */}
      {form.executionDay && Number(form.executionDay) >= 1 && Number(form.executionDay) <= 28 && (
        <motion.div {...fadeSlideUp} className="rounded-[12px] border border-[var(--dashboard-panel-border)] bg-[var(--dashboard-chip-bg)] px-4 py-3">
          <p className="text-xs text-sidebar-foreground/50">
            Withdrawal runs on the
            <span className="mx-1 font-semibold text-sidebar-foreground">{form.executionDay}{
              Number(form.executionDay) === 1 ? "st"
              : Number(form.executionDay) === 2 ? "nd"
              : Number(form.executionDay) === 3 ? "rd"
              : "th"
            }</span>
            of every month
          </p>
        </motion.div>
      )}
    </div>
  );
}

/* ────────────────────────────────────────────────────────────
   STEP: DESTINATION
──────────────────────────────────────────────────────────── */

function StepDestination({
  form, setForm, paymentMethods,
}: {
  form: FormState;
  setForm: React.Dispatch<React.SetStateAction<FormState>>;
  paymentMethods: PaymentMethod[];
}) {
  if (paymentMethods.length === 0) {
    return (
      <div className="space-y-4">
        <div className="rounded-[14px] border border-amber-500/25 bg-amber-500/8 p-4">
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
            <div>
              <p className="text-sm font-semibold text-amber-600 dark:text-amber-400">
                No payout method found
              </p>
              <p className="mt-1 text-xs text-amber-600/70 dark:text-amber-400/70">
                Add a bank account or UPI ID first, then come back to set up your SWP.
              </p>
            </div>
          </div>
          <Link
            href="/payment-methods"
            className="swp-tappable mt-3 inline-flex h-9 items-center gap-1.5 rounded-xl bg-amber-600 px-4 text-xs font-semibold text-white hover:bg-amber-700"
          >
            Add payout method <ArrowRight className="h-3 w-3" />
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <p className="text-sm font-semibold text-sidebar-foreground">Where should we send it?</p>
        <p className="mt-0.5 text-xs text-sidebar-foreground/45">Choose the account that receives your withdrawal.</p>
      </div>

      <ul className="space-y-2">
        {paymentMethods.map(m => {
          const sel = form.paymentMethodId === m.id;
          return (
            <li key={m.id}>
              <button
                type="button"
                onClick={() => setForm(c => ({ ...c, paymentMethodId: m.id }))}
                className={cn("swp-tappable swp-method-item", sel ? "selected" : "")}
              >
                <div className="min-w-0">
                  <p className={cn("text-sm font-semibold", sel ? "text-sidebar-primary" : "text-sidebar-foreground")}>
                    {describeUiMethod(m)}
                  </p>
                  <p className="mt-0.5 text-xs text-sidebar-foreground/40">
                    {m.type === "upi" ? "UPI transfer" : "Bank transfer"}
                  </p>
                </div>
                <div className={cn(
                  "flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition-all",
                  sel
                    ? "border-sidebar-primary bg-sidebar-primary"
                    : "border-[var(--dashboard-panel-border)] bg-transparent",
                )}>
                  {sel && <Check className="h-3 w-3 text-white" />}
                </div>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/* ────────────────────────────────────────────────────────────
   STEP: REVIEW
──────────────────────────────────────────────────────────── */

function StepReview({
  form, amountNum, selectedMethod,
}: {
  form: FormState;
  amountNum: number;
  selectedMethod?: PaymentMethod;
}) {
  const rows = [
    { label: "Amount",        value: formatInr(amountNum) },
    { label: "Frequency",     value: "Monthly" },
    { label: "Execution day", value: `Day ${form.executionDay} of every month` },
    { label: "Destination",   value: selectedMethod ? describeUiMethod(selectedMethod) : "—" },
  ];

  return (
    <div className="space-y-4">
      <div>
        <p className="text-sm font-semibold text-sidebar-foreground">Review your plan</p>
        <p className="mt-0.5 text-xs text-sidebar-foreground/45">
          Confirm the details below. You can edit anytime.
        </p>
      </div>

      <div className="overflow-hidden rounded-[14px] border border-[var(--dashboard-panel-border)] bg-[var(--dashboard-chip-bg)]">
        {rows.map((row, i) => (
          <div key={row.label}>
            <div className="swp-review-row">
              <span className="text-sm text-sidebar-foreground/50">{row.label}</span>
              <span className="max-w-[56%] truncate text-right text-sm font-semibold text-sidebar-foreground">
                {row.value}
              </span>
            </div>
            {i < rows.length - 1 && <Divider />}
          </div>
        ))}
      </div>

      <div className="flex items-start gap-2.5 rounded-[12px] border border-[var(--dashboard-panel-border)] bg-[var(--dashboard-chip-bg)] px-3.5 py-3">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-sidebar-primary" />
        <p className="text-xs text-sidebar-foreground/55">
          This plan can be paused or cancelled at any time from your dashboard.
        </p>
      </div>
    </div>
  );
}

/* ────────────────────────────────────────────────────────────
   SUCCESS MODAL
──────────────────────────────────────────────────────────── */

function SuccessModal({ plan, onClose }: { plan: SwpPlan; onClose: () => void }) {
  return (
    <motion.div
      className="fixed inset-0 z-[90] flex items-center justify-center p-4"
      style={{ background: "rgba(0,0,0,0.45)", backdropFilter: "blur(6px)" }}
      {...fadeIn}
      onMouseDown={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 8 }}
        transition={{ duration: DUR, ease: EASE }}
        className="w-full max-w-sm overflow-hidden rounded-[24px] border border-[var(--dashboard-panel-border)] bg-[var(--dashboard-panel-bg)] p-6 shadow-[0_8px_40px_rgba(0,0,0,0.22)]"
        onMouseDown={e => e.stopPropagation()}
      >
        {/* icon */}
        <div className="text-center">
          <motion.div
            initial={{ scale: 0.7, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.22, ease: EASE }}
            className="mx-auto flex h-16 w-16 items-center justify-center rounded-full"
            style={{ background: "rgba(16,185,129,0.12)", border: "1.5px solid rgba(16,185,129,0.25)" }}
          >
            <CheckCircle2 className="h-8 w-8" style={{ color: "#059669" }} />
          </motion.div>
          <h2 className="mt-4 text-xl font-bold tracking-[-0.03em] text-sidebar-foreground">
            SWP is active
          </h2>
          <p className="mt-1.5 text-sm text-sidebar-foreground/50">
            Your monthly withdrawal is scheduled and ready.
          </p>
        </div>

        {/* summary */}
        <div className="mt-5 overflow-hidden rounded-[14px] border border-[var(--dashboard-panel-border)] bg-[var(--dashboard-chip-bg)]">
          {[
            { label: "Amount",    value: formatInr(plan.amount) },
            { label: "Next date", value: formatSwpDate(plan.next_execution_date) },
            { label: "Destination", value: describePaymentMethod(plan.paymentMethod) },
          ].map((row, i, arr) => (
            <div key={row.label}>
              <div className="swp-review-row">
                <span className="text-sm text-sidebar-foreground/50">{row.label}</span>
                <span className="max-w-[55%] truncate text-right text-sm font-semibold text-sidebar-foreground">
                  {row.value}
                </span>
              </div>
              {i < arr.length - 1 && <Divider />}
            </div>
          ))}
        </div>

        <button
          type="button" onClick={onClose}
          className="swp-tappable swp-btn-primary mt-5"
        >
          Done
        </button>
      </motion.div>
    </motion.div>
  );
}
