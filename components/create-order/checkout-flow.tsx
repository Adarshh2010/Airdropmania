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
import { createPortal } from "react-dom";
import { AnimatePresence, LazyMotion, domAnimation, m } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  BadgeIndianRupee,
  Landmark,
  Lock,
  Smartphone,
  Wallet,
  Zap,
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
  formatWalletDollarBalance,
  formatWalletUsdt,
} from "@/lib/db/wallet";
import { upsertProfileFromAuth } from "@/lib/db/profiles";
import { formatDateTime, formatUsdt } from "@/lib/db/format";
import {
  fetchPaymentMethodsForCheckout,
  insertPaymentMethod,
  type BankPaymentMethod,
  type CdmPaymentMethod,
  type PaymentMethod,
  type UpiPaymentMethod,
} from "@/lib/db/payment-methods";
import { formatOrderId } from "@/lib/db/format";
import type { OrderRow, PaymentSnapshot } from "@/lib/db/types";
import { useRate } from "@/components/rate-provider";
import { DashboardAlert } from "@/components/dashboard/premium-states";

const STEPS = ["Amount", "Payout", "Review", "Success"] as const;
const RATE_LOCK_SEC = 50;
const UPI_MIN_INR = 3000;
const STANDARD_PAYOUT_MIN_INR = 10000;
const premiumEase = [0.22, 1, 0.36, 1] as [number, number, number, number];
type PayoutMethodType = "cdm" | "upi" | "bank";

const slideVariants = {
  enter: (dir: number) => ({ x: dir > 0 ? 22 : -22, opacity: 0 }),
  center: { x: 0, opacity: 1 },
  exit: (dir: number) => ({ x: dir > 0 ? -22 : 22, opacity: 0 }),
};

function hasText(value: string | null | undefined) {
  return Boolean(value?.trim());
}

function incompletePayoutReason(type: PayoutMethodType) {
  if (type === "upi") return "UPI details incomplete";
  if (type === "cdm") return "CDM details incomplete";
  return "Bank details incomplete";
}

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
        transition={{ duration: 0.2, ease: premiumEase }}
        className="financial-nums text-2xl font-semibold tracking-tight text-sidebar-primary sm:text-3xl"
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
    <div className="mt-3 overflow-hidden rounded-2xl border border-sidebar-border/70 bg-[var(--dashboard-panel-bg)] p-3 shadow-[0_10px_28px_rgba(16,24,40,0.05)] dark:border-white/10">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-semibold text-sidebar-foreground">
          Add ${nextThreshold.toLocaleString("en-IN")}+ and get {bonus}% extra points
        </p>
        <span className="shrink-0 rounded-full bg-white px-2 py-1 text-[10px] font-bold text-sidebar-primary ring-1 ring-sidebar-border dark:bg-white/[0.06] dark:text-emerald-200 dark:ring-white/10">
          {Math.max(0, Math.min(100, progress)).toFixed(0)}%
        </span>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-white ring-1 ring-sidebar-border dark:bg-black/25 dark:ring-white/10">
        <m.div
          className="h-full rounded-full bg-sidebar-primary"
          initial={false}
          animate={{ width: `${Math.max(0, Math.min(100, progress))}%` }}
          transition={{ duration: 0.2, ease: premiumEase }}
        />
      </div>
    </div>
  );
}

function ProgressRail({ step }: { step: number }) {
  const progress = ((step - 1) / (STEPS.length - 1)) * 100;

  return (
    <m.div className="mb-6 rounded-2xl border border-sidebar-border/70 bg-white/75 p-4 shadow-[0_12px_40px_rgba(16,24,40,0.06)] backdrop-blur-xl dark:border-white/10 dark:bg-white/[0.04] sm:mb-8 sm:p-5">
      <m.div
        className="relative mb-4 h-1 overflow-hidden rounded-full bg-sidebar-accent"
      >
        <m.div
          className="absolute inset-y-0 left-0 rounded-full bg-sidebar-primary"
          initial={false}
          animate={{ width: `${progress}%` }}
          transition={{ duration: 0.2, ease: premiumEase }}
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
                    ? "bg-sidebar-primary text-white shadow-[0_0_0_5px_rgba(114,190,154,0.12)]"
                  : done
                      ? "bg-emerald-100 text-emerald-800 ring-1 ring-emerald-200 dark:bg-emerald-400/20 dark:text-emerald-100 dark:ring-emerald-400/25"
                      : "bg-white text-sidebar-foreground/40 ring-1 ring-slate-200 dark:bg-white/5 dark:text-sidebar-foreground/50 dark:ring-white/15"
                }`}
                animate={{ scale: active ? 1.08 : 1 }}
                transition={{ type: "spring", stiffness: 450, damping: 22 }}
              >
                {idx}
              </m.div>
              <span
                className={`text-[12px] font-semibold sm:text-[12.5px] ${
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
      className="checkout-sticky-cta w-full mt-6 pb-6 relative z-50 lg:static lg:mt-6 lg:z-10"
    >
      <div className="mx-auto flex max-w-lg flex-col gap-2 lg:max-w-none">
        {secondary}
        <Button
          onClick={onClick}
          disabled={disabled || loading}
          className="checkout-sticky-button h-[3.25rem] min-h-12 w-full rounded-2xl bg-sidebar-primary text-base font-semibold shadow-[0_14px_30px_-24px_rgba(12,94,55,0.7)] hover:bg-sidebar-primary/90 transition-all duration-200"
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

  // Live balance: deposits or other changes elsewhere update the amount the
  // user can sell right away.
  useEffect(() => {
    const onBalance = (event: Event) => {
      const balance = Number((event as CustomEvent<{ balance?: number }>).detail?.balance);
      if (Number.isFinite(balance)) setWalletBalance(balance);
    };
    window.addEventListener("amotcx:wallet-balance", onBalance);
    window.addEventListener("amotcx:wallet-scan", onBalance);
    return () => {
      window.removeEventListener("amotcx:wallet-balance", onBalance);
      window.removeEventListener("amotcx:wallet-scan", onBalance);
    };
  }, []);
  const [walletLoading, setWalletLoading] = useState(true);
  const selectedChain = "wallet";
  const [selectedPayout, setSelectedPayout] = useState<PayoutMethodType>("cdm");
  const [selectedCdmId, setSelectedCdmId] = useState("");
  const [selectedBankId, setSelectedBankId] = useState("");
  const [selectedUpiId, setSelectedUpiId] = useState("");
  const [usdtAmount, setUsdtAmount] = useState("500");
  const [inrAmount, setInrAmount] = useState("");
  const [lastEditedAmount, setLastEditedAmount] = useState<"usdt" | "inr">("usdt");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [createdOrder, setCreatedOrder] = useState<OrderRow | null>(null);

  // Add payment method inline states
  const [addingPaymentType, setAddingPaymentType] = useState<PayoutMethodType | null>(null);
  const [newBankName, setNewBankName] = useState("");
  const [newAccountNumber, setNewAccountNumber] = useState("");
  const [newAccountHolder, setNewAccountHolder] = useState("");
  const [newIfscCode, setNewIfscCode] = useState("");
  const [newUpiId, setNewUpiId] = useState("");
  const [isAddingPayment, setIsAddingPayment] = useState(false);
  const [addPaymentError, setAddPaymentError] = useState<string | null>(null);

  const handleAddPaymentMethod = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user.id || !addingPaymentType) return;
    setIsAddingPayment(true);
    setAddPaymentError(null);

    try {
      let payload: any;
      if (addingPaymentType === "cdm") {
        if (!newBankName.trim() || !newAccountNumber.trim() || !newAccountHolder.trim()) {
          throw new Error("Please fill in all fields.");
        }
        payload = {
          type: "cdm",
          bankName: newBankName.trim(),
          accountNumber: newAccountNumber.trim(),
          accountHolder: newAccountHolder.trim(),
        };
      } else if (addingPaymentType === "upi") {
        if (!newUpiId.trim() || !newAccountHolder.trim()) {
          throw new Error("Please fill in all fields.");
        }
        payload = {
          type: "upi",
          upiId: newUpiId.trim(),
          upiQrUrl: null,
          accountHolder: newAccountHolder.trim(),
        };
      } else {
        if (!newBankName.trim() || !newAccountNumber.trim() || !newIfscCode.trim() || !newAccountHolder.trim()) {
          throw new Error("Please fill in all fields.");
        }
        payload = {
          type: "bank",
          bankName: newBankName.trim(),
          accountNumber: newAccountNumber.trim(),
          ifscCode: newIfscCode.trim(),
          accountHolder: newAccountHolder.trim(),
        };
      }

      const created = await insertPaymentMethod(user.id, payload);
      setSavedPaymentMethods((prev) => [...prev, created]);

      // Set as selected payout method
      if (addingPaymentType === "cdm") {
        setSelectedCdmId(created.id);
        setSelectedPayout("cdm");
      } else if (addingPaymentType === "upi") {
        setSelectedUpiId(created.id);
        setSelectedPayout("upi");
      } else {
        setSelectedBankId(created.id);
        setSelectedPayout("bank");
      }

      // Reset form states
      setNewBankName("");
      setNewAccountNumber("");
      setNewAccountHolder("");
      setNewIfscCode("");
      setNewUpiId("");
      setAddingPaymentType(null);
    } catch (err: any) {
      setAddPaymentError(err.message || "Failed to add payment method. Please try again.");
    } finally {
      setIsAddingPayment(false);
    }
  };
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
  const selectedCdmValid = Boolean(
    selectedCdm &&
      hasText(selectedCdm.bankName) &&
      hasText(selectedCdm.accountHolder) &&
      hasText(selectedCdm.accountNumber),
  );
  const selectedUpiValid = Boolean(
    selectedUpi && hasText(selectedUpi.upiId) && hasText(selectedUpi.accountHolder),
  );
  const selectedBankValid = Boolean(
    selectedBank &&
      hasText(selectedBank.bankName) &&
      hasText(selectedBank.accountHolder) &&
      hasText(selectedBank.accountNumber) &&
      hasText(selectedBank.ifscCode),
  );

  const amountInr = useMemo(() => {
    const directInr = Number.parseFloat(inrAmount);
    if (Number.isFinite(directInr)) return directInr;
    const usdt = Number.parseFloat(usdtAmount);
    return Number.isFinite(usdt) ? usdt * effectiveRate : 0;
  }, [effectiveRate, inrAmount, usdtAmount]);

  const payoutMethods = useMemo(() => {
    return [
      {
        id: "cdm" as const,
        type: "cdm" as const,
        name: "Cash Deposit (CDM)",
        details: selectedCdm
          ? selectedCdmValid
            ? `${selectedCdm.bankName} • ${selectedCdm.accountHolder} • ${selectedCdm.accountNumber}`
            : "Add CDM details again"
          : "Add Payment Method",
    description: "Cash deposit to your selected bank account",
        minInr: STANDARD_PAYOUT_MIN_INR,
        maxInr: null,
        disabledReason: !selectedCdm
          ? "Add Payment Method"
          : !selectedCdmValid
            ? incompletePayoutReason("cdm")
          : amountInr < STANDARD_PAYOUT_MIN_INR
            ? "Minimum ₹10,000 required"
              : null,
        snapshot: selectedCdm && selectedCdmValid
          ? ({
              method: "cdm",
              bank_name: selectedCdm.bankName,
              account_holder: selectedCdm.accountHolder,
              account_number: selectedCdm.accountNumber,
              ifsc: null,
              upi: null,
              upi_qr_url: null,
            } satisfies PaymentSnapshot)
          : null,
      },
      {
        id: "upi" as const,
        type: "upi" as const,
        name: "UPI",
        details: selectedUpi
          ? selectedUpiValid
            ? selectedUpi.upiId
            : "Add UPI details again"
          : "Add Payment Method",
    description: selectedUpiValid ? selectedUpi.accountHolder : "Fast payout for eligible INR amounts",
        minInr: UPI_MIN_INR,
        maxInr: null,
        disabledReason: !selectedUpi
          ? "Add Payment Method"
          : !selectedUpiValid
            ? incompletePayoutReason("upi")
          : amountInr < UPI_MIN_INR
            ? "Minimum ₹3,000 required"
            : null,
        snapshot: selectedUpi && selectedUpiValid
          ? ({
              method: "upi",
              bank_name: null,
              account_holder: selectedUpi.accountHolder,
              account_number: null,
              ifsc: null,
              upi: selectedUpi.upiId,
              upi_qr_url: selectedUpi.upiQrUrl || null,
            } satisfies PaymentSnapshot)
          : null,
      },
      {
        id: "bank" as const,
        type: "bank" as const,
        name: "Bank Transfer",
        details: selectedBank
          ? selectedBankValid
            ? `${selectedBank.bankName} • ${selectedBank.accountHolder} • ${selectedBank.accountNumber} • ${selectedBank.ifscCode}`
            : "Add bank details again"
          : "Add Payment Method",
    description: "Direct transfer to your selected account",
        minInr: STANDARD_PAYOUT_MIN_INR,
        maxInr: null,
        disabledReason: !selectedBank
          ? "Add Payment Method"
          : !selectedBankValid
            ? incompletePayoutReason("bank")
          : amountInr < STANDARD_PAYOUT_MIN_INR
            ? "Minimum ₹10,000 required"
            : null,
        snapshot: selectedBank && selectedBankValid
          ? ({
              method: "bank",
              bank_name: selectedBank.bankName,
              account_holder: selectedBank.accountHolder,
              account_number: selectedBank.accountNumber,
              ifsc: selectedBank.ifscCode,
              upi: null,
              upi_qr_url: null,
            } satisfies PaymentSnapshot)
          : null,
      },
    ];
  }, [amountInr, selectedBank, selectedBankValid, selectedCdm, selectedCdmValid, selectedUpi, selectedUpiValid]);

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
  const rateLockExpired = Boolean(lockedRate) && rateLockRemaining <= 0;
  const canContinueStep1 =
    !rateLoading &&
    !rateRefreshing &&
    !rateLockExpired &&
    validUsdtAmount &&
    !insufficientBalance &&
    validAmount;
  const canContinueStep2 = selectedPayoutEligible && Boolean(selectedPayout);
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
      setSubmitError(payout.disabledReason || "Select a valid payment method before submitting.");
      return;
    }
    if (!canSubmit || !user.id || !selectedChain || isSubmitting) return;
    setIsSubmitting(true);
    setSubmitError(null);
    const submitStartedAt = Date.now();

    const payoutMode = payout.id;

    try {
      // The profile row already exists once the panel has loaded it; only
      // create it first for a brand-new account (saves a round trip).
      if (!user.profile) try {
        await upsertProfileFromAuth(
          user.id,
          user.email,
          user.name,
          user.phone,
        );
      } catch (err) {
        console.warn("Failed to upsert profile, proceeding anyway:", err);
      }

      const { order, balance } = await createWalletOrder({
        usdtAmount: Number.parseFloat(usdtAmount),
        inrAmount: amountInr,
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
          inr: formatInr(String(amountInr)),
          network: "wallet",
          txHash: "Wallet balance order",
          status: "Wallet order created",
        }),
      });

      const elapsed = Date.now() - submitStartedAt;
      if (elapsed < 800) await new Promise((resolve) => window.setTimeout(resolve, 800 - elapsed));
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
        className={`dashboard-page checkout-flow-page ${
          step === 4 ? "checkout-flow-complete" : ""
        }`}
      >
        <div className="dashboard-page-inner dashboard-page-inner-narrow">
        <m.header
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          className="dashboard-page-header"
        >
          <div className="min-w-0">
            <h1 className="dashboard-page-title">Sell USDT</h1>
            <p className="dashboard-page-subtitle">
              Rate{" "}
              {rateLoading ? (
                <span className="inline-block h-4 w-14 animate-pulse rounded bg-emerald-100 align-middle" />
              ) : (
                <>₹{effectiveRate.toFixed(2)}</>
              )}
            </p>
          </div>
        </m.header>



        <AnimatePresence mode="wait" custom={direction}>
          {step === 1 && (
            <m.div
              key="step-1"
              custom={direction}
              variants={slideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: 0.22, ease: premiumEase }}
              className="space-y-4"
            >
              <AnimatePresence mode="wait">
                  <m.div
                    key="checkout-amount-step"
                    initial={{ opacity: 0, x: -12 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 12 }}
                    transition={{ duration: 0.18, ease: premiumEase }}
                    className="space-y-4"
                  >
              <div className="dashboard-card checkout-step-card rounded-2xl p-5 sm:p-6">
                <div className="mb-5 flex items-center justify-between">
                  <m.div>
                    <p className="text-[12.5px] font-semibold text-sidebar-primary">
                      Step 1
                    </p>
                    <h2 className="mt-1 text-xl font-semibold text-sidebar-foreground">
                      Enter withdrawal amount
                    </h2>
                  </m.div>
                  <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800 ring-1 ring-emerald-100 dark:bg-emerald-400/10 dark:text-emerald-200 dark:ring-emerald-400/25">
                    {chain.name}
                  </span>
                </div>

                <div className="checkout-receive-card rounded-2xl bg-emerald-500/5 p-5">
                  <p className="text-[12.5px] font-semibold text-sidebar-foreground/50">
                    You receive
                  </p>
                  {rateLoading ? (
                    <Skeleton className="premium-shimmer mt-2 h-9 w-44 rounded-xl" />
                  ) : (
                    <AnimatedInr value={inrAmount} />
                  )}
                  <p className="mt-2 text-sm text-sidebar-foreground/55">
                    {rateLoading ? (
                      <span className="inline-block h-4 w-40 animate-pulse rounded bg-emerald-100 align-middle dark:bg-emerald-400/15" />
                    ) : (
                      <>1 USDT = ₹{effectiveRate.toFixed(2)} · Fee: 0 USDT</>
                    )}
                  </p>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    {rateRefreshing ? (
                      <Skeleton className="premium-shimmer h-7 w-36 rounded-full" />
                    ) : rateLockRemaining > 0 ? (
                      <span
                        aria-live="polite"
                        className="inline-flex rounded-full bg-white px-3 py-1 text-xs font-semibold text-sidebar-primary ring-1 ring-sidebar-border dark:bg-white/[0.06] dark:text-emerald-200 dark:ring-white/10"
                      >
                        Rate locked for {rateLockRemaining}s
                      </span>
                    ) : lockedRate ? (
                      <button
                        type="button"
                        onClick={refreshRateLock}
                        className="premium-tap rounded-full bg-white px-3 py-1 text-xs font-semibold text-sidebar-foreground ring-1 ring-sidebar-border transition dark:bg-white/[0.06]"
                      >
                        Refresh Rate
                      </button>
                    ) : null}
                  </div>
                </div>

                <div className="checkout-amount-grid mt-5 grid gap-4">
                  <div>
                    <Label className="text-sm text-sidebar-foreground/70">You withdraw</Label>
                    <div className="relative mt-2">
                      <Input
                        type="number"
                        inputMode="decimal"
                        value={usdtAmount}
                        onChange={(e) => handleUsdtChange(e.target.value)}
                        disabled={rateLoading}
                        className="checkout-input financial-nums h-14 rounded-2xl border-0 bg-sidebar-accent pr-20 text-lg font-semibold shadow-inner focus-visible:ring-1 focus-visible:ring-emerald-500/30 dark:bg-white/[0.04]"
                      />
                      <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm font-semibold text-sidebar-foreground/50">
                        USDT
                      </span>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="financial-nums font-medium text-sidebar-foreground/55">
                        Available: {formatWalletDollarBalance(walletBalance)}
                      </span>
                      <span
                        className={`financial-nums font-semibold ${
                          insufficientBalance ? "text-rose-600" : "text-sidebar-primary"
                        }`}
                      >
                        {insufficientBalance
                          ? "Insufficient Balance"
                          : `Remaining: ${formatWalletDollarBalance(remainingBalance)}`}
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
                        className="checkout-input financial-nums h-14 rounded-2xl border-0 bg-sidebar-accent pl-9 pr-16 text-lg font-semibold shadow-inner focus-visible:ring-1 focus-visible:ring-emerald-500/30 dark:bg-white/[0.04]"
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
                  </m.div>
              </AnimatePresence>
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
              transition={{ duration: 0.22, ease: premiumEase }}
              className="space-y-4"
            >
              <AnimatePresence mode="wait">
                {addingPaymentType ? (
                  <m.div
                    key="add-payment-form"
                    initial={{ opacity: 0, x: 12 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -12 }}
                    transition={{ duration: 0.18, ease: premiumEase }}
                    className="space-y-4"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setAddingPaymentType(null);
                        setAddPaymentError(null);
                      }}
                      className="inline-flex items-center gap-1.5 text-sm font-medium text-sidebar-foreground/55 hover:text-sidebar-foreground"
                    >
                      <ArrowLeft className="h-4 w-4" />
                      Back to checkout
                    </button>

                    <div className="dashboard-card checkout-step-card rounded-2xl p-5 sm:p-6">
                      <h2 className="text-xl font-bold text-sidebar-foreground">
                        Add {addingPaymentType === "cdm" ? "Cash Deposit (CDM)" : addingPaymentType === "upi" ? "UPI" : "Bank Transfer"} Account
                      </h2>
                      <p className="mt-1 text-sm text-sidebar-foreground/55">
                        Provide payment credentials to settle your INR payout.
                      </p>

                      <form onSubmit={handleAddPaymentMethod} className="mt-5 space-y-4">
                        {addPaymentError && (
                          <div className="rounded-xl bg-rose-50 p-3 text-xs text-rose-800 dark:bg-rose-950/20 dark:text-rose-200 border border-rose-500/10">
                            {addPaymentError}
                          </div>
                        )}

                        {addingPaymentType !== "upi" && (
                          <div>
                            <Label className="text-xs font-semibold text-sidebar-foreground/60">Bank Name</Label>
                            <Input
                              type="text"
                              placeholder="e.g. HDFC Bank"
                              value={newBankName}
                              onChange={(e) => setNewBankName(e.target.value)}
                              className="mt-1.5 h-11 rounded-xl"
                              required
                            />
                          </div>
                        )}

                        <div>
                          <Label className="text-xs font-semibold text-sidebar-foreground/60">
                            {addingPaymentType === "upi" ? "UPI ID" : "Account Number"}
                          </Label>
                          <Input
                            type="text"
                            placeholder={addingPaymentType === "upi" ? "e.g. name@upi" : "e.g. 50100234567890"}
                            value={addingPaymentType === "upi" ? newUpiId : newAccountNumber}
                            onChange={(e) => addingPaymentType === "upi" ? setNewUpiId(e.target.value) : setNewAccountNumber(e.target.value)}
                            className="mt-1.5 h-11 rounded-xl"
                            required
                          />
                        </div>

                        {addingPaymentType === "bank" && (
                          <div>
                            <Label className="text-xs font-semibold text-sidebar-foreground/60">IFSC Code</Label>
                            <Input
                              type="text"
                              placeholder="e.g. HDFC0000123"
                              value={newIfscCode}
                              onChange={(e) => setNewIfscCode(e.target.value)}
                              className="mt-1.5 h-11 rounded-xl"
                              required
                            />
                          </div>
                        )}

                        <div>
                          <Label className="text-xs font-semibold text-sidebar-foreground/60">Account Holder Name</Label>
                          <Input
                            type="text"
                            placeholder="e.g. Rahul Sharma"
                            value={newAccountHolder}
                            onChange={(e) => setNewAccountHolder(e.target.value)}
                            className="mt-1.5 h-11 rounded-xl"
                            required
                          />
                        </div>

                        <Button
                          type="submit"
                          disabled={isAddingPayment}
                          className="h-11 w-full rounded-xl bg-sidebar-primary text-white font-semibold shadow-md mt-4"
                        >
                          {isAddingPayment ? "Saving..." : "Add Payment Method"}
                        </Button>
                      </form>
                    </div>
                  </m.div>
                ) : (
                  <m.div
                    key="checkout-payout-step"
                    initial={{ opacity: 0, x: -12 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 12 }}
                    transition={{ duration: 0.18, ease: premiumEase }}
                    className="space-y-4"
                  >
                    <button
                      type="button"
                      onClick={() => goTo(1)}
                      className="inline-flex items-center gap-1.5 text-sm font-medium text-sidebar-foreground/55 hover:text-sidebar-foreground"
                    >
                      <ArrowLeft className="h-4 w-4" />
                      Back to amount
                    </button>
              <div className="dashboard-card checkout-step-card checkout-payout-card rounded-2xl p-5 sm:p-6">
                <p className="text-[12.5px] font-semibold text-sidebar-primary">
                  Payout method
                </p>
                <m.div 
                  variants={{
                    hidden: { opacity: 0 },
                    show: {
                      opacity: 1,
                      transition: { staggerChildren: 0.05 }
                    }
                  }}
                  initial="hidden"
                  animate="show"
                  className="mt-4 space-y-3"
                >
                  {payoutMethods.map((method) => {
                    const selected = selectedPayout === method.id;
                    const isMissingDetails = method.disabledReason === "Add Payment Method" || Boolean(method.disabledReason?.includes("incomplete"));
                    const trulyDisabled = Boolean(method.disabledReason) && !isMissingDetails;
                    const disabled = Boolean(method.disabledReason);
                    
                    return (
                      <m.div
                        key={method.id}
                        layout
                        variants={{
                          hidden: { opacity: 0, y: 12 },
                          show: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 260, damping: 24 } }
                        }}
                        whileHover={trulyDisabled ? undefined : { scale: 1.008, y: -1 }}
                        whileTap={trulyDisabled ? undefined : { scale: 0.99 }}
                        onClick={() => {
                          if (isMissingDetails) {
                            setAddingPaymentType(method.type);
                          } else if (!trulyDisabled) {
                            setSelectedPayout(method.id);
                          }
                        }}
                        className={`flex w-full flex-col gap-3 rounded-2xl p-4 text-left transition-colors sm:flex-row sm:items-center sm:gap-4 cursor-pointer ${
                          trulyDisabled
                            ? "cursor-not-allowed bg-slate-50/50 opacity-60 dark:bg-red-950/10"
                            : isMissingDetails
                              ? "bg-rose-500/5 hover:bg-rose-500/10 ring-1 ring-rose-500/20"
                              : selected
                                ? "bg-emerald-500/5 shadow-[0_4px_24px_-12px_rgba(12,94,55,0.4)] ring-1 ring-emerald-500/20 dark:bg-white/[0.05]"
                                : "bg-slate-50/80 hover:bg-slate-100/80 dark:bg-white/[0.02] dark:hover:bg-white/[0.04]"
                        }`}
                      >
                        <div className="flex items-center gap-3 w-full sm:flex-1 sm:min-w-0">
                          <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${isMissingDetails ? 'bg-rose-100 text-rose-600' : 'bg-emerald-50 text-sidebar-primary ring-1 ring-emerald-100 dark:bg-emerald-400/10 dark:text-emerald-200 dark:ring-emerald-400/20'}`}>
                            <PaymentIcon type={method.type} />
                          </div>
                          <div className="min-w-0 flex-1 text-left">
                            <p className="font-semibold text-sidebar-foreground">
                              <span className="inline-flex flex-wrap items-center gap-2">
                                {method.name}
                                {method.type === "cdm" && (
                                  <span className="rounded-full border border-sky-200 bg-sky-50 px-2 py-0.5 text-[12px] font-medium text-sky-700 dark:border-sky-400/20 dark:bg-sky-400/10 dark:text-sky-200">
                                    Recommended
                                  </span>
                                )}
                              </span>
                            </p>
                            
                            {isMissingDetails ? (
                              <p className="text-sm font-medium text-rose-600 mt-0.5">
                                Add {method.name === "UPI" ? "UPI" : method.name === "Cash Deposit (CDM)" ? "CDM" : "bank"} details to use
                              </p>
                            ) : (
                              <>
                                <p className="text-sm text-sidebar-foreground/55 truncate">{method.details}</p>
                                {disabled && (
                                  <p className="mt-1.5 text-xs font-semibold text-red-600">
                                    {method.disabledReason}
                                  </p>
                                )}
                              </>
                            )}
                          </div>
                          {selected && !disabled && (
                            <span className="sm:hidden ml-auto shrink-0 rounded-full bg-sidebar-primary px-2 py-0.5 text-[10px] font-bold text-white">
                              Selected
                            </span>
                          )}
                        </div>

                        <div className="flex items-center justify-between gap-3 w-full sm:w-auto sm:shrink-0">
                          {method.type === "cdm" && cdmMethods.length > 1 && (
                            <select
                              value={selectedCdm?.id ?? ""}
                              onChange={(event) => {
                                setSelectedCdmId(event.target.value);
                                setSelectedPayout(method.id);
                              }}
                              className="h-10 w-full sm:w-[150px] rounded-xl border border-sidebar-border bg-white px-3 text-xs font-semibold text-sidebar-foreground outline-none transition focus:border-sidebar-primary dark:border-emerald-400/20 dark:bg-[#0b1511] dark:text-emerald-50"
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
                              className="h-10 w-full sm:w-[150px] rounded-xl border border-sidebar-border bg-white px-3 text-xs font-semibold text-sidebar-foreground outline-none transition focus:border-sidebar-primary dark:border-emerald-400/20 dark:bg-[#0b1511] dark:text-emerald-50"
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
                              className="h-10 w-full sm:w-[150px] rounded-xl border border-sidebar-border bg-white px-3 text-xs font-semibold text-sidebar-foreground outline-none transition focus:border-sidebar-primary dark:border-emerald-400/20 dark:bg-[#0b1511] dark:text-emerald-50"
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
                              onClick={() => setAddingPaymentType(method.type)}
                              className="h-10 w-full sm:w-auto shrink-0 rounded-xl border border-sidebar-border bg-white px-3 py-2 text-xs font-semibold text-sidebar-primary transition hover:bg-emerald-50"
                            >
                              Add
                            </button>
                          )}
                          {selected && !disabled && (
                            <span className="hidden sm:inline-flex shrink-0 rounded-full bg-sidebar-primary px-2.5 py-1 text-[11px] font-bold text-white">
                              Selected
                            </span>
                          )}
                        </div>
                      </m.div>
                    );
                  })}
                </m.div>
              </div>
                    <StickyCta
                      label="Review order"
                      disabled={!canContinueStep2}
                      onClick={() => goTo(3)}
                    />
                  </m.div>
                )}
              </AnimatePresence>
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
              transition={{ duration: 0.22, ease: premiumEase }}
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

              <div className="dashboard-card overflow-hidden rounded-2xl">
                <div className="border-b border-sidebar-border/60 bg-white/80 px-5 py-4 dark:bg-white/5 flex flex-col gap-2.5">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-[12.5px] font-semibold text-sidebar-primary">
                        Step 3 · Review
                      </p>
                      <h2 className="mt-1 text-lg font-semibold text-sidebar-foreground">
                        Confirm withdrawal
                      </h2>
                    </div>
                    <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-sidebar-primary ring-1 ring-emerald-100 dark:bg-emerald-400/10 dark:text-emerald-200 dark:ring-emerald-400/25 flex items-center gap-1">
                      <Lock className="h-3.5 w-3.5 text-sidebar-primary" />
                      Secured
                    </span>
                  </div>
                  <p className="text-sm text-sidebar-foreground/55">
                    AMOTCX debits your wallet balance and processes INR payout.
                  </p>
                </div>

                <div className="p-5 sm:p-6">
                  <div className="overflow-hidden rounded-2xl bg-slate-50 shadow-inner dark:bg-white/[0.02]">
                    <div className="bg-emerald-500/5 p-6 text-center">
                      <p className="text-[12.5px] font-semibold text-emerald-800/60 dark:text-emerald-200/60">
                        You receive
                      </p>
                      <p className="mt-2 text-3xl font-bold tracking-tight text-emerald-900 dark:text-emerald-50">
                        {formatInr(String(amountInr))}
                      </p>
                    </div>
                    
                    <div className="space-y-3 p-6 text-sm">
                      <SummaryRow label="Wallet debit" value={`${formatWalletUsdt(Number.parseFloat(usdtAmount) || 0)} USDT`} highlight />
                      <SummaryRow label="Remaining balance" value={formatWalletDollarBalance(remainingBalance)} />
                      
                      <div className="my-2 h-px bg-sidebar-border/50 dark:bg-white/5" />
                      
                      <SummaryRow label="Source" value="AMOTCX Wallet" />
                      <SummaryRow label="Payout" value={payout.name} />
                      <SummaryRow label="Rate" value={`₹${effectiveRate.toFixed(2)}`} />
                          <SummaryRow label="Payment details" value={payout.details} />
                    </div>
                  </div>
                </div>
              </div>

              {submitError && <div className="mx-auto max-w-lg lg:max-w-none"><DashboardAlert title={submitError} /></div>}
              
              <StickyCta
                label="Confirm withdrawal"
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

        <AnimatePresence>
          {isSubmitting && (
            <WithdrawProcessing
              inr={formatInr(String(amountInr))}
              usdt={`${usdtAmount} USDT`}
              destination={payout.name}
            />
          )}
        </AnimatePresence>
        </div>
      </div>
    </LazyMotion>
  );
}

function WithdrawProcessing({
  inr,
  usdt,
  destination,
}: {
  inr: string;
  usdt: string;
  destination: string;
}) {
  const steps = ["Locking your rate", "Debiting wallet", "Creating INR payout"];
  const [active, setActive] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setActive((i) => Math.min(i + 1, steps.length - 1)), 280);
    return () => window.clearInterval(id);
  }, [steps.length]);

  if (typeof document === "undefined") return null;
  return createPortal(
    <m.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}
      className="fixed inset-0 z-[90] flex items-end justify-center bg-black/35 p-3 sm:items-center"
      role="status"
      aria-live="polite"
    >
      <m.div
        initial={{ y: 40, opacity: 0, scale: 0.98 }}
        animate={{ y: 0, opacity: 1, scale: 1 }}
        exit={{ y: 20, opacity: 0 }}
        transition={{ type: "spring", stiffness: 380, damping: 34 }}
        className="w-full max-w-sm rounded-3xl border border-[var(--dashboard-panel-border)] bg-[var(--dashboard-panel-bg)] p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] sm:pb-6"
      >
        <div className="flex items-center justify-between gap-3">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--dashboard-chip-bg)] text-[13px] font-semibold text-sidebar-foreground">
            USDT
          </span>
          <div className="relative h-[2px] flex-1 overflow-hidden rounded-full bg-[var(--dashboard-chip-bg)]">
            <m.span
              className="absolute inset-y-0 w-1/3 rounded-full bg-sidebar-primary"
              initial={{ x: "-100%" }}
              animate={{ x: "300%" }}
              transition={{ duration: 0.9, repeat: Infinity, ease: [0.65, 0, 0.35, 1] }}
            />
          </div>
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-sidebar-primary text-[18px] font-semibold text-white">
            ₹
          </span>
        </div>

        <p className="mt-6 text-[13px] text-sidebar-foreground/55">Sending to {destination}</p>
        <p className="financial-nums mt-1 text-[30px] font-semibold leading-none tracking-[-0.04em] text-sidebar-foreground">{inr}</p>
        <p className="financial-nums mt-1.5 text-[13px] text-sidebar-foreground/50">for {usdt}</p>

        <ol className="mt-6 space-y-3">
          {steps.map((label, i) => {
            const done = i < active;
            const current = i === active;
            return (
              <li key={label} className="flex items-center gap-3 text-[14px]">
                <span className="relative flex h-5 w-5 items-center justify-center">
                  {done ? (
                    <svg viewBox="0 0 20 20" className="h-5 w-5" aria-hidden>
                      <circle cx="10" cy="10" r="10" className="fill-sidebar-primary" />
                      <m.path
                        d="M6 10.5l2.6 2.6L14 7.5"
                        fill="none"
                        stroke="white"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        initial={{ pathLength: 0 }}
                        animate={{ pathLength: 1 }}
                        transition={{ duration: 0.25 }}
                      />
                    </svg>
                  ) : current ? (
                    <span className="h-5 w-5 animate-spin rounded-full border-2 border-sidebar-primary/25 border-t-sidebar-primary" />
                  ) : (
                    <span className="h-5 w-5 rounded-full border-2 border-[var(--dashboard-border-soft)]" />
                  )}
                </span>
                <span className={done || current ? "text-sidebar-foreground" : "text-sidebar-foreground/40"}>{label}</span>
              </li>
            );
          })}
        </ol>
      </m.div>
    </m.div>,
    document.body,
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
      transition={{ duration: 0.24, ease: premiumEase }}
      className="mx-auto max-w-md pb-6"
    >
      <div className="dashboard-card overflow-hidden rounded-2xl">
        <div className="bg-[var(--dashboard-bg)] px-6 pb-8 pt-10 text-center">
          <m.div
            initial={{ scale: 0.5, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.2, ease: premiumEase, delay: 0.08 }}
            className="relative mx-auto mb-5 flex h-[4.5rem] w-[4.5rem] items-center justify-center rounded-full bg-[var(--dashboard-panel-bg)]"
          >
            <svg viewBox="0 0 72 72" className="absolute inset-0 h-full w-full -rotate-90" aria-hidden>
              <circle cx="36" cy="36" r="33" fill="none" strokeWidth="3" className="stroke-emerald-100 dark:stroke-emerald-400/15" />
              <m.circle
                cx="36"
                cy="36"
                r="33"
                fill="none"
                strokeWidth="3"
                strokeLinecap="round"
                className="stroke-emerald-600 dark:stroke-emerald-400"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 0.6, ease: [0.65, 0, 0.35, 1], delay: 0.05 }}
              />
            </svg>
            <svg
              className="relative h-10 w-10 text-emerald-700 dark:text-emerald-400"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth="2.5"
            >
              <m.path
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 0.35, ease: "easeOut", delay: 0.55 }}
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M5 13l4 4L19 7"
              />
            </svg>
          </m.div>
          <m.h2
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18, ease: premiumEase, delay: 0.12 }}
            className="text-2xl font-semibold tracking-tight text-sidebar-foreground"
          >
            Order created
          </m.h2>
          <m.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.18, ease: premiumEase, delay: 0.16 }}
            className="mx-auto mt-2 max-w-xs text-sm leading-6 text-sidebar-foreground/60"
          >
            Your wallet balance was debited. Your INR payout is being processed. Expected within 0.2–2 hours.
          </m.p>
        </div>

        <m.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18, ease: premiumEase, delay: 0.18 }}
          className="space-y-4 px-5 pb-6 pt-2 sm:px-6"
        >
          <m.div className="flex items-center justify-between rounded-2xl bg-emerald-50 px-4 py-3 ring-1 ring-emerald-100 dark:bg-emerald-400/10 dark:ring-emerald-400/20">
            <span className="text-sm font-medium text-emerald-900/80 dark:text-emerald-100/80">Status</span>
            <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-emerald-800 shadow-sm ring-1 ring-emerald-100 dark:bg-black/25 dark:text-emerald-100 dark:ring-emerald-400/20">
              Processing
            </span>
          </m.div>

          <div className="grid grid-cols-2 gap-3">
            <ReceiptTile label="You sold" value={usdt} highlight />
            <ReceiptTile label="You receive" value={inr} highlight />
          </div>

          <div className="space-y-2 rounded-2xl bg-slate-50/80 p-5 dark:bg-white/[0.02]">
            <ReceiptRow label="Order ID" value={orderDisplayId} />
            <ReceiptRow label="Date & time" value={submittedAt} />
            <ReceiptRow label="Source" value="AMOTCX Wallet" />
            <ReceiptRow label="Settlement" value="INR payout in progress" />
          </div>
        </m.div>

        <m.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18, ease: premiumEase, delay: 0.2 }}
          className="border-t border-sidebar-border/70 px-5 pb-6 pt-2 sm:px-6"
        >
          <Button
            onClick={onDone}
            className="h-14 w-full rounded-2xl bg-sidebar-primary text-base font-semibold shadow-[0_16px_36px_-24px_rgba(12,94,55,0.74)] hover:bg-sidebar-primary/90"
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
    <div className="rounded-2xl bg-slate-50 p-4 shadow-sm dark:bg-white/[0.02]">
      <p className="text-[12.5px] font-medium text-sidebar-foreground/45">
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
