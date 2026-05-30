"use client";

import { useEffect, useState } from "react";
import {
  BadgeIndianRupee,
  Building,
  Check,
  Edit2,
  Plus,
  Smartphone,
  Star,
  Trash2,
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
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type ModalType = "cdm" | "upi" | "bank";

const sectionMeta = {
  cdm: {
    title: "CDM Cash Deposit",
    addLabel: "Add CDM",
    empty: "No CDM details added yet",
    icon: BadgeIndianRupee,
  },
  upi: {
    title: "UPI IDs",
    addLabel: "Add UPI",
    empty: "No UPI IDs added yet",
    icon: Smartphone,
  },
  bank: {
    title: "Bank Accounts",
    addLabel: "Add Bank",
    empty: "No bank accounts added yet",
    icon: Building,
  },
} as const;

export default function PaymentMethodsPage() {
  const user = useDashboardUser();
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
  });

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

  const resetForm = () => {
    setFormData({
      bankName: "",
      accountNumber: "",
      ifscCode: "",
      accountHolder: "",
      upiId: "",
    });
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
    });
    setIsModalOpen(true);
  };

  const reloadMethods = async () => {
    if (!user.id) return;
    setPaymentMethods(await fetchPaymentMethods(user.id));
  };

  const handleSave = async () => {
    if (!user.id) return;
    setIsSaving(true);
    try {
      const saved = editingId
        ? await updatePaymentMethod(user.id, editingId, {
            bankName: modalType === "upi" ? undefined : formData.bankName,
            accountNumber: modalType === "upi" ? undefined : formData.accountNumber,
            ifscCode: modalType === "bank" ? formData.ifscCode : modalType === "cdm" ? "" : undefined,
            upiId: modalType === "upi" ? formData.upiId : undefined,
            accountHolder: formData.accountHolder,
          })
        : modalType === "upi"
          ? await insertPaymentMethod(user.id, {
              type: "upi",
              upiId: formData.upiId,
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
      <div
        key={method.id}
        className="dashboard-card rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center gap-4"
      >
        <div className="w-12 h-12 rounded-xl bg-sidebar-accent flex items-center justify-center flex-shrink-0">
          <Icon className="w-6 h-6 text-sidebar-foreground/60" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <h3 className="font-medium text-sidebar-foreground truncate">{title}</h3>
            {method.primary && (
              <span className="text-xs px-2 py-0.5 rounded-full bg-sidebar-primary/20 text-sidebar-primary flex items-center gap-1">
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
              className="text-sidebar-foreground/60 hover:text-sidebar-foreground hover:bg-sidebar-accent"
            >
              Set Primary
            </Button>
          )}
          <Button
            variant="ghost"
            size="icon"
            onClick={() => void openEditModal(method.id, type)}
            className="text-sidebar-foreground/60 hover:text-sidebar-foreground hover:bg-sidebar-accent"
          >
            <Edit2 className="w-4 h-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => void handleDelete(method.id)}
            className="text-red-600 hover:text-red-700 hover:bg-red-50"
          >
            <Trash2 className="w-4 h-4" />
          </Button>
        </div>
      </div>
    );
  };

  const renderSection = (type: ModalType, methods: PaymentMethod[]) => {
    const Icon = sectionMeta[type].icon;
    return (
      <div className="mb-8">
        <div className="flex items-center justify-between mb-4 gap-3">
          <h2 className="text-lg font-semibold text-sidebar-foreground flex items-center gap-2">
            <Icon className="w-5 h-5" />
            {sectionMeta[type].title}
          </h2>
          <Button
            onClick={() => openAddModal(type)}
            size="sm"
            className="bg-sidebar-primary hover:bg-sidebar-primary/90 gap-2"
          >
            <Plus className="w-4 h-4" />
            {sectionMeta[type].addLabel}
          </Button>
        </div>
        <div className="space-y-4">
          {methods.map((method) => renderMethodCard(method, type))}
          {methods.length === 0 && (
            <div className="text-center py-8 dashboard-card rounded-2xl">
              <Icon className="w-12 h-12 mx-auto text-sidebar-foreground/30 mb-3" />
              <p className="text-sidebar-foreground/60">{sectionMeta[type].empty}</p>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="p-6 lg:p-8">
      <div className="mb-8">
        <h1 className="text-2xl lg:text-3xl font-serif font-semibold text-sidebar-foreground">
          Payment Methods
        </h1>
        <p className="text-sidebar-foreground/60 mt-1">
          Manage CDM, UPI, and bank payout details for receiving INR.
        </p>
      </div>

      {renderSection("cdm", cdmAccounts)}
      {renderSection("upi", upiAccounts)}
      {renderSection("bank", bankAccounts)}

      {isModalOpen && (
        <>
          <div
            onClick={() => setIsModalOpen(false)}
            className="fixed inset-0 z-50 bg-black/50"
          />
          <div className="fixed inset-x-4 top-1/2 z-50 max-w-md mx-auto -translate-y-1/2 rounded-2xl border border-sidebar-border bg-sidebar p-6">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-semibold text-sidebar-foreground">
                {editingId ? "Edit" : "Add"} {sectionMeta[modalType].title}
              </h3>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setIsModalOpen(false)}
                className="text-sidebar-foreground/60 hover:text-sidebar-foreground"
              >
                <X className="w-5 h-5" />
              </Button>
            </div>

            <div className="space-y-4">
              {modalType !== "upi" ? (
                <>
                  <div>
                    <Label className="text-sidebar-foreground">Bank Name</Label>
                    <Input
                      value={formData.bankName}
                      onChange={(event) =>
                        setFormData({ ...formData, bankName: event.target.value })
                      }
                      placeholder="e.g., HDFC Bank"
                      className="mt-2 bg-sidebar-accent border-sidebar-border text-sidebar-foreground"
                    />
                  </div>
                  <div>
                    <Label className="text-sidebar-foreground">
                      Account Number
                    </Label>
                    <Input
                      value={formData.accountNumber}
                      onChange={(event) =>
                        setFormData({ ...formData, accountNumber: event.target.value })
                      }
                      placeholder="Enter account number"
                      className="mt-2 bg-sidebar-accent border-sidebar-border text-sidebar-foreground"
                    />
                  </div>
                  {modalType === "bank" && (
                    <div>
                      <Label className="text-sidebar-foreground">IFSC Code</Label>
                      <Input
                        value={formData.ifscCode}
                        onChange={(event) =>
                          setFormData({ ...formData, ifscCode: event.target.value })
                        }
                        placeholder="e.g., HDFC0001234"
                        className="mt-2 bg-sidebar-accent border-sidebar-border text-sidebar-foreground"
                      />
                    </div>
                  )}
                  <div>
                    <Label className="text-sidebar-foreground">
                      Account Holder Name
                    </Label>
                    <Input
                      value={formData.accountHolder}
                      onChange={(event) =>
                        setFormData({ ...formData, accountHolder: event.target.value })
                      }
                      placeholder="Name as per bank records"
                      className="mt-2 bg-sidebar-accent border-sidebar-border text-sidebar-foreground"
                    />
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <Label className="text-sidebar-foreground">UPI ID</Label>
                    <Input
                      value={formData.upiId}
                      onChange={(event) =>
                        setFormData({ ...formData, upiId: event.target.value })
                      }
                      placeholder="e.g., yourname@upi"
                      className="mt-2 bg-sidebar-accent border-sidebar-border text-sidebar-foreground"
                    />
                  </div>
                  <div>
                    <Label className="text-sidebar-foreground">
                      Account Holder Name
                    </Label>
                    <Input
                      value={formData.accountHolder}
                      onChange={(event) =>
                        setFormData({ ...formData, accountHolder: event.target.value })
                      }
                      placeholder="Your name"
                      className="mt-2 bg-sidebar-accent border-sidebar-border text-sidebar-foreground"
                    />
                  </div>
                </>
              )}

              <div className="flex gap-3 pt-4">
                <Button
                  variant="outline"
                  onClick={() => setIsModalOpen(false)}
                  className="flex-1 border-sidebar-border text-sidebar-foreground hover:bg-sidebar-accent"
                >
                  Cancel
                </Button>
                <Button
                  onClick={() => void handleSave()}
                  disabled={isSaving}
                  className="flex-1 bg-sidebar-primary hover:bg-sidebar-primary/90 gap-2"
                >
                  <Check className="w-4 h-4" />
                  {isSaving ? "Saving..." : "Save"}
                </Button>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
