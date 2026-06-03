"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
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
  swpStatusLabel,
  updateSwpPlan,
  type SwpPlan,
  type SwpOverview,
} from "@/lib/db/swp";
import {
  fetchPaymentMethodsForCheckout,
  type PaymentMethod,
} from "@/lib/db/payment-methods";
import { cn } from "@/lib/utils";

type FormState = {
  amount: string;
  executionDay: string;
  paymentMethodId: string;
};

const emptyOverview: SwpOverview = {
  plans: [],
  logs: [],
};

function describeUiPaymentMethod(method: PaymentMethod) {
  if (method.type === "upi") {
    return method.upiId ? `UPI • ${method.upiId}` : "UPI";
  }

  return `${method.bankName || "Bank account"} • ${maskAccountNumber(method.accountNumber)}`;
}

function minimumForMethod(method?: PaymentMethod) {
  if (!method) return 0;
  return method.type === "upi" ? 3000 : 10000;
}

function statusClass(status: string) {
  if (status === "active" || status === "completed") {
    return "border-emerald-500/20 bg-emerald-500/10 text-emerald-500";
  }
  if (status === "paused" || status === "processing" || status === "scheduled") {
    return "border-amber-500/20 bg-amber-500/10 text-amber-500";
  }
  return "border-red-500/20 bg-red-500/10 text-red-500";
}

export function SwpPage() {
  const user = useDashboardUser();
  const prefersReducedMotion = useReducedMotion();
  const [overview, setOverview] = useState<SwpOverview>(emptyOverview);
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState<SwpPlan | null>(null);
  const [successPlan, setSuccessPlan] = useState<SwpPlan | null>(null);
  const [form, setForm] = useState<FormState>({
    amount: "",
    executionDay: "5",
    paymentMethodId: "",
  });

  const reveal = prefersReducedMotion ? false : { opacity: 0, y: 14 };
  const show = prefersReducedMotion ? undefined : { opacity: 1, y: 0 };

  const load = useCallback(async () => {
    if (!user.id) return;
    setLoading(true);
    setError(null);
    try {
      const [swp, methods] = await Promise.all([
        fetchSwpOverview(user.id),
        fetchPaymentMethodsForCheckout(user.id),
      ]);
      setOverview(swp);
      setPaymentMethods(methods);
      setForm((current) => ({
        ...current,
        paymentMethodId: current.paymentMethodId || methods[0]?.id || "",
      }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load SWP.");
    } finally {
      setLoading(false);
    }
  }, [user.id]);

  useEffect(() => {
    load();
  }, [load]);

  const activePlan = useMemo(
    () =>
      overview.plans.find((plan) => plan.status === "active") ??
      overview.plans.find((plan) => plan.status !== "cancelled") ??
      overview.plans[0] ??
      null,
    [overview.plans],
  );

  const selectedMethod = useMemo(
    () => paymentMethods.find((method) => method.id === form.paymentMethodId),
    [form.paymentMethodId, paymentMethods],
  );

  const amount = Number(form.amount);
  const minAmount = minimumForMethod(selectedMethod);
  const formValid =
    Number.isFinite(amount) &&
    amount >= minAmount &&
    Number(form.executionDay) >= 1 &&
    Number(form.executionDay) <= 28 &&
    Boolean(form.paymentMethodId);

  const openCreate = () => {
    setEditingPlan(null);
    setForm({
      amount: "",
      executionDay: "5",
      paymentMethodId: paymentMethods[0]?.id || "",
    });
    setFormOpen(true);
  };

  const openEdit = (plan: SwpPlan) => {
    setEditingPlan(plan);
    setForm({
      amount: String(plan.amount),
      executionDay: String(plan.execution_day),
      paymentMethodId: plan.payment_method_id ?? paymentMethods[0]?.id ?? "",
    });
    setFormOpen(true);
  };

  const refreshAfterMutation = async () => {
    await load();
  };

  const submitPlan = async () => {
    if (!user.id || !formValid) return;
    setSaving(true);
    setError(null);
    try {
      if (editingPlan) {
        await updateSwpPlan(user.id, editingPlan.id, {
          amount,
          executionDay: Number(form.executionDay),
          paymentMethodId: form.paymentMethodId,
        });
      } else {
        await createSwpPlan(user.id, {
          amount,
          executionDay: Number(form.executionDay),
          paymentMethodId: form.paymentMethodId,
        });
      }
      setReviewOpen(false);
      setFormOpen(false);
      await refreshAfterMutation();
      const latest = (await fetchSwpOverview(user.id)).plans[0] ?? null;
      setSuccessPlan(latest);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save SWP.");
    } finally {
      setSaving(false);
    }
  };

  const changeStatus = async (
    plan: SwpPlan,
    status: "active" | "paused" | "cancelled",
  ) => {
    if (!user.id) return;
    setSaving(true);
    setError(null);
    try {
      await setSwpPlanStatus(user.id, plan.id, status, plan.execution_day);
      await refreshAfterMutation();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update SWP.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="w-full max-w-full overflow-x-hidden px-4 py-5 sm:px-6 lg:px-8 lg:py-8">
      <motion.div
        initial={reveal}
        animate={show}
        transition={{ duration: 0.22, ease: "easeOut" }}
        className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"
      >
        <div>
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-[var(--dashboard-panel-border)] bg-[var(--dashboard-chip-bg)] px-3 py-1 text-xs font-semibold text-sidebar-foreground/60">
            <Repeat2 className="h-3.5 w-3.5 text-sidebar-primary" />
            SWP
          </div>
          <h1 className="text-2xl font-semibold tracking-[-0.035em] text-sidebar-foreground lg:text-4xl">
            Smart Withdrawal Plan
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-sidebar-foreground/55">
            Automate recurring withdrawals from your AMOTCX wallet.
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={load}
            disabled={loading}
            className="h-11 rounded-2xl border-[var(--dashboard-panel-border)] bg-[var(--dashboard-card-surface)]"
          >
            <RefreshCw className={cn("mr-2 h-4 w-4", loading && "animate-spin")} />
            Refresh
          </Button>
          <Button
            onClick={openCreate}
            className="h-11 rounded-2xl bg-sidebar-primary px-4 text-white active:scale-[0.98]"
          >
            <Plus className="mr-2 h-4 w-4" />
            Create SWP
          </Button>
        </div>
      </motion.div>

      {error && (
        <div className="mb-4 rounded-2xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-500">
          {error}
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[1.15fr_0.85fr]">
        <motion.section
          initial={reveal}
          animate={show}
          transition={{ duration: 0.24, ease: "easeOut" }}
          className="dashboard-card rounded-[1.6rem] p-4 sm:p-5"
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-sidebar-foreground/40">
                Active Plan
              </p>
              <h2 className="mt-2 text-xl font-semibold tracking-[-0.03em] text-sidebar-foreground sm:text-2xl">
                {activePlan ? "Monthly Withdrawal" : "No active plan"}
              </h2>
            </div>
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl border border-sidebar-border/70 bg-[var(--dashboard-chip-bg)] text-sidebar-primary">
              <CalendarClock className="h-5 w-5" />
            </span>
          </div>

          {loading ? (
            <div className="mt-8 grid gap-3 sm:grid-cols-2">
              {Array.from({ length: 4 }).map((_, index) => (
                <Skeleton key={index} className="h-24 rounded-2xl" />
              ))}
            </div>
          ) : activePlan ? (
            <>
              <div className="mt-6 grid gap-3 sm:grid-cols-2">
                <MetricCard label="Monthly Amount" value={formatInr(activePlan.amount)} />
                <MetricCard
                  label="Next Withdrawal"
                  value={formatSwpDate(activePlan.next_execution_date)}
                />
                <MetricCard
                  label="Destination"
                  value={describePaymentMethod(activePlan.paymentMethod)}
                />
                <div className="rounded-2xl border border-[var(--dashboard-panel-border)] bg-[var(--dashboard-chip-bg)] p-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-sidebar-foreground/40">
                    Status
                  </p>
                  <span
                    className={cn(
                      "mt-3 inline-flex rounded-full border px-3 py-1 text-xs font-semibold",
                      statusClass(activePlan.status),
                    )}
                  >
                    {swpStatusLabel(activePlan.status)}
                  </span>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  onClick={() => openEdit(activePlan)}
                  className="h-10 rounded-2xl border-[var(--dashboard-panel-border)] bg-[var(--dashboard-card-surface)]"
                >
                  <Edit3 className="mr-2 h-4 w-4" />
                  Edit
                </Button>
                {activePlan.status === "active" ? (
                  <Button
                    variant="outline"
                    disabled={saving}
                    onClick={() => changeStatus(activePlan, "paused")}
                    className="h-10 rounded-2xl border-[var(--dashboard-panel-border)] bg-[var(--dashboard-card-surface)]"
                  >
                    <Pause className="mr-2 h-4 w-4" />
                    Pause
                  </Button>
                ) : activePlan.status === "paused" ? (
                  <Button
                    disabled={saving}
                    onClick={() => changeStatus(activePlan, "active")}
                    className="h-10 rounded-2xl bg-sidebar-primary text-white"
                  >
                    <Play className="mr-2 h-4 w-4" />
                    Resume
                  </Button>
                ) : null}
                {activePlan.status !== "cancelled" && (
                  <Button
                    variant="outline"
                    disabled={saving}
                    onClick={() => changeStatus(activePlan, "cancelled")}
                    className="h-10 rounded-2xl border-red-500/20 bg-red-500/10 text-red-500 hover:bg-red-500/15"
                  >
                    <Ban className="mr-2 h-4 w-4" />
                    Cancel
                  </Button>
                )}
              </div>
            </>
          ) : (
            <div className="mt-8 rounded-3xl border border-dashed border-[var(--dashboard-panel-border)] bg-[var(--dashboard-chip-bg)] p-6">
              <p className="text-lg font-semibold text-sidebar-foreground">
                Set your monthly payout once.
              </p>
              <p className="mt-2 max-w-md text-sm text-sidebar-foreground/55">
                Choose an amount, date, and payout method. AMOTCX creates the withdrawal when it is due.
              </p>
              <Button
                onClick={openCreate}
                className="mt-5 h-11 rounded-2xl bg-sidebar-primary px-5 text-white"
              >
                Create SWP
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </div>
          )}
        </motion.section>

        <motion.section
          initial={reveal}
          animate={show}
          transition={{ duration: 0.26, ease: "easeOut" }}
          className="dashboard-card rounded-[1.6rem] p-4 sm:p-5"
        >
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-sidebar-foreground/40">
                Upcoming
              </p>
              <h2 className="mt-2 text-xl font-semibold tracking-[-0.03em] text-sidebar-foreground">
                Next payout
              </h2>
            </div>
            <ShieldCheck className="h-5 w-5 text-sidebar-primary" />
          </div>

          {loading ? (
            <div className="mt-6 space-y-3">
              <Skeleton className="h-12 rounded-2xl" />
              <Skeleton className="h-12 rounded-2xl" />
              <Skeleton className="h-12 rounded-2xl" />
            </div>
          ) : activePlan ? (
            <div className="mt-6 space-y-3">
              <TimelineRow
                label="Amount"
                value={formatInr(activePlan.amount)}
                icon={<Repeat2 className="h-4 w-4" />}
              />
              <TimelineRow
                label="Date"
                value={formatSwpShortDate(activePlan.next_execution_date)}
                icon={<CalendarClock className="h-4 w-4" />}
              />
              <TimelineRow
                label="Remaining"
                value={`${daysUntilSwp(activePlan.next_execution_date) ?? 0} days`}
                icon={<Clock3 className="h-4 w-4" />}
              />
            </div>
          ) : (
            <div className="mt-6 rounded-2xl bg-[var(--dashboard-chip-bg)] p-4 text-sm text-sidebar-foreground/55">
              Your upcoming payout appears here after setup.
            </div>
          )}
        </motion.section>
      </div>

      <motion.section
        initial={reveal}
        animate={show}
        transition={{ duration: 0.28, ease: "easeOut" }}
        className="mt-4 dashboard-card rounded-[1.6rem] p-4 sm:p-5"
      >
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-sidebar-foreground/40">
              Plans
            </p>
            <h2 className="mt-1 text-lg font-semibold tracking-[-0.02em] text-sidebar-foreground">
              Withdrawal plans
            </h2>
          </div>
          <Button
            variant="outline"
            onClick={openCreate}
            className="h-10 rounded-2xl border-[var(--dashboard-panel-border)] bg-[var(--dashboard-card-surface)]"
          >
            <Plus className="mr-2 h-4 w-4" />
            New
          </Button>
        </div>

        {loading ? (
          <div className="space-y-3">
            {Array.from({ length: 3 }).map((_, index) => (
              <Skeleton key={index} className="h-20 rounded-2xl" />
            ))}
          </div>
        ) : overview.plans.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[var(--dashboard-panel-border)] p-6 text-center text-sm text-sidebar-foreground/55">
            No SWP plans yet.
          </div>
        ) : (
          <div className="space-y-3">
            {overview.plans.map((plan) => (
              <button
                key={plan.id}
                type="button"
                onClick={() => openEdit(plan)}
                className="premium-tap flex w-full items-center justify-between gap-3 rounded-2xl border border-[var(--dashboard-panel-border)] bg-[var(--dashboard-chip-bg)] p-4 text-left transition-all hover:bg-[var(--dashboard-card-surface)] active:scale-[0.99]"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold text-sidebar-foreground">
                      {formatInr(plan.amount)}
                    </p>
                    <span
                      className={cn(
                        "rounded-full border px-2.5 py-1 text-[11px] font-semibold",
                        statusClass(plan.status),
                      )}
                    >
                      {swpStatusLabel(plan.status)}
                    </span>
                  </div>
                  <p className="mt-1 truncate text-sm text-sidebar-foreground/50">
                    {formatSwpShortDate(plan.next_execution_date)} · {describePaymentMethod(plan.paymentMethod)}
                  </p>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-sidebar-foreground/35" />
              </button>
            ))}
          </div>
        )}
      </motion.section>

      <motion.section
        initial={reveal}
        animate={show}
        transition={{ duration: 0.3, ease: "easeOut" }}
        className="mt-4 dashboard-card rounded-[1.6rem] p-4 sm:p-5"
      >
        <div className="mb-4">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-sidebar-foreground/40">
            History
          </p>
          <h2 className="mt-1 text-lg font-semibold tracking-[-0.02em] text-sidebar-foreground">
            Past withdrawals
          </h2>
        </div>

        {loading ? (
          <div className="space-y-3">
            {Array.from({ length: 3 }).map((_, index) => (
              <Skeleton key={index} className="h-16 rounded-2xl" />
            ))}
          </div>
        ) : overview.logs.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[var(--dashboard-panel-border)] p-6 text-center text-sm text-sidebar-foreground/55">
            Executions appear here after your first scheduled payout.
          </div>
        ) : (
          <div className="divide-y divide-sidebar-border/50">
            {overview.logs.map((log) => (
              <div key={log.id} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="font-semibold text-sidebar-foreground">
                    {formatInr(log.amount)}
                  </p>
                  <p className="mt-0.5 truncate text-xs text-sidebar-foreground/45">
                    {formatSwpDate(log.scheduled_for)}
                    {log.order_id ? ` · ${log.order_id.slice(0, 8).toUpperCase()}` : ""}
                    {log.failure_reason ? ` · ${log.failure_reason}` : ""}
                  </p>
                </div>
                <span
                  className={cn(
                    "shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-semibold",
                    statusClass(log.status),
                  )}
                >
                  {swpStatusLabel(log.status)}
                </span>
              </div>
            ))}
          </div>
        )}
      </motion.section>

      <AnimatePresence>
        {formOpen && (
          <PlanFormModal
            form={form}
            setForm={setForm}
            paymentMethods={paymentMethods}
            selectedMethod={selectedMethod}
            minAmount={minAmount}
            formValid={formValid}
            editing={Boolean(editingPlan)}
            onClose={() => {
              setFormOpen(false);
              setReviewOpen(false);
            }}
            onReview={() => setReviewOpen(true)}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {reviewOpen && (
          <ReviewModal
            form={form}
            selectedMethod={selectedMethod}
            saving={saving}
            editing={Boolean(editingPlan)}
            onClose={() => setReviewOpen(false)}
            onSubmit={submitPlan}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {successPlan && (
          <SuccessModal
            plan={successPlan}
            onClose={() => setSuccessPlan(null)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

function MetricCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 rounded-2xl border border-[var(--dashboard-panel-border)] bg-[var(--dashboard-chip-bg)] p-4">
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-sidebar-foreground/40">
        {label}
      </p>
      <p className="mt-2 truncate text-lg font-semibold tracking-[-0.025em] text-sidebar-foreground">
        {value}
      </p>
    </div>
  );
}

function TimelineRow({
  label,
  value,
  icon,
}: {
  label: string;
  value: string;
  icon: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--dashboard-panel-border)] bg-[var(--dashboard-chip-bg)] p-3">
      <div className="flex items-center gap-3">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sidebar-primary/10 text-sidebar-primary">
          {icon}
        </span>
        <span className="text-sm text-sidebar-foreground/55">{label}</span>
      </div>
      <span className="text-sm font-semibold text-sidebar-foreground">{value}</span>
    </div>
  );
}

function PlanFormModal({
  form,
  setForm,
  paymentMethods,
  selectedMethod,
  minAmount,
  formValid,
  editing,
  onClose,
  onReview,
}: {
  form: FormState;
  setForm: React.Dispatch<React.SetStateAction<FormState>>;
  paymentMethods: PaymentMethod[];
  selectedMethod?: PaymentMethod;
  minAmount: number;
  formValid: boolean;
  editing: boolean;
  onClose: () => void;
  onReview: () => void;
}) {
  return (
    <ModalShell onClose={onClose}>
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-sidebar-foreground/40">
            Smart Withdrawal Plan
          </p>
          <h2 className="mt-2 text-2xl font-semibold tracking-[-0.035em] text-sidebar-foreground">
            {editing ? "Edit plan" : "Create plan"}
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="premium-tap flex h-10 w-10 items-center justify-center rounded-2xl border border-[var(--dashboard-panel-border)] text-sidebar-foreground/55"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-6 space-y-4">
        <label className="block">
          <span className="text-sm font-semibold text-sidebar-foreground">Amount</span>
          <Input
            value={form.amount}
            onChange={(event) =>
              setForm((current) => ({ ...current, amount: event.target.value }))
            }
            inputMode="decimal"
            placeholder="50000"
            className="mt-2 h-14 rounded-2xl border-[var(--dashboard-panel-border)] bg-[var(--dashboard-chip-bg)] text-lg font-semibold"
          />
          {selectedMethod && (
            <span className="mt-2 block text-xs text-sidebar-foreground/45">
              Minimum {formatInr(minAmount)}
            </span>
          )}
        </label>

        <label className="block">
          <span className="text-sm font-semibold text-sidebar-foreground">Frequency</span>
          <div className="mt-2 flex h-14 items-center justify-between rounded-2xl border border-[var(--dashboard-panel-border)] bg-[var(--dashboard-chip-bg)] px-4">
            <span className="font-semibold text-sidebar-foreground">Monthly</span>
            <span className="rounded-full bg-sidebar-primary/10 px-3 py-1 text-xs font-semibold text-sidebar-primary">
              V1
            </span>
          </div>
        </label>

        <label className="block">
          <span className="text-sm font-semibold text-sidebar-foreground">Execution Day</span>
          <Input
            value={form.executionDay}
            onChange={(event) =>
              setForm((current) => ({ ...current, executionDay: event.target.value }))
            }
            inputMode="numeric"
            min={1}
            max={28}
            placeholder="5"
            className="mt-2 h-14 rounded-2xl border-[var(--dashboard-panel-border)] bg-[var(--dashboard-chip-bg)] text-lg font-semibold"
          />
          <span className="mt-2 block text-xs text-sidebar-foreground/45">
            Choose any day from 1 to 28.
          </span>
        </label>

        <div>
          <span className="text-sm font-semibold text-sidebar-foreground">Destination</span>
          {paymentMethods.length === 0 ? (
            <div className="mt-2 rounded-2xl border border-amber-500/20 bg-amber-500/10 p-4">
              <p className="text-sm text-amber-500">Add a payout method first.</p>
              <Button asChild className="mt-3 h-10 rounded-2xl bg-sidebar-primary text-white">
                <Link href="/payment-methods">Add payout method</Link>
              </Button>
            </div>
          ) : (
            <div className="mt-2 space-y-2">
              {paymentMethods.map((method) => (
                <button
                  key={method.id}
                  type="button"
                  onClick={() =>
                    setForm((current) => ({ ...current, paymentMethodId: method.id }))
                  }
                  className={cn(
                    "premium-tap flex w-full items-center justify-between gap-3 rounded-2xl border p-4 text-left transition-all active:scale-[0.99]",
                    form.paymentMethodId === method.id
                      ? "border-sidebar-primary/35 bg-sidebar-primary/10"
                      : "border-[var(--dashboard-panel-border)] bg-[var(--dashboard-chip-bg)]",
                  )}
                >
                  <span className="font-semibold text-sidebar-foreground">
                    {describeUiPaymentMethod(method)}
                  </span>
                  {form.paymentMethodId === method.id && (
                    <CheckCircle2 className="h-4 w-4 text-sidebar-primary" />
                  )}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <Button
        onClick={onReview}
        disabled={!formValid}
        className="mt-6 h-12 w-full rounded-2xl bg-sidebar-primary text-white disabled:opacity-45"
      >
        Review
        <ArrowRight className="ml-2 h-4 w-4" />
      </Button>
    </ModalShell>
  );
}

function ReviewModal({
  form,
  selectedMethod,
  saving,
  editing,
  onClose,
  onSubmit,
}: {
  form: FormState;
  selectedMethod?: PaymentMethod;
  saving: boolean;
  editing: boolean;
  onClose: () => void;
  onSubmit: () => void;
}) {
  return (
    <ModalShell onClose={onClose} compact>
      <div className="flex items-center gap-3">
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-sidebar-primary/10 text-sidebar-primary">
          <ShieldCheck className="h-5 w-5" />
        </span>
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-sidebar-foreground/40">
            Confirm
          </p>
          <h2 className="text-xl font-semibold tracking-[-0.03em] text-sidebar-foreground">
            {editing ? "Update SWP" : "Create SWP"}
          </h2>
        </div>
      </div>

      <div className="mt-6 space-y-2 rounded-2xl bg-[var(--dashboard-chip-bg)] p-4">
        <ReviewRow label="Amount" value={formatInr(Number(form.amount))} />
        <ReviewRow label="Frequency" value="Monthly" />
        <ReviewRow label="Execution Day" value={`Day ${form.executionDay}`} />
        <ReviewRow
          label="Destination"
          value={selectedMethod ? describeUiPaymentMethod(selectedMethod) : "—"}
        />
      </div>

      <div className="mt-6 grid grid-cols-2 gap-2">
        <Button
          variant="outline"
          onClick={onClose}
          className="h-12 rounded-2xl border-[var(--dashboard-panel-border)] bg-[var(--dashboard-card-surface)]"
        >
          Back
        </Button>
        <Button
          onClick={onSubmit}
          disabled={saving}
          className="h-12 rounded-2xl bg-sidebar-primary text-white"
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Confirm"}
        </Button>
      </div>
    </ModalShell>
  );
}

function SuccessModal({
  plan,
  onClose,
}: {
  plan: SwpPlan;
  onClose: () => void;
}) {
  return (
    <ModalShell onClose={onClose} compact>
      <div className="text-center">
        <motion.div
          initial={{ scale: 0.82, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: "spring", stiffness: 320, damping: 22 }}
          className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/12 text-emerald-500 ring-1 ring-emerald-500/20"
        >
          <CheckCircle2 className="h-8 w-8" />
        </motion.div>
        <h2 className="mt-5 text-2xl font-semibold tracking-[-0.035em] text-sidebar-foreground">
          SWP is active
        </h2>
        <p className="mt-2 text-sm text-sidebar-foreground/55">
          Your monthly payout is scheduled.
        </p>
      </div>

      <div className="mt-6 space-y-2 rounded-2xl bg-[var(--dashboard-chip-bg)] p-4">
        <ReviewRow label="Amount" value={formatInr(plan.amount)} />
        <ReviewRow label="Next date" value={formatSwpDate(plan.next_execution_date)} />
        <ReviewRow label="Destination" value={describePaymentMethod(plan.paymentMethod)} />
      </div>

      <Button onClick={onClose} className="mt-6 h-12 w-full rounded-2xl bg-sidebar-primary text-white">
        Done
      </Button>
    </ModalShell>
  );
}

function ReviewRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4 py-1.5">
      <span className="text-sm text-sidebar-foreground/50">{label}</span>
      <span className="max-w-[60%] truncate text-right text-sm font-semibold text-sidebar-foreground">
        {value}
      </span>
    </div>
  );
}

function ModalShell({
  children,
  onClose,
  compact,
}: {
  children: React.ReactNode;
  onClose: () => void;
  compact?: boolean;
}) {
  return (
    <motion.div
      className="fixed inset-0 z-[90] flex items-end justify-center bg-black/45 p-3 backdrop-blur-md sm:items-center"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onMouseDown={onClose}
    >
      <motion.div
        className={cn(
          "w-full max-w-xl rounded-[1.75rem] border border-[var(--dashboard-panel-border)] bg-[var(--dashboard-panel-bg)] p-4 shadow-[0_30px_90px_rgba(0,0,0,0.35)] sm:p-6",
          compact ? "max-w-md" : "max-h-[92vh] overflow-y-auto",
        )}
        initial={{ opacity: 0, y: 28, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 18, scale: 0.98 }}
        transition={{ type: "spring", stiffness: 360, damping: 30 }}
        onMouseDown={(event) => event.stopPropagation()}
      >
        {children}
      </motion.div>
    </motion.div>
  );
}
