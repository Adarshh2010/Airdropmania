"use client";

import { useEffect, useState } from "react";
import { useDashboardUser } from "@/lib/hooks/use-dashboard-user";
import {
  deletePaymentMethod,
  fetchPaymentMethodRaw,
  fetchPaymentMethods,
  insertPaymentMethod,
  setPrimaryPaymentMethod,
  updatePaymentMethod,
  type PaymentMethod,
} from "@/lib/db/payment-methods";
import {
  Plus,
  Building,
  Smartphone,
  Edit2,
  Trash2,
  Star,
  X,
  Check,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function PaymentMethodsPage() {
  const user = useDashboardUser();
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>([]);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!user.id) return;

    let cancelled = false;

    async function load() {
      const methods = await fetchPaymentMethods(user.id);
      if (!cancelled) setPaymentMethods(methods);
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [user.id]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalType, setModalType] = useState<"bank" | "upi">("bank");
  const [editingId, setEditingId] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    bankName: "",
    accountNumber: "",
    ifscCode: "",
    accountHolder: "",
    upiId: "",
  });

  const openAddModal = (type: "bank" | "upi") => {
    setModalType(type);
    setEditingId(null);
    setFormData({
      bankName: "",
      accountNumber: "",
      ifscCode: "",
      accountHolder: "",
      upiId: "",
    });
    setIsModalOpen(true);
  };

  const openEditModal = async (id: string, type: "bank" | "upi") => {
    if (!user.id) return;
    try {
      const row = await fetchPaymentMethodRaw(user.id, id);
      setModalType(type);
      setEditingId(id);
      if (type === "bank") {
        setFormData({
          bankName: row.bank_name ?? "",
          accountNumber: row.account_number ?? "",
          ifscCode: row.ifsc ?? "",
          accountHolder: row.account_holder ?? "",
          upiId: "",
        });
      } else {
        setFormData({
          bankName: "",
          accountNumber: "",
          ifscCode: "",
          accountHolder: row.account_holder ?? "",
          upiId: row.upi_id ?? "",
        });
      }
      setIsModalOpen(true);
    } catch {
      // ignore — list still shows saved methods
    }
  };

  const handleSave = async () => {
    if (!user.id) return;
    setIsSaving(true);

    try {
      if (editingId) {
        const updated =
          modalType === "bank"
            ? await updatePaymentMethod(user.id, editingId, {
                bankName: formData.bankName,
                accountNumber: formData.accountNumber,
                ifscCode: formData.ifscCode,
                accountHolder: formData.accountHolder,
              })
            : await updatePaymentMethod(user.id, editingId, {
                upiId: formData.upiId,
                accountHolder: formData.accountHolder,
              });

        setPaymentMethods((prev) =>
          prev.map((pm) => (pm.id === editingId ? updated : pm)),
        );
      } else {
        const created =
          modalType === "bank"
            ? await insertPaymentMethod(user.id, {
                type: "bank",
                bankName: formData.bankName,
                accountNumber: formData.accountNumber,
                ifscCode: formData.ifscCode,
                accountHolder: formData.accountHolder,
              })
            : await insertPaymentMethod(user.id, {
                type: "upi",
                upiId: formData.upiId,
                accountHolder: formData.accountHolder,
              });

        setPaymentMethods((prev) => [...prev, created]);
      }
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
    const methods = await fetchPaymentMethods(user.id);
    setPaymentMethods(methods);
  };

  const bankAccounts = paymentMethods.filter((pm) => pm.type === "bank");
  const upiAccounts = paymentMethods.filter((pm) => pm.type === "upi");

  return (
    <div className="p-6 lg:p-8">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-2xl lg:text-3xl font-serif font-semibold text-sidebar-foreground">
          Payment Methods
        </h1>
        <p className="text-sidebar-foreground/60 mt-1">
          Manage your bank accounts and UPI IDs for receiving INR
        </p>
      </div>

      {/* Bank Accounts */}
      <div className="mb-8">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-sidebar-foreground flex items-center gap-2">
            <Building className="w-5 h-5" />
            Bank Accounts
          </h2>
          <Button
            onClick={() => openAddModal("bank")}
            size="sm"
            className="bg-sidebar-primary hover:bg-sidebar-primary/90 gap-2"
          >
            <Plus className="w-4 h-4" />
            Add Bank
          </Button>
        </div>

        <div className="space-y-4">
          {bankAccounts.map((account, index) => (
            <div
              key={account.id}
              className="dashboard-card rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center gap-4"
            >
              <div className="w-12 h-12 rounded-xl bg-sidebar-accent flex items-center justify-center flex-shrink-0">
                <Building className="w-6 h-6 text-sidebar-foreground/60" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <h3 className="font-medium text-sidebar-foreground">
                    {"bankName" in account && account.bankName}
                  </h3>
                  {account.primary && (
                    <span className="text-xs px-2 py-0.5 rounded-full bg-sidebar-primary/20 text-sidebar-primary flex items-center gap-1">
                      <Star className="w-3 h-3" />
                      Primary
                    </span>
                  )}
                </div>
                <p className="text-sm text-sidebar-foreground/60 mt-1">
                  {"accountNumber" in account && account.accountNumber} •{" "}
                  {"ifscCode" in account && account.ifscCode}
                </p>
                <p className="text-sm text-sidebar-foreground/60">
                  {"accountHolder" in account && account.accountHolder}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {!account.primary && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleSetPrimary(account.id)}
                    className="text-sidebar-foreground/60 hover:text-sidebar-foreground hover:bg-sidebar-accent"
                  >
                    Set Primary
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => void openEditModal(account.id, "bank")}
                  className="text-sidebar-foreground/60 hover:text-sidebar-foreground hover:bg-sidebar-accent"
                >
                  <Edit2 className="w-4 h-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => handleDelete(account.id)}
                  className="text-red-600 hover:text-red-700 hover:bg-red-50"
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
            </div>
          ))}

          {bankAccounts.length === 0 && (
            <div className="text-center py-8 dashboard-card rounded-2xl">
              <Building className="w-12 h-12 mx-auto text-sidebar-foreground/30 mb-3" />
              <p className="text-sidebar-foreground/60">
                No bank accounts added yet
              </p>
            </div>
          )}
        </div>
      </div>

      {/* UPI Accounts */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-sidebar-foreground flex items-center gap-2">
            <Smartphone className="w-5 h-5" />
            UPI IDs
          </h2>
          <Button
            onClick={() => openAddModal("upi")}
            size="sm"
            className="bg-sidebar-primary hover:bg-sidebar-primary/90 gap-2"
          >
            <Plus className="w-4 h-4" />
            Add UPI
          </Button>
        </div>

        <div className="space-y-4">
          {upiAccounts.map((account, index) => (
            <div
              key={account.id}
              className="dashboard-card rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center gap-4"
            >
              <div className="w-12 h-12 rounded-xl bg-sidebar-accent flex items-center justify-center flex-shrink-0">
                <Smartphone className="w-6 h-6 text-sidebar-foreground/60" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <h3 className="font-medium text-sidebar-foreground">
                    {"upiId" in account && account.upiId}
                  </h3>
                  {account.primary && (
                    <span className="text-xs px-2 py-0.5 rounded-full bg-sidebar-primary/20 text-sidebar-primary flex items-center gap-1">
                      <Star className="w-3 h-3" />
                      Primary
                    </span>
                  )}
                </div>
                <p className="text-sm text-sidebar-foreground/60 mt-1">
                  {"accountHolder" in account && account.accountHolder}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {!account.primary && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleSetPrimary(account.id)}
                    className="text-sidebar-foreground/60 hover:text-sidebar-foreground hover:bg-sidebar-accent"
                  >
                    Set Primary
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => void openEditModal(account.id, "upi")}
                  className="text-sidebar-foreground/60 hover:text-sidebar-foreground hover:bg-sidebar-accent"
                >
                  <Edit2 className="w-4 h-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => handleDelete(account.id)}
                  className="text-red-600 hover:text-red-700 hover:bg-red-50"
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
            </div>
          ))}

          {upiAccounts.length === 0 && (
            <div className="text-center py-8 dashboard-card rounded-2xl">
              <Smartphone className="w-12 h-12 mx-auto text-sidebar-foreground/30 mb-3" />
              <p className="text-sidebar-foreground/60">No UPI IDs added yet</p>
            </div>
          )}
        </div>
      </div>

      {/* Modal */}
      {isModalOpen && (
          <>
            <div
              onClick={() => setIsModalOpen(false)}
              className="fixed inset-0 z-50 bg-black/50"
            />
            <div
              className="fixed inset-x-4 top-1/2 -translate-y-1/2 z-50 max-w-md mx-auto bg-sidebar rounded-2xl border border-sidebar-border p-6"
            >
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-lg font-semibold text-sidebar-foreground">
                  {editingId ? "Edit" : "Add"}{" "}
                  {modalType === "bank" ? "Bank Account" : "UPI ID"}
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
                {modalType === "bank" ? (
                  <>
                    <div>
                      <Label className="text-sidebar-foreground">Bank Name</Label>
                      <Input
                        value={formData.bankName}
                        onChange={(e) =>
                          setFormData({ ...formData, bankName: e.target.value })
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
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            accountNumber: e.target.value,
                          })
                        }
                        placeholder="Enter account number"
                        className="mt-2 bg-sidebar-accent border-sidebar-border text-sidebar-foreground"
                      />
                    </div>
                    <div>
                      <Label className="text-sidebar-foreground">IFSC Code</Label>
                      <Input
                        value={formData.ifscCode}
                        onChange={(e) =>
                          setFormData({ ...formData, ifscCode: e.target.value })
                        }
                        placeholder="e.g., HDFC0001234"
                        className="mt-2 bg-sidebar-accent border-sidebar-border text-sidebar-foreground"
                      />
                    </div>
                    <div>
                      <Label className="text-sidebar-foreground">
                        Account Holder Name
                      </Label>
                      <Input
                        value={formData.accountHolder}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            accountHolder: e.target.value,
                          })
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
                        onChange={(e) =>
                          setFormData({ ...formData, upiId: e.target.value })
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
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            accountHolder: e.target.value,
                          })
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
                    onClick={handleSave}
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
