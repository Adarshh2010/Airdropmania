"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, LazyMotion, domAnimation, m } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  BadgeIndianRupee,
  Check,
  CheckCircle2,
  Landmark,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { useDashboardUser } from "@/lib/hooks/use-dashboard-user";
import { describeOrderSubmitError } from "@/lib/db/orders";
import {
  clearWalletOverviewCache,
  createWalletOrder,
  fetchWalletOverview,
  formatWalletUsdt,
} from "@/lib/db/wallet";
import { upsertProfileFromAuth } from "@/lib/db/profiles";
import { formatDateTime, formatUsdt } from "@/lib/db/format";
import {
  fetchPaymentMethodsForCheckout,
  type BankPaymentMethod,
  type CdmPaymentMethod,
  type PaymentMethod,
  type UpiPaymentMethod,
} from "@/lib/db/payment-methods";
import { formatOrderId } from "@/lib/db/format";
import type { OrderRow, PaymentSnapshot } from "@/lib/db/types";
import { useRate } from "@/components/rate-provider";
import { LiquidityConfidence } from "@/components/liquidity-confidence";

const STEPS = ["Wallet", "Amount", "Review", "Success"] as const;
const RATE_LOCK_SEC = 50;
const UPI_MIN_INR = 3000;
const STANDARD_PAYOUT_MIN_INR = 10000;

const slideVariants = {
  enter: (dir: number) => ({ x: dir > 0 ? 48 : -48, opacity: 0 }),
  center: { x: 0, opacity: 1 },
  exit: (dir: number) => ({ x: dir > 0 ? -48 : 48, opacity: 0 }),
};

function formatAmount(value: number, decimals = 2) {
  if (!Number.isFinite(value)) return "";
  return String(Math.round(value * 10 ** decimals) / 10 ** decimals);
}

function formatInr(value: string) {
  const numeric = Number.parseFloat(value);
  if (!Number.isFinite(numeric)) return "₹0.00";
  return `₹${numeric.toLocaleString("en-IN", {
    maximumFractionDigits: 2,
    minimumFractionDigits: 2,
  })}`;
}

function PaymentIcon({ type }: { type: string }) {
  if (type === "cdm") return <BadgeIndianRupee className="h-5 w-5" />;
  if (type === "upi") return <Smartphone className="h-5 w-5" />;
  return <Landmark className="h-5 w-5" />;
}

function AnimatedInr({ value }: { value: string }) {
  const formatted = formatInr(value);
  return (
    <AnimatePresence mode="popLayout">
      <m.p
        key={formatted}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -8 }}
        transition={{ type: "spring", stiffness: 400, damping: 28 }}
        className="text-2xl font-semibold tracking-tight text-sidebar-primary sm:text-3xl"
      >
        {formatted}
      </m.p>
    </AnimatePresence>
  );
}

function bonusForThreshold(threshold: number) {
  if (threshold <= 500) return 5;
  if (threshold <= 1000) return 7;
  return 10 + Math.max(0, Math.floor((threshold - 1500) / 500) * 2);
}

function CheckoutIncentiveBar({ amount }: { amount: string }) {
  const usdt = Number.parseFloat(amount);
  const safeAmount = Number.isFinite(usdt) && usdt > 0 ? usdt : 0;
  const nextThreshold = Math.max(500, (Math.floor(safeAmount / 500) + 1) * 500);
  const previousThreshold = Math.max(0, nextThreshold - 500);
  const progress =
    ((safeAmount - previousThreshold) / (nextThreshold - previousThreshold)) * 100;
  const bonus = bonusForThreshold(nextThreshold);

  return (
    <div className="mt-3 overflow-hidden rounded-2xl border border-emerald-100 bg-gradient-to-br from-emerald-50/90 via-white to-amber-50/70 p-3 shadow-[0_10px_28px_rgba(16,24,40,0.05)] dark:border-emerald-400/20 dark:from-emerald-950/50 dark:via-[#101a15] dark:to-amber-950/20">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-semibold text-sidebar-foreground">
          Add ${nextThreshold.toLocaleString("en-IN")}+ and get {bonus}% extra points
        </p>
        <span className="shrink-0 rounded-full bg-white px-2 py-1 text-[10px] font-bold text-emerald-700 ring-1 ring-emerald-100 dark:bg-emerald-950/55 dark:text-emerald-200 dark:ring-emerald-400/25">
          {Math.max(0, Math.min(100, progress)).toFixed(0)}%
        </span>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-white ring-1 ring-emerald-100 dark:bg-black/35 dark:ring-emerald-400/20">
        <m.div
          className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-amber-400"
          initial={false}
          animate={{ width: `${Math.max(0, Math.min(100, progress))}%` }}
          transition={{ type: "spring", stiffness: 260, damping: 28 }}
        />
      </div>
    </div>
  );
}

function ProgressRail({ step }: { step: number }) {
  const progress = ((step - 1) / (STEPS.length - 1)) * 100;

  return (
    <m.div className="mb-6 rounded-[1.35rem] border border-emerald-950/10 bg-white/75 p-4 shadow-[0_12px_40px_rgba(16,24,40,0.06)] backdrop-blur-xl dark:border-emerald-400/20 dark:bg-emerald-950/20 sm:mb-8 sm:p-5">
      <m.div
        className="relative mb-4 h-1 overflow-hidden rounded-full bg-emerald-950/8"
      >
        <m.div
          className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-sidebar-primary/80 to-sidebar-primary"
          initial={false}
          animate={{ width: `${progress}%` }}
          transition={{ type: "spring", stiffness: 140, damping: 24 }}
        />
      </m.div>
      <m.div className="grid grid-cols-4 gap-1">
        {STEPS.map((label, index) => {
          const idx = index + 1;
          const active = step === idx;
          const done = step > idx;
          return (
            <m.div
              key={label}
              className="flex flex-col items-center gap-1.5 text-center"
              animate={{ opacity: active || done ? 1 : 0.45 }}
            >
              <m.div
                className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold transition-shadow ${
                  active
                    ? "bg-sidebar-primary text-white shadow-[0_0_0_6px_rgba(12,94,55,0.12)]"
                  : done
                      ? "bg-emerald-100 text-emerald-800 ring-1 ring-emerald-200 dark:bg-emerald-400/20 dark:text-emerald-100 dark:ring-emerald-400/25"
                      : "bg-white text-sidebar-foreground/40 ring-1 ring-slate-200 dark:bg-white/5 dark:text-sidebar-foreground/50 dark:ring-white/15"
                }`}
                animate={active ? { scale: [1, 1.06, 1] } : { scale: 1 }}
                transition={{ duration: 0.35 }}
              >
                {done ? <Check className="h-4 w-4" /> : idx}
              </m.div>
              <span
                className={`text-[10px] font-semibold uppercase tracking-[0.14em] sm:text-xs ${
                  active ? "text-sidebar-primary" : "text-sidebar-foreground/50"
                }`}
              >
                {label}
              </span>
            </m.div>
          );
        })}
      </m.div>
    </m.div>
  );
}

function StickyCta({
  label,
  disabled,
  loading,
  onClick,
  secondary,
}: {
  label: string;
  disabled?: boolean;
  loading?: boolean;
  onClick: () => void;
  secondary?: React.ReactNode;
}) {
  return (
    <m.div
      initial={{ y: 24, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      className="fixed inset-x-0 bottom-0 z-40 border-t border-emerald-950/10 bg-white/92 p-4 shadow-[0_-16px_48px_rgba(16,24,40,0.12)] backdrop-blur-xl dark:border-emerald-400/20 dark:bg-[#07100c]/92 lg:static lg:mt-6 lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none"
    >
      <div className="mx-auto flex max-w-lg flex-col gap-2 lg:max-w-none">
        {secondary}
        <Button
          onClick={onClick}
          disabled={disabled || loading}
          className="h-14 w-full rounded-2xl bg-sidebar-primary text-base font-semibold shadow-[0_14px_40px_rgba(12,94,55,0.22)] hover:bg-sidebar-primary/90"
        >
          {loading ? (
            <span className="inline-flex items-center gap-2">
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
              Processing...
            </span>
          ) : (
            label
          )}
        </Button>
      </div>
    </m.div>
  );
}

export function CheckoutFlow() {
  const router = useRouter();
  const user = useDashboardUser();
  const { rate: exchangeRate, loading: rateLoading } = useRate();
  const [step, setStep] = useState(1);
  const [direction, setDirection] = useState(1);
  const [savedPaymentMethods, setSavedPaymentMethods] = useState<PaymentMethod[]>([]);
  const [walletBalance, setWalletBalance] = useState(0);
  const [walletLoading, setWalletLoading] = useState(true);
  const selectedChain = "wallet";
  const [selectedPayout, setSelectedPayout] = useState("cdm");
  const [selectedCdmId, setSelectedCdmId] = useState("");
  const [selectedBankId, setSelectedBankId] = useState("");
  const [selectedUpiId, setSelectedUpiId] = useState("");
  const [usdtAmount, setUsdtAmount] = useState("500");
  const [inrAmount, setInrAmount] = useState("");
  const [lastEditedAmount, setLastEditedAmount] = useState<"usdt" | "inr">("usdt");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [createdOrder, setCreatedOrder] = useState<OrderRow | null>(null);
  const [lockedRate, setLockedRate] = useState<number | null>(null);
  const [rateLockRemaining, setRateLockRemaining] = useState(0);
  const [rateRefreshing, setRateRefreshing] = useState(false);
  const rateLockExpiresAtRef = useRef<number | null>(null);
  const latestRateRef = useRef(exchangeRate);
  const lockedChainRef = useRef<string | null>(null);
  const rateLockTimeoutRef = useRef<number | null>(null);

  const goTo = useCallback((next: number) => {
    setDirection(next > step ? 1 : -1);
    setStep(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [step]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      const [wallet, methods] = await Promise.all([
        fetchWalletOverview().catch(() => ({ balance: 0, transactions: [], deposits: [] })),
        user.id ? fetchPaymentMethodsForCheckout(user.id) : Promise.resolve([]),
      ]);
      if (cancelled) return;
      setWalletBalance(wallet.balance);
      setSavedPaymentMethods(methods);
      setWalletLoading(false);
    }
    load();
    return () => { cancelled = true; };
  }, [user.id]);

  useEffect(() => {
    latestRateRef.current = exchangeRate;
  }, [exchangeRate]);

  useEffect(() => {
    return () => {
      if (rateLockTimeoutRef.current) {
        window.clearTimeout(rateLockTimeoutRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (rateLoading) return;
    if (lockedRate) return;
    if (lastEditedAmount === "inr") {
      const inr = Number.parseFloat(inrAmount);
      setUsdtAmount(
        Number.isFinite(inr) ? formatAmount(inr / exchangeRate, 4) : "",
      );
      return;
    }

    const usdt = Number.parseFloat(usdtAmount);
    setInrAmount(
      Number.isFinite(usdt) ? formatAmount(usdt * exchangeRate) : "",
    );
  }, [exchangeRate, inrAmount, lastEditedAmount, lockedRate, rateLoading, rateLockRemaining, usdtAmount]);

  useEffect(() => {
    const id = window.setInterval(() => {
      const expiresAt = rateLockExpiresAtRef.current;
      if (!expiresAt) {
        setRateLockRemaining(0);
        return;
      }
      const remaining = Math.max(0, Math.ceil((expiresAt - Date.now()) / 1000));
      setRateLockRemaining(remaining);
      if (remaining === 0) {
        rateLockExpiresAtRef.current = null;
      }
    }, 250);
    return () => window.clearInterval(id);
  }, []);

  const effectiveRate = lockedRate && rateLockRemaining > 0 ? lockedRate : exchangeRate;

  const lockCurrentRate = useCallback((chainId = selectedChain) => {
    const rateToLock = latestRateRef.current;
    if (rateLoading || !Number.isFinite(rateToLock) || rateToLock <= 0) return;
    if (rateLockTimeoutRef.current) {
      window.clearTimeout(rateLockTimeoutRef.current);
    }
    setRateRefreshing(true);
    rateLockTimeoutRef.current = window.setTimeout(() => {
      setLockedRate(rateToLock);
      lockedChainRef.current = chainId;
      rateLockExpiresAtRef.current = Date.now() + RATE_LOCK_SEC * 1000;
      setRateLockRemaining(RATE_LOCK_SEC);
      setRateRefreshing(false);
      rateLockTimeoutRef.current = null;
    }, 120);
  }, [rateLoading, selectedChain]);

  useEffect(() => {
    if (!selectedChain || rateLoading) return;
    if (lockedChainRef.current === selectedChain) return;

    setLockedRate(null);
    rateLockExpiresAtRef.current = null;
    setRateLockRemaining(0);
    lockCurrentRate(selectedChain);
  }, [lockCurrentRate, rateLoading, selectedChain]);

  const bankMethods = useMemo(
    () =>
      savedPaymentMethods.filter(
        (method): method is BankPaymentMethod => method.type === "bank",
      ),
    [savedPaymentMethods],
  );
  const cdmMethods = useMemo(
    () =>
      savedPaymentMethods.filter(
        (method): method is CdmPaymentMethod => method.type === "cdm",
      ),
    [savedPaymentMethods],
  );
  const upiMethods = useMemo(
    () =>
      savedPaymentMethods.filter(
        (method): method is UpiPaymentMethod => method.type === "upi",
      ),
    [savedPaymentMethods],
  );

  useEffect(() => {
    if (!selectedCdmId && cdmMethods.length) {
      setSelectedCdmId(
        cdmMethods.find((method) => method.primary)?.id ?? cdmMethods[0].id,
      );
    }
    if (!selectedBankId && bankMethods.length) {
      setSelectedBankId(
        bankMethods.find((method) => method.primary)?.id ?? bankMethods[0].id,
      );
    }
    if (!selectedUpiId && upiMethods.length) {
      setSelectedUpiId(
        upiMethods.find((method) => method.primary)?.id ?? upiMethods[0].id,
      );
    }
  }, [bankMethods, cdmMethods, selectedBankId, selectedCdmId, selectedUpiId, upiMethods]);

  const selectedCdm =
    cdmMethods.find((method) => method.id === selectedCdmId) ?? cdmMethods[0];
  const selectedBank =
    bankMethods.find((method) => method.id === selectedBankId) ?? bankMethods[0];
  const selectedUpi =
    upiMethods.find((method) => method.id === selectedUpiId) ?? upiMethods[0];

  const amountInr = useMemo(() => {
    const directInr = Number.parseFloat(inrAmount);
    if (Number.isFinite(directInr)) return directInr;
    const usdt = Number.parseFloat(usdtAmount);
    return Number.isFinite(usdt) ? usdt * effectiveRate : 0;
  }, [effectiveRate, inrAmount, usdtAmount]);

  const payoutMethods = useMemo(() => {
    return [
      {
        id: "cdm",
        type: "cdm",
        name: "CDM Cash Deposit",
        details: selectedCdm
          ? `${selectedCdm.bankName} • ${selectedCdm.accountHolder || "Account holder"} • ${selectedCdm.accountNumber}`
          : "Add Payment Method",
        description: "Cash deposit to selected bank account",
        minInr: STANDARD_PAYOUT_MIN_INR,
        maxInr: null,
        disabledReason: !selectedCdm
          ? "Add Payment Method"
          : amountInr < STANDARD_PAYOUT_MIN_INR
            ? "Minimum ₹10,000 required"
              : null,
        snapshot: selectedCdm
          ? ({
              method: "cdm",
              bank_name: selectedCdm.bankName,
              account_holder: selectedCdm.accountHolder,
              account_number: selectedCdm.accountNumber,
              ifsc: null,
              upi: null,
            } satisfies PaymentSnapshot)
          : null,
      },
      {
        id: "upi",
        type: "upi",
        name: "UPI",
        details: selectedUpi ? selectedUpi.upiId : "Add Payment Method",
        description: selectedUpi?.accountHolder || "UPI payout for eligible orders",
        minInr: UPI_MIN_INR,
        maxInr: null,
        disabledReason: !selectedUpi
          ? "Add Payment Method"
          : amountInr < UPI_MIN_INR
            ? "Minimum ₹3,000 required"
            : null,
        snapshot: selectedUpi
          ? ({
              method: "upi",
              bank_name: null,
              account_holder: selectedUpi.accountHolder,
              account_number: null,
              ifsc: null,
              upi: selectedUpi.upiId,
            } satisfies PaymentSnapshot)
          : null,
      },
      {
        id: "bank",
        type: "bank",
        name: "Bank Transfer",
        details: selectedBank
          ? `${selectedBank.bankName} • ${selectedBank.accountHolder || "Account holder"} • ${selectedBank.accountNumber} • ${selectedBank.ifscCode}`
          : "Add Payment Method",
        description: "Direct account payout after verification",
        minInr: STANDARD_PAYOUT_MIN_INR,
        maxInr: null,
        disabledReason: !selectedBank
          ? "Add Payment Method"
          : amountInr < STANDARD_PAYOUT_MIN_INR
            ? "Minimum ₹10,000 required"
            : null,
        snapshot: selectedBank
          ? ({
              method: "bank",
              bank_name: selectedBank.bankName,
              account_holder: selectedBank.accountHolder,
              account_number: selectedBank.accountNumber,
              ifsc: selectedBank.ifscCode,
              upi: null,
            } satisfies PaymentSnapshot)
          : null,
      },
    ];
  }, [amountInr, selectedBank, selectedCdm, selectedUpi]);

  const chain = { id: "wallet", name: "AMOTCX Wallet", network: "Internal balance" };

  const payout = useMemo(
    () => payoutMethods.find((m) => m.id === selectedPayout) ?? payoutMethods[0],
    [payoutMethods, selectedPayout],
  );

  const selectedPayoutEligible = !payout.disabledReason && Boolean(payout.snapshot);
  const validAmount = amountInr >= UPI_MIN_INR;
  const usdtValue = Number.parseFloat(usdtAmount);
  const validUsdtAmount = Number.isFinite(usdtValue) && usdtValue > 0;
  const insufficientBalance = validUsdtAmount && usdtValue > walletBalance;
  const remainingBalance = validUsdtAmount
    ? Math.max(0, walletBalance - usdtValue)
    : walletBalance;
  const canContinueStep1 = !walletLoading;
  const rateLockExpired = Boolean(lockedRate) && rateLockRemaining <= 0;
  const canContinueStep2 =
    !walletLoading &&
    !rateLoading &&
    !rateRefreshing &&
    !rateLockExpired &&
    validUsdtAmount &&
    !insufficientBalance &&
    validAmount &&
    selectedPayoutEligible &&
    Boolean(selectedPayout);
  const canSubmit =
    !insufficientBalance &&
    validUsdtAmount &&
    selectedPayoutEligible &&
    Boolean(user.id) &&
    selectedChain === "wallet";

  useEffect(() => {
    const current = payoutMethods.find((method) => method.id === selectedPayout);
    if (current && !current.disabledReason) return;
    const nextEligible = payoutMethods.find((method) => !method.disabledReason);
    if (nextEligible && nextEligible.id !== selectedPayout) {
      setSelectedPayout(nextEligible.id);
    }
  }, [payoutMethods, selectedPayout]);

  const handleUsdtChange = (value: string) => {
    setLastEditedAmount("usdt");
    setUsdtAmount(value);
    const usdt = Number.parseFloat(value);
    if (!lockedRate || rateLockRemaining <= 0) lockCurrentRate();
    setInrAmount(Number.isFinite(usdt) ? formatAmount(usdt * effectiveRate) : "");
  };

  const handleInrChange = (value: string) => {
    setLastEditedAmount("inr");
    setInrAmount(value);
    const inr = Number.parseFloat(value);
    if (!lockedRate || rateLockRemaining <= 0) lockCurrentRate();
    setUsdtAmount(Number.isFinite(inr) ? formatAmount(inr / effectiveRate, 4) : "");
  };

  const refreshRateLock = () => {
    setLockedRate(null);
    rateLockExpiresAtRef.current = null;
    setRateLockRemaining(0);
    lockCurrentRate(selectedChain);
    const usdt = Number.parseFloat(usdtAmount);
    if (Number.isFinite(usdt)) setInrAmount(formatAmount(usdt * latestRateRef.current));
  };

  const handleSubmitPayment = async () => {
    if (user.loading) {
      setSubmitError("Loading your account. Please wait a moment and try again.");
      return;
    }
    if (insufficientBalance) {
      setSubmitError("Insufficient Balance");
      return;
    }
    if (!payout.snapshot) {
      setSubmitError("Select a valid payment method before submitting.");
      return;
    }
    if (!canSubmit || !user.id || !selectedChain || isSubmitting) return;
    setIsSubmitting(true);
    setSubmitError(null);

    const payoutMode = payout.id;

    try {
      await upsertProfileFromAuth(
        user.id,
        user.email,
        user.name,
        user.phone,
      );

      const { order, balance } = await createWalletOrder({
        usdtAmount: Number.parseFloat(usdtAmount),
        inrAmount: Number.parseFloat(inrAmount),
        rate: effectiveRate,
        paymentMode: payoutMode,
        paymentSnapshot: payout.snapshot,
      });
      clearWalletOverviewCache();
      setWalletBalance(Number(balance ?? 0));

      void fetch("/api/notifications/telegram", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "payment_submitted",
          orderId: formatOrderId(order.id, order.created_at),
          amount: `${usdtAmount} USDT`,
          inr: formatInr(inrAmount),
          network: "wallet",
          txHash: "Wallet balance order",
          status: "Wallet order created",
        }),
      });

      setCreatedOrder(order);
      setIsSubmitting(false);
      goTo(4);
    } catch (err) {
      setSubmitError(describeOrderSubmitError(err));
      setIsSubmitting(false);
    }
  };

  const orderDisplayId = createdOrder
    ? formatOrderId(createdOrder.id, createdOrder.created_at)
    : "";

  return (
    <LazyMotion features={domAnimation}>
      <div
        className={`min-h-screen bg-[var(--dashboard-bg)] px-4 pt-4 sm:px-6 lg:px-8 ${
          step === 4 ? "pb-10" : "pb-36"
        }`}
      >
        <div className="mx-auto max-w-lg lg:max-w-3xl">
        <m.header
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          className="dashboard-hero-panel mb-5 rounded-[1.75rem] p-4 sm:p-5"
        >
          <p className="mb-2 inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-100 dark:bg-emerald-400/10 dark:text-emerald-200 dark:ring-emerald-400/25">
            <Sparkles className="h-3.5 w-3.5" />
             OTC checkout
          </p>
          <h1 className="text-xl font-semibold tracking-tight text-sidebar-foreground sm:text-2xl">
            Sell USDT securely
          </h1>
          <p className="mt-1.5 text-sm leading-6 text-sidebar-foreground/60">
            Live rate{" "}
            {rateLoading ? (
              <span className="inline-block h-4 w-14 animate-pulse rounded bg-emerald-100 align-middle" />
            ) : (
              <>₹{effectiveRate.toFixed(2)}</>
            )}{" "}
            · Zero fee from us
          </p>
        </m.header>

        {step < 4 && <ProgressRail step={step} />}

        <AnimatePresence mode="wait" custom={direction}>
          {step === 1 && (
            <m.div
              key="step-1"
              custom={direction}
              variants={slideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ type: "spring", stiffness: 320, damping: 32 }}
              className="space-y-4"
            >
              <div className="dashboard-card rounded-[1.5rem] p-5 sm:p-6">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-sidebar-primary">
                  Step 1
                </p>
                <h2 className="mt-1 text-xl font-semibold text-sidebar-foreground">
                  Wallet balance
                </h2>
                <p className="mt-2 text-sm text-sidebar-foreground/55">
                  Sell directly from your AMOTCX wallet. Add funds once, then place orders without a new tx hash.
                </p>
                <div className="mt-5 rounded-2xl border border-emerald-950/10 bg-white/80 p-5 shadow-sm dark:border-emerald-400/20 dark:bg-black/20">
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-sidebar-foreground/45">
                    Available Balance
                  </p>
                  {walletLoading ? (
                    <Skeleton className="mt-2 h-10 w-44 rounded-xl" />
                  ) : (
                    <p className="mt-1 text-3xl font-bold tracking-tight text-sidebar-foreground">
                      {formatWalletUsdt(walletBalance)} USDT
                    </p>
                  )}
                  <div className="mt-4 flex flex-col gap-3 sm:flex-row">
                    <Link
                      href="/wallet"
                      className="inline-flex h-11 items-center justify-center rounded-xl border border-sidebar-border bg-white px-4 text-sm font-semibold text-sidebar-primary transition hover:bg-emerald-50 dark:bg-black/15"
                    >
                      Add Funds
                    </Link>
                    <span className="inline-flex items-center gap-2 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800 ring-1 ring-emerald-100 dark:bg-emerald-400/10 dark:text-emerald-100 dark:ring-emerald-400/20">
                      <ShieldCheck className="h-4 w-4" />
                      Balance is deducted only when you create an order.
                    </span>
                  </div>
                </div>
              </div>
              <StickyCta
                label="Continue"
                disabled={!canContinueStep1}
                onClick={() => goTo(2)}
              />
            </m.div>
          )}

          {step === 2 && (
            <m.div
              key="step-2"
              custom={direction}
              variants={slideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ type: "spring", stiffness: 320, damping: 32 }}
              className="space-y-4"
            >
              <button
                type="button"
                onClick={() => goTo(1)}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-sidebar-foreground/55 hover:text-sidebar-foreground"
              >
                <ArrowLeft className="h-4 w-4" />
                Back
              </button>

              <div className="dashboard-card rounded-[1.5rem] p-5 sm:p-6">
                <div className="mb-5 flex items-center justify-between">
                  <m.div>
                    <p className="text-xs font-semibold uppercase tracking-[0.16em] text-sidebar-primary">
                      Step 2
                    </p>
                    <h2 className="mt-1 text-xl font-semibold text-sidebar-foreground">
                      Enter amount
                    </h2>
                  </m.div>
                  <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800 ring-1 ring-emerald-100 dark:bg-emerald-400/10 dark:text-emerald-200 dark:ring-emerald-400/25">
                    {chain.name}
                  </span>
                </div>

                <div className="rounded-2xl bg-gradient-to-br from-emerald-50/90 to-white p-5 ring-1 ring-emerald-100 dark:from-emerald-950/45 dark:to-[#0f1a14] dark:ring-emerald-400/25">
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-emerald-800/70 dark:text-emerald-200/70">
                    You receive
                  </p>
                  {rateLoading ? (
                    <Skeleton className="mt-2 h-9 w-44 rounded-xl" />
                  ) : (
                    <AnimatedInr value={inrAmount} />
                  )}
                  <p className="mt-2 text-sm text-sidebar-foreground/55">
                    {rateLoading ? (
                      <span className="inline-block h-4 w-40 animate-pulse rounded bg-emerald-100 align-middle dark:bg-emerald-400/15" />
                    ) : (
                      <>1 USDT = ₹{effectiveRate.toFixed(2)} · Fee from us: 0 USDT</>
                    )}
                  </p>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    {rateRefreshing ? (
                      <Skeleton className="h-7 w-36 rounded-full" />
                    ) : rateLockRemaining > 0 ? (
                      <span className="inline-flex rounded-full bg-white px-3 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-100 dark:bg-emerald-950/55 dark:text-emerald-200 dark:ring-emerald-400/25">
                        Rate locked for {rateLockRemaining}s
                      </span>
                    ) : lockedRate ? (
                      <button
                        type="button"
                        onClick={refreshRateLock}
                        className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-sidebar-primary ring-1 ring-emerald-100 transition active:scale-[0.985] dark:bg-emerald-950/55 dark:text-emerald-200 dark:ring-emerald-400/25"
                      >
                        Refresh Rate
                      </button>
                    ) : null}
                  </div>
                </div>

                <div className="mt-5 grid gap-4">
                  <div>
                    <Label className="text-sm text-sidebar-foreground/70">You sell</Label>
                    <div className="relative mt-2">
                      <Input
                        type="number"
                        inputMode="decimal"
                        value={usdtAmount}
                        onChange={(e) => handleUsdtChange(e.target.value)}
                        disabled={rateLoading}
                        className="h-14 rounded-2xl border-sidebar-border bg-white pr-20 text-lg font-semibold dark:border-emerald-400/20 dark:bg-black/25 dark:text-emerald-50"
                      />
                      <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm font-semibold text-sidebar-foreground/50">
                        USDT
                      </span>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-sidebar-foreground/55">
                        Available: {formatWalletUsdt(walletBalance)} USDT
                      </span>
                      <span
                        className={`font-semibold ${
                          insufficientBalance ? "text-rose-600" : "text-sidebar-primary"
                        }`}
                      >
                        {insufficientBalance
                          ? "Insufficient Balance"
                          : `Remaining: ${formatWalletUsdt(remainingBalance)} USDT`}
                      </span>
                    </div>
                    {insufficientBalance && (
                      <Link
                        href="/wallet"
                        className="mt-3 inline-flex rounded-xl border border-rose-100 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 dark:border-rose-400/20 dark:bg-rose-400/10 dark:text-rose-100"
                      >
                        Add Funds
                      </Link>
                    )}
                    <CheckoutIncentiveBar amount={usdtAmount} />
                  </div>
                  <div>
                    <Label className="text-sm text-sidebar-foreground/70">Or enter INR</Label>
                    <div className="relative mt-2">
                      <span className="absolute left-4 top-1/2 -translate-y-1/2 text-lg font-semibold text-sidebar-primary">
                        ₹
                      </span>
                      <Input
                        type="number"
                        inputMode="decimal"
                        value={rateLoading ? "" : inrAmount}
                        onChange={(e) => handleInrChange(e.target.value)}
                        disabled={rateLoading}
                        className="h-14 rounded-2xl border-emerald-200 bg-emerald-50/60 pl-9 pr-16 text-lg font-semibold dark:border-emerald-400/25 dark:bg-emerald-950/25 dark:text-emerald-50"
                      />
                      <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm font-semibold text-sidebar-foreground/50">
                        INR
                      </span>
                    </div>
                  </div>
                </div>
                {!validAmount && (
                  <p className="mt-3 text-sm text-amber-700">
                    Minimum UPI order is ₹3,000. CDM and bank transfer require ₹10,000.
                  </p>
                )}
              </div>

              <div className="dashboard-card rounded-[1.5rem] p-5 sm:p-6">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-sidebar-primary">
                  Payout method
                </p>
                <div className="mt-4 space-y-3">
                  {payoutMethods.map((method) => {
                    const selected = selectedPayout === method.id;
                    const disabled = Boolean(method.disabledReason);
                    return (
                      <m.div
                        key={method.id}
                        whileTap={disabled ? undefined : { scale: 0.99 }}
                        className={`flex w-full flex-wrap items-center gap-4 rounded-2xl border p-4 text-left transition-all ${
                          disabled
                            ? "cursor-not-allowed border-red-100 bg-white/70 opacity-55 dark:border-red-400/25 dark:bg-red-950/15"
                            : selected
                              ? "border-sidebar-primary bg-sidebar-primary/10 shadow-[0_12px_32px_rgba(12,94,55,0.1)] dark:border-emerald-400/45 dark:bg-emerald-400/10"
                              : "border-sidebar-border bg-white dark:border-emerald-400/18 dark:bg-black/20"
                        }`}
                      >
                        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-sidebar-primary ring-1 ring-emerald-100 dark:bg-emerald-400/10 dark:text-emerald-200 dark:ring-emerald-400/20">
                          <PaymentIcon type={method.type} />
                        </div>
                        <button
                          type="button"
                          disabled={disabled}
                          onClick={() => setSelectedPayout(method.id)}
                          className="min-w-0 flex-1 text-left disabled:cursor-not-allowed"
                        >
                          <p className="font-semibold text-sidebar-foreground">
                            {method.name}
                          </p>
                          <p className="text-sm text-sidebar-foreground/55">{method.details}</p>
                          {disabled && (
                            <p className="mt-1.5 text-xs font-semibold text-red-600">
                              {method.disabledReason}
                            </p>
                          )}
                        </button>
                        {method.type === "cdm" && cdmMethods.length > 1 && (
                          <select
                            value={selectedCdm?.id ?? ""}
                            onChange={(event) => {
                              setSelectedCdmId(event.target.value);
                              setSelectedPayout(method.id);
                            }}
                            className="h-10 max-w-[150px] rounded-xl border border-sidebar-border bg-white px-3 text-xs font-semibold text-sidebar-foreground outline-none transition focus:border-sidebar-primary dark:border-emerald-400/20 dark:bg-[#0b1511] dark:text-emerald-50"
                          >
                            {cdmMethods.map((cdm) => (
                              <option key={cdm.id} value={cdm.id}>
                                {cdm.bankName || "CDM"} · {cdm.accountNumber.slice(-4)}
                              </option>
                            ))}
                          </select>
                        )}
                        {method.type === "bank" && bankMethods.length > 1 && (
                          <select
                            value={selectedBank?.id ?? ""}
                            onChange={(event) => {
                              setSelectedBankId(event.target.value);
                              setSelectedPayout(method.id);
                            }}
                            className="h-10 max-w-[150px] rounded-xl border border-sidebar-border bg-white px-3 text-xs font-semibold text-sidebar-foreground outline-none transition focus:border-sidebar-primary dark:border-emerald-400/20 dark:bg-[#0b1511] dark:text-emerald-50"
                          >
                            {bankMethods.map((bank) => (
                              <option key={bank.id} value={bank.id}>
                                {bank.bankName || "Bank"} · {bank.accountNumber.slice(-4)}
                              </option>
                            ))}
                          </select>
                        )}
                        {method.type === "upi" && upiMethods.length > 1 && (
                          <select
                            value={selectedUpi?.id ?? ""}
                            onChange={(event) => {
                              setSelectedUpiId(event.target.value);
                              setSelectedPayout(method.id);
                            }}
                            className="h-10 max-w-[150px] rounded-xl border border-sidebar-border bg-white px-3 text-xs font-semibold text-sidebar-foreground outline-none transition focus:border-sidebar-primary dark:border-emerald-400/20 dark:bg-[#0b1511] dark:text-emerald-50"
                          >
                            {upiMethods.map((upi) => (
                              <option key={upi.id} value={upi.id}>
                                {upi.upiId}
                              </option>
                            ))}
                          </select>
                        )}
                        {method.disabledReason === "Add Payment Method" && (
                          <button
                            type="button"
                            onClick={() => router.push("/payment-methods")}
                            className="shrink-0 rounded-xl border border-sidebar-border bg-white px-3 py-2 text-xs font-semibold text-sidebar-primary transition hover:bg-emerald-50"
                          >
                            Add
                          </button>
                        )}
                        {selected && !disabled && <Check className="h-5 w-5 text-sidebar-primary" />}
                      </m.div>
                    );
                  })}
                </div>
              </div>

              <StickyCta
                label="Review order"
                disabled={!canContinueStep2}
                onClick={() => goTo(3)}
              />
            </m.div>
          )}

          {step === 3 && (
            <m.div
              key="step-3"
              custom={direction}
              variants={slideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ type: "spring", stiffness: 320, damping: 32 }}
              className="space-y-4"
            >
              <button
                type="button"
                onClick={() => goTo(2)}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-sidebar-foreground/55 hover:text-sidebar-foreground"
              >
                <ArrowLeft className="h-4 w-4" />
                Back
              </button>

              <div className="dashboard-card overflow-hidden rounded-[1.5rem]">
                <div className="border-b border-sidebar-border/60 bg-white/80 px-5 py-4 dark:bg-white/5">
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-sidebar-primary">
                    Step 3 · Review
                  </p>
                  <h2 className="mt-1 text-lg font-semibold text-sidebar-foreground">
                    Create wallet-funded order
                  </h2>
                  <p className="mt-1 text-sm text-sidebar-foreground/55">
                    No blockchain transfer is required. AMOTCX will debit your wallet balance and process INR payout.
                  </p>
                </div>

                <div className="space-y-4 p-5 sm:p-6">
                  <div className="rounded-2xl bg-emerald-50/80 p-4 ring-1 ring-emerald-100 dark:bg-emerald-400/10 dark:ring-emerald-400/20">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-sidebar-foreground/45">
                          Wallet debit
                        </p>
                        <p className="mt-1 text-2xl font-bold text-sidebar-foreground">
                          {formatWalletUsdt(Number.parseFloat(usdtAmount) || 0)} USDT
                        </p>
                      </div>
                      <div className="text-left sm:text-right">
                        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-sidebar-foreground/45">
                          Remaining Balance
                        </p>
                        <p className="mt-1 text-lg font-semibold text-sidebar-primary">
                          {formatWalletUsdt(remainingBalance)} USDT
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <ReceiptTile label="You sell" value={`${formatWalletUsdt(Number.parseFloat(usdtAmount) || 0)} USDT`} highlight />
                    <ReceiptTile label="You receive" value={formatInr(inrAmount)} highlight />
                  </div>

                  <div className="space-y-2 rounded-2xl bg-[var(--dashboard-bg)] p-4 ring-1 ring-emerald-950/8">
                    <SummaryRow label="Source" value="AMOTCX Wallet" />
                    <SummaryRow label="Payout" value={payout.name} />
                    <SummaryRow label="Rate" value={`₹${effectiveRate.toFixed(2)}`} />
                    <SummaryRow label="Payment details" value={payout.details} />
                  </div>
                </div>
              </div>


              {submitError && (
                <p className="rounded-2xl bg-rose-50 px-4 py-3 text-sm text-rose-800 ring-1 ring-rose-100">
                  {submitError}
                </p>
              )}
              <StickyCta
                label="Create Order"
                disabled={!canSubmit}
                loading={isSubmitting}
                onClick={handleSubmitPayment}
              />
            </m.div>
          )}

          {step === 4 && createdOrder && (
            <SuccessReceipt
              order={createdOrder}
              orderDisplayId={orderDisplayId}
              onDone={() => router.push("/transactions")}
            />
          )}
        </AnimatePresence>

        {step < 4 && (
          <m.aside
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="mt-6 hidden rounded-[1.35rem] border border-emerald-950/10 bg-white/85 p-5 shadow-[0_16px_50px_rgba(16,24,40,0.08)] backdrop-blur-xl dark:border-emerald-400/20 dark:bg-[#07120d]/88 dark:shadow-[0_22px_70px_rgba(0,0,0,0.5)] lg:block"
          >
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-sidebar-primary">
              Live summary
            </p>
            <div className="mt-4 space-y-2 text-sm">
              <SummaryRow label="Network" value={selectedChain ? chain.name : "—"} />
              <SummaryRow label="You sell" value={`${usdtAmount || "0"} USDT`} />
              <SummaryRow label="You receive" value={formatInr(inrAmount)} highlight />
              <SummaryRow
                label="Payout"
                value={step >= 2 ? `${payout.name}` : "—"}
              />
            </div>
            <m.div className="mt-4 flex items-start gap-2 rounded-xl bg-emerald-50/80 p-3 text-xs text-emerald-800 ring-1 ring-emerald-100 dark:bg-[linear-gradient(135deg,rgba(14,38,28,0.94),rgba(6,16,11,0.98))] dark:text-emerald-200 dark:ring-emerald-400/20">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
              Manual verification · Zero fee · Full refund support if needed
            </m.div>
          </m.aside>
        )}
        {step < 4 && (
          <div className="mt-4 lg:hidden">
            <LiquidityConfidence compact />
          </div>
        )}
        </div>
      </div>
    </LazyMotion>
  );
}

function SuccessReceipt({
  order,
  orderDisplayId,
  onDone,
}: {
  order: OrderRow;
  orderDisplayId: string;
  onDone: () => void;
}) {
  const usdt = formatUsdt(Number(order.usdt_amount));
  const inr = `₹${Number(order.inr_amount).toLocaleString("en-IN", {
    maximumFractionDigits: 2,
    minimumFractionDigits: 2,
  })}`;
  const submittedAt = formatDateTime(order.created_at);

  return (
    <m.div
      key="step-4"
      initial={{ opacity: 0, y: 24, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: "spring", stiffness: 280, damping: 26 }}
      className="mx-auto max-w-md pb-6"
    >
      <div className="overflow-hidden rounded-[1.75rem] border border-emerald-950/10 bg-white/90 shadow-[0_24px_80px_rgba(16,24,40,0.12)] backdrop-blur-xl dark:border-emerald-400/20 dark:bg-[#07120d]/94 dark:shadow-[0_24px_80px_rgba(0,0,0,0.62)]">
        <div className="bg-gradient-to-br from-sidebar-primary/12 via-emerald-50/80 to-white px-6 pb-8 pt-10 text-center">
          <m.div
            initial={{ scale: 0.5, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: "spring", stiffness: 320, damping: 20, delay: 0.1 }}
            className="mx-auto mb-5 flex h-[4.5rem] w-[4.5rem] items-center justify-center rounded-full bg-white shadow-[0_12px_40px_rgba(12,94,55,0.2)] ring-4 ring-emerald-100/80"
          >
            <CheckCircle2 className="h-10 w-10 text-emerald-700" />
          </m.div>
          <m.h2
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="text-2xl font-semibold tracking-tight text-sidebar-foreground"
          >
            Order created
          </m.h2>
          <m.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.3 }}
            className="mx-auto mt-2 max-w-xs text-sm leading-6 text-sidebar-foreground/60"
          >
            Your wallet balance was debited. INR settlement is now queued for admin review.
          </m.p>
        </div>

        <m.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.35 }}
          className="space-y-4 px-5 pb-6 pt-2 sm:px-6"
        >
          <m.div className="flex items-center justify-between rounded-2xl bg-emerald-50 px-4 py-3 ring-1 ring-emerald-100 dark:bg-emerald-400/10 dark:ring-emerald-400/20">
            <span className="text-sm font-medium text-emerald-900/80 dark:text-emerald-100/80">Status</span>
            <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-emerald-800 shadow-sm ring-1 ring-emerald-100 dark:bg-black/25 dark:text-emerald-100 dark:ring-emerald-400/20">
              USDT Received
            </span>
          </m.div>

          <div className="grid grid-cols-2 gap-3">
            <ReceiptTile label="You sold" value={usdt} highlight />
            <ReceiptTile label="You receive" value={inr} highlight />
          </div>

          <div className="space-y-2 rounded-2xl bg-[var(--dashboard-bg)] p-4 ring-1 ring-emerald-950/8">
            <ReceiptRow label="Order ID" value={orderDisplayId} />
            <ReceiptRow label="Date & time" value={submittedAt} />
            <ReceiptRow label="Source" value="AMOTCX Wallet" />
            <ReceiptRow label="Settlement" value="INR payout pending" />
          </div>
        </m.div>

        <m.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.45 }}
          className="border-t border-emerald-950/8 px-5 pb-6 pt-2 sm:px-6"
        >
          <Button
            onClick={onDone}
            className="h-14 w-full rounded-2xl bg-sidebar-primary text-base font-semibold shadow-[0_14px_40px_rgba(12,94,55,0.22)] hover:bg-sidebar-primary/90"
          >
            Done
            <ArrowRight className="ml-2 h-5 w-5" />
          </Button>
        </m.div>
      </div>
    </m.div>
  );
}

function ReceiptTile({
  label,
  value,
  highlight,
}: {
  label: string;
  value: string;
  highlight?: boolean;
}) {
  return (
    <div className="rounded-2xl bg-white p-4 ring-1 ring-slate-200/80">
      <p className="text-xs font-medium uppercase tracking-[0.12em] text-sidebar-foreground/45">
        {label}
      </p>
      <p
        className={`mt-1.5 text-lg font-semibold leading-tight ${
          highlight ? "text-sidebar-primary" : "text-sidebar-foreground"
        }`}
      >
        {value}
      </p>
    </div>
  );
}

function ReceiptRow({
  label,
  value,
  mono,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div className="flex items-start justify-between gap-3 text-sm">
      <span className="shrink-0 text-sidebar-foreground/50">{label}</span>
      <span
        className={`text-right font-medium text-sidebar-foreground ${
          mono ? "max-w-[58%] truncate font-mono text-xs" : ""
        }`}
      >
        {value}
      </span>
    </div>
  );
}

function SummaryRow({
  label,
  value,
  highlight,
}: {
  label: string;
  value: string;
  highlight?: boolean;
}) {
  return (
    <div className="flex justify-between gap-4">
      <span className="text-sidebar-foreground/55">{label}</span>
      <span
        className={`font-semibold ${highlight ? "text-sidebar-primary" : "text-sidebar-foreground"}`}
      >
        {value}
      </span>
    </div>
  );
}
