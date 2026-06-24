"use client";

/* eslint-disable @next/next/no-img-element */

import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  BadgeIndianRupee,
  Building,
  Check,
  Edit2,
  Loader2,
  Plus,
  QrCode,
  Smartphone,
  Star,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import { useDashboardUser } from "@/lib/hooks/use-dashboard-user";
import {
  deletePaymentMethod,
  fetchPaymentMethodRaw,
  fetchPaymentMethods,
  insertPaymentMethod,
  setPrimaryPaymentMethod,
  updatePaymentMethod,
  type CdmPaymentMethod,
  type BankPaymentMethod,
  type PaymentMethod,
  type UpiPaymentMethod,
} from "@/lib/db/payment-methods";
import { uploadUpiQr } from "@/lib/db/storage";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DashboardEmptyState } from "@/components/dashboard/premium-states";

type ModalType = "cdm" | "upi" | "bank";
const premiumEase = [0.22, 1, 0.36, 1] as [number, number, number, number];

const sectionMeta = {
  cdm: {
    title: "CDM Cash Deposit",
    addLabel: "Add CDM",
    empty: "No CDM details added yet",
    emptyHelp: "Add bank details for cash deposit payouts.",
    icon: BadgeIndianRupee,
  },
  upi: {
    title: "UPI IDs",
    addLabel: "Add UPI",
    empty: "No UPI IDs added yet",
    emptyHelp: "Use UPI for eligible smaller payouts.",
    icon: Smartphone,
  },
  bank: {
    title: "Bank Accounts",
    addLabel: "Add Bank",
    empty: "No bank accounts added yet",
    emptyHelp: "Use bank accounts for larger INR settlements.",
    icon: Building,
  },
} as const;

export default function PaymentMethodsPage() {
  const user = useDashboardUser();
  const prefersReducedMotion = useReducedMotion();
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalType, setModalType] = useState<ModalType>("cdm");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    bankName: "",
    accountNumber: "",
    ifscCode: "",
    accountHolder: "",
    upiId: "",
    upiQrUrl: "",
  });
  const [formError, setFormError] = useState<string | null>(null);
  const [qrFile, setQrFile] = useState<File | null>(null);
  const [qrPreviewUrl, setQrPreviewUrl] = useState("");
  const [showSuccessAnimation, setShowSuccessAnimation] = useState(false);

  useEffect(() => {
    if (!user.id) return;
    let cancelled = false;

    async function load() {
      const methods = await fetchPaymentMethods(user.id);
      if (!cancelled) setPaymentMethods(methods);
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [user.id]);

  // Lock body scroll when modal is open
  useEffect(() => {
    if (isModalOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isModalOpen]);

  const resetForm = () => {
    setFormData({
      bankName: "",
      accountNumber: "",
      ifscCode: "",
      accountHolder: "",
      upiId: "",
      upiQrUrl: "",
    });
    setFormError(null);
    setQrFile(null);
    setQrPreviewUrl("");
  };

  const openAddModal = (type: ModalType) => {
    setModalType(type);
    setEditingId(null);
    resetForm();
    setIsModalOpen(true);
  };

  const openEditModal = async (id: string, type: ModalType) => {
    if (!user.id) return;
    const row = await fetchPaymentMethodRaw(user.id, id);
    setModalType(type);
    setEditingId(id);
    setFormData({
      bankName: row.bank_name ?? "",
      accountNumber: row.account_number ?? "",
      ifscCode: row.ifsc ?? "",
      accountHolder: row.account_holder ?? "",
      upiId: row.upi_id ?? "",
      upiQrUrl: row.upi_qr_url ?? "",
    });
    setFormError(null);
    setQrFile(null);
    setQrPreviewUrl(row.upi_qr_url ?? "");
    setIsModalOpen(true);
  };

  const reloadMethods = async () => {
    if (!user.id) return;
    setPaymentMethods(await fetchPaymentMethods(user.id));
  };

  const validateForm = () => {
    const required = (value: string, label: string) => {
      if (value.trim()) return true;
      setFormError(`Enter ${label}`);
      return false;
    };

    if (modalType === "upi") {
      if (!required(formData.upiId, "UPI ID")) return false;
      if (!required(formData.accountHolder, "Account Holder Name")) return false;
      if (!qrFile && !formData.upiQrUrl) {
        setFormError("Upload UPI QR");
        return false;
      }
      return true;
    }

    if (!required(formData.bankName, "Bank Name")) return false;
    if (!required(formData.accountNumber, "Account Number")) return false;
    if (!/^\d+$/.test(formData.accountNumber.trim())) {
      setFormError("Account Number must contain digits only");
      return false;
    }
    if (modalType === "bank" && !required(formData.ifscCode, "IFSC Code")) return false;
    return required(formData.accountHolder, "Account Holder Name");
  };

  const handleAccountNumberChange = (value: string) => {
    const digitsOnly = value.replace(/\D/g, "");
    if (value !== digitsOnly) {
      setFormError("Account Number must contain digits only");
    } else if (formError === "Account Number must contain digits only") {
      setFormError(null);
    }
    setFormData({ ...formData, accountNumber: digitsOnly });
  };

  const handleQrFileChange = (file?: File) => {
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      setFormError("Upload a PNG, JPG, or WebP QR image");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setFormError("Upload a QR image under 5 MB");
      return;
    }
    setFormError(null);
    setQrFile(file);
    setQrPreviewUrl(URL.createObjectURL(file));
  };

  const handleSave = async () => {
    if (!user.id) {
      setFormError("Session is still loading. Try again.");
      return;
    }
    setFormError(null);
    if (!validateForm()) return;
    setIsSaving(true);
    try {
      const upiQrUrl =
        modalType === "upi" && qrFile
          ? await uploadUpiQr(user.id, qrFile)
          : formData.upiQrUrl;
      const saved = editingId
        ? await updatePaymentMethod(user.id, editingId, {
            bankName: modalType === "upi" ? undefined : formData.bankName,
            accountNumber: modalType === "upi" ? undefined : formData.accountNumber,
            ifscCode: modalType === "bank" ? formData.ifscCode : modalType === "cdm" ? "" : undefined,
            upiId: modalType === "upi" ? formData.upiId : undefined,
            upiQrUrl: modalType === "upi" ? upiQrUrl : undefined,
            accountHolder: formData.accountHolder,
          })
        : modalType === "upi"
          ? await insertPaymentMethod(user.id, {
              type: "upi",
              upiId: formData.upiId,
              upiQrUrl,
              accountHolder: formData.accountHolder,
            })
          : modalType === "bank"
            ? await insertPaymentMethod(user.id, {
                type: "bank",
                bankName: formData.bankName,
                accountNumber: formData.accountNumber,
                ifscCode: formData.ifscCode,
                accountHolder: formData.accountHolder,
              })
            : await insertPaymentMethod(user.id, {
                type: "cdm",
                bankName: formData.bankName,
                accountNumber: formData.accountNumber,
                accountHolder: formData.accountHolder,
              });

      setPaymentMethods((prev) =>
        editingId
          ? prev.map((method) => (method.id === editingId ? saved : method))
          : [...prev, saved],
      );
      setIsModalOpen(false);
      resetForm();
      
      // Show success animation
      setShowSuccessAnimation(true);
      setTimeout(() => setShowSuccessAnimation(false), 2000);
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Unable to save payment method");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!user.id) return;
    await deletePaymentMethod(user.id, id);
    setPaymentMethods((prev) => prev.filter((pm) => pm.id !== id));
  };

  const handleSetPrimary = async (id: string) => {
    if (!user.id) return;
    await setPrimaryPaymentMethod(user.id, id);
    await reloadMethods();
  };

  const cdmAccounts = paymentMethods.filter(
    (method): method is CdmPaymentMethod => method.type === "cdm",
  );
  const upiAccounts = paymentMethods.filter(
    (method): method is UpiPaymentMethod => method.type === "upi",
  );
  const bankAccounts = paymentMethods.filter(
    (method): method is BankPaymentMethod => method.type === "bank",
  );
  const reveal = prefersReducedMotion
    ? {}
    : {
        initial: { opacity: 0, y: 14 },
        animate: { opacity: 1, y: 0 },
        transition: { duration: 0.22, ease: premiumEase },
      };

  const renderMethodCard = (method: PaymentMethod, type: ModalType) => {
    const Icon = sectionMeta[type].icon;
    const title =
      method.type === "upi" ? method.upiId : method.bankName || sectionMeta[type].title;
    const details =
      method.type === "upi"
        ? method.accountHolder
        : method.type === "bank"
          ? `${method.accountHolder} • ${method.accountNumber} • ${method.ifscCode}`
          : `${method.accountHolder} • ${method.accountNumber}`;

    return (
      <motion.div
        key={method.id}
        layout
        className="dashboard-card premium-row rounded-[1.35rem] p-4 sm:p-5 flex flex-col gap-4 sm:flex-row sm:items-center"
      >
        <div className="w-12 h-12 rounded-2xl bg-sidebar-accent flex items-center justify-center flex-shrink-0 ring-1 ring-sidebar-border">
          {method.type === "upi" && method.upiQrUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={method.upiQrUrl}
              alt="Saved UPI QR"
              className="h-10 w-10 rounded-xl object-cover"
            />
          ) : (
            <Icon className="w-6 h-6 text-sidebar-foreground/60" />
          )}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <h3 className="font-medium text-sidebar-foreground truncate">{title}</h3>
            {method.primary && (
              <span className="flex items-center gap-1 rounded-full bg-sidebar-accent px-2 py-0.5 text-xs text-sidebar-primary ring-1 ring-sidebar-border">
                <Star className="w-3 h-3" />
                Primary
              </span>
            )}
          </div>
          <p className="text-sm text-sidebar-foreground/60 mt-1 break-words">
            {details}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {!method.primary && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => void handleSetPrimary(method.id)}
              className="min-h-11 rounded-xl text-sidebar-foreground/60 hover:text-sidebar-foreground hover:bg-sidebar-accent"
            >
              Set Primary
            </Button>
          )}
          <Button
            variant="ghost"
            size="icon"
            onClick={() => void openEditModal(method.id, type)}
            className="h-11 w-11 rounded-xl text-sidebar-foreground/60 hover:text-sidebar-foreground hover:bg-sidebar-accent"
          >
            <Edit2 className="w-4 h-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => void handleDelete(method.id)}
            className="h-11 w-11 rounded-xl text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/35"
          >
            <Trash2 className="w-4 h-4" />
          </Button>
        </div>
      </motion.div>
    );
  };

  const renderSection = (type: ModalType, methods: PaymentMethod[]) => {
    const Icon = sectionMeta[type].icon;
    return (
      <motion.section {...reveal} className="mb-6 sm:mb-7">
        <div className="flex items-center justify-between mb-4 gap-3">
          <h2 className="dashboard-section-title">
            <Icon className="w-5 h-5" />
            {sectionMeta[type].title}
          </h2>
          <Button
            onClick={() => openAddModal(type)}
            size="sm"
            className="premium-tap min-h-11 rounded-xl bg-sidebar-primary hover:bg-sidebar-primary/90 gap-2 shadow-[0_14px_30px_-24px_rgba(12,94,55,0.68)]"
          >
            <Plus className="w-4 h-4" />
            {sectionMeta[type].addLabel}
          </Button>
        </div>
        <div className="space-y-3 sm:space-y-4">
          <AnimatePresence initial={false}>
            {methods.map((method) => renderMethodCard(method, type))}
          </AnimatePresence>
          {methods.length === 0 && (
            <DashboardEmptyState
              icon={Icon}
              title={sectionMeta[type].empty}
              description={sectionMeta[type].emptyHelp}
            />
          )}
        </div>
      </motion.section>
    );
  };

  return (
    <div className="dashboard-page">
      <div className="dashboard-page-inner">
        <motion.div {...reveal} className="dashboard-page-header">
          <div className="min-w-0">
            <h1 className="dashboard-page-title">Payment Methods</h1>
            <p className="dashboard-page-subtitle">
              Saved INR payout destinations.
            </p>
          </div>
        </motion.div>

        {renderSection("cdm", cdmAccounts)}
        {renderSection("upi", upiAccounts)}
        {renderSection("bank", bankAccounts)}
      </div>

      <AnimatePresence>
        {isModalOpen && (
        <>
          <motion.div
            onClick={() => setIsModalOpen(false)}
            className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18, ease: premiumEase }}
          />
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 overflow-hidden">
            <motion.div
              className="w-full max-w-md max-h-[92vh] overflow-y-auto rounded-2xl sm:rounded-[1.5rem] border border-sidebar-border bg-sidebar p-4 sm:p-6 shadow-2xl"
              initial={{ opacity: 0, scale: 0.96, y: 18 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 18 }}
              transition={{ duration: 0.2, ease: premiumEase }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-5 sm:mb-6">
                <h3 className="text-base sm:text-lg font-semibold text-sidebar-foreground">
                  {editingId ? "Edit" : "Add"} {sectionMeta[modalType].title}
                </h3>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setIsModalOpen(false)}
                  disabled={isSaving}
                  className="h-9 w-9 text-sidebar-foreground/60 hover:text-sidebar-foreground"
                >
                  <X className="w-5 h-5" />
                </Button>
              </div>

              <div className="space-y-3.5 sm:space-y-4">
              {modalType !== "upi" ? (
                <>
                  <div>
                    <Label className="dashboard-label text-xs sm:text-sm">Bank Name</Label>
                    <Input
                      value={formData.bankName}
                      onChange={(event) =>
                        setFormData({ ...formData, bankName: event.target.value })
                      }
                      placeholder="e.g., HDFC Bank"
                      disabled={isSaving}
                      className="dashboard-field mt-1.5 sm:mt-2 text-sm sm:text-base"
                    />
                  </div>
                  <div>
                    <Label className="dashboard-label text-xs sm:text-sm">
                      Account Number
                    </Label>
                    <Input
                      value={formData.accountNumber}
                      onChange={(event) =>
                        handleAccountNumberChange(event.target.value)
                      }
                      inputMode="numeric"
                      pattern="[0-9]*"
                      placeholder="Enter account number"
                      disabled={isSaving}
                      className="dashboard-field mt-1.5 sm:mt-2 text-sm sm:text-base"
                    />
                  </div>
                  {modalType === "bank" && (
                    <div>
                      <Label className="dashboard-label text-xs sm:text-sm">IFSC Code</Label>
                      <Input
                        value={formData.ifscCode}
                        onChange={(event) =>
                          setFormData({ ...formData, ifscCode: event.target.value })
                        }
                        placeholder="e.g., HDFC0001234"
                        disabled={isSaving}
                        className="dashboard-field mt-1.5 sm:mt-2 text-sm sm:text-base"
                      />
                    </div>
                  )}
                  <div>
                    <Label className="dashboard-label text-xs sm:text-sm">
                      Account Holder Name
                    </Label>
                    <Input
                      value={formData.accountHolder}
                      onChange={(event) =>
                        setFormData({ ...formData, accountHolder: event.target.value })
                      }
                      placeholder="Name as per bank records"
                      disabled={isSaving}
                      className="dashboard-field mt-1.5 sm:mt-2 text-sm sm:text-base"
                    />
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <Label className="dashboard-label text-xs sm:text-sm">UPI ID</Label>
                    <Input
                      value={formData.upiId}
                      onChange={(event) =>
                        setFormData({ ...formData, upiId: event.target.value })
                      }
                      placeholder="e.g., yourname@upi"
                      disabled={isSaving}
                      className="dashboard-field mt-1.5 sm:mt-2 text-sm sm:text-base"
                    />
                  </div>
                  <div>
                    <Label className="dashboard-label text-xs sm:text-sm">
                      Account Holder Name
                    </Label>
                    <Input
                      value={formData.accountHolder}
                      onChange={(event) =>
                        setFormData({ ...formData, accountHolder: event.target.value })
                      }
                      placeholder="Your name"
                      disabled={isSaving}
                      className="dashboard-field mt-1.5 sm:mt-2 text-sm sm:text-base"
                    />
                  </div>
                  <div>
                    <Label className="dashboard-label text-xs sm:text-sm">UPI QR</Label>
                    <label className={`premium-tap mt-1.5 sm:mt-2 flex cursor-pointer items-center gap-2.5 sm:gap-3 rounded-xl sm:rounded-2xl border border-dashed border-sidebar-border bg-sidebar-accent/55 p-2.5 sm:p-3 transition hover:bg-sidebar-accent/75 ${isSaving ? 'opacity-50 pointer-events-none' : ''}`}>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="sr-only"
                        disabled={isSaving}
                        onChange={(event) => handleQrFileChange(event.target.files?.[0])}
                      />
                      <div className="flex h-12 w-12 sm:h-14 sm:w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg sm:rounded-xl bg-white ring-1 ring-sidebar-border dark:bg-white/[0.06]">
                        {qrPreviewUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={qrPreviewUrl}
                            alt="UPI QR preview"
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <QrCode className="h-5 w-5 sm:h-6 sm:w-6 text-sidebar-foreground/55" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs sm:text-sm font-semibold text-sidebar-foreground">
                          Upload QR image
                        </p>
                        <p className="text-[10px] sm:text-xs text-sidebar-foreground/55 mt-0.5">
                          Required for UPI payouts. PNG, JPG, or WebP.
                        </p>
                      </div>
                      <UploadCloud className="ml-auto h-4 w-4 sm:h-5 sm:w-5 shrink-0 text-sidebar-foreground/45" />
                    </label>
                  </div>
                </>
              )}

              {formError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs sm:text-sm font-medium text-rose-700 dark:border-rose-400/20 dark:bg-rose-400/10 dark:text-rose-100 break-words">
                  {formError}
                </div>
              )}

              <div className="flex gap-2.5 sm:gap-3 pt-3 sm:pt-4">
                <Button
                  variant="outline"
                  onClick={() => setIsModalOpen(false)}
                  disabled={isSaving}
                  className="min-h-10 sm:min-h-11 flex-1 rounded-xl text-sm sm:text-base border-sidebar-border text-sidebar-foreground hover:bg-sidebar-accent"
                >
                  Cancel
                </Button>
                <Button
                  onClick={() => void handleSave()}
                  disabled={isSaving}
                  className="min-h-10 sm:min-h-11 flex-1 rounded-xl text-sm sm:text-base bg-sidebar-primary hover:bg-sidebar-primary/90 gap-2 relative"
                >
                  {isSaving ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <>
                      <Check className="w-4 h-4" />
                      <span>Save</span>
                    </>
                  )}
                </Button>
              </div>
              </div>
            </motion.div>
          </div>
        </>
        )}
      </AnimatePresence>

      {/* Success Animation Toast */}
      <AnimatePresence>
        {showSuccessAnimation && (
          <motion.div
            className="fixed top-4 sm:top-6 left-1/2 -translate-x-1/2 z-[60] flex items-center gap-2.5 sm:gap-3 rounded-xl sm:rounded-2xl border border-emerald-200 bg-emerald-50 px-4 sm:px-5 py-3 sm:py-3.5 shadow-2xl dark:border-emerald-400/30 dark:bg-emerald-950/90 mx-3 max-w-[calc(100vw-1.5rem)]"
            initial={{ opacity: 0, y: -20, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.9 }}
            transition={{ duration: 0.3, ease: premiumEase }}
          >
            <motion.div
              className="flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-full bg-emerald-500 shrink-0"
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ delay: 0.1, type: "spring", stiffness: 200, damping: 15 }}
            >
              <Check className="h-4 w-4 sm:h-5 sm:w-5 text-white" strokeWidth={3} />
            </motion.div>
            <p className="text-xs sm:text-sm font-semibold text-emerald-900 dark:text-emerald-50">
              Payment method saved successfully!
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
