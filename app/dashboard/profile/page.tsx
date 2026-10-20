"use client";

import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { useDashboardUser } from "@/lib/hooks/use-dashboard-user";
import { createClient } from "@/lib/supabase/client";
import { updateProfile } from "@/lib/db/profiles";
import { getInitials } from "@/lib/db/format";
import {
  User,
  Mail,
  Phone,
  Bell,
  Lock,
  Check,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { KycVerificationSection } from "@/components/kyc/kyc-verification-section";
import { DashboardAlert } from "@/components/dashboard/premium-states";

function formatMemberSince(iso?: string) {
  if (!iso) return "Member";
  const date = new Date(iso);
  return `Member since ${date.toLocaleString("en-US", { month: "short", year: "numeric" })}`;
}

function maskPhone(phone: string) {
  const trimmed = phone.trim();
  if (!trimmed) return "—";
  const match = trimmed.match(/^(\+\d{1,3})\s*(.*)$/);
  const code = match?.[1] ?? "";
  const digits = (match?.[2] ?? trimmed).replace(/\D/g, "");
  if (digits.length <= 4) return `${code} ••••`;
  return `${code || "+91"} •••• •• ${digits.slice(-4)}`;
}

export default function ProfilePage() {
  const user = useDashboardUser();
  const prefersReducedMotion = useReducedMotion();
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [formData, setFormData] = useState({
    displayName: "",
    fullName: "",
    email: "",
    phone: "",
  });

  const [notifications, setNotifications] = useState({
    orderUpdates: true,
    promotions: false,
    security: true,
  });

  useEffect(() => {
    if (user.loading) return;
    setFormData({
      displayName: user.profile?.display_name ?? "",
      fullName: user.profile?.full_name ?? "",
      email: user.email,
      phone: user.phone,
    });
  }, [user.loading, user.profile, user.email, user.phone]);

  const handleSave = async () => {
    if (!user.id) return;
    setIsSaving(true);
    try {
      await updateProfile(user.id, {
        display_name: formData.displayName.trim() || null,
        full_name: formData.fullName.trim(),
        phone: formData.phone,
      });
      await createClient().auth.updateUser({
        data: { full_name: formData.fullName.trim(), phone: formData.phone },
      });
      await user.refresh();
      setIsEditing(false);
      setSaved(true);
      window.setTimeout(() => setSaved(false), 2200);
    } finally {
      setIsSaving(false);
    }
  };
  const reveal = prefersReducedMotion
    ? {}
    : {
        initial: { opacity: 0, y: 14 },
        animate: { opacity: 1, y: 0 },
        transition: { duration: 0.24 },
      };

  return (
    <div className="dashboard-page">
      <div className="dashboard-page-inner">
        <motion.div {...reveal} className="dashboard-page-header">
          <div className="min-w-0">
            <h1 className="dashboard-page-title">Profile</h1>
            <p className="dashboard-page-subtitle">
              Identity, contact, and security settings.
            </p>
          </div>
        </motion.div>

      {/* Profile Info */}
      <motion.div
        {...reveal}
        className="dashboard-card rounded-[1.5rem] p-5 sm:p-6 mb-6"
      >
        {saved && (
          <div className="mb-5">
            <DashboardAlert tone="success" title="Profile updated" />
          </div>
        )}
        <div className="flex items-center justify-between gap-3 mb-5 sm:mb-6">
          <h2 className="dashboard-section-title">
            <User className="w-5 h-5" />
            Identity details
          </h2>
          {!isEditing && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsEditing(true)}
              className="min-h-11 rounded-xl border-sidebar-border text-sidebar-foreground hover:bg-sidebar-accent"
            >
              Edit
            </Button>
          )}
        </div>

        <div className="mb-6 flex items-center gap-4 sm:gap-6">
          <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-sidebar-accent shadow-[0_18px_42px_-34px_rgba(18,25,32,0.42)] ring-1 ring-sidebar-border">
            <span className="text-2xl font-semibold text-sidebar-primary">
              {user.initials ||
                getInitials(
                  formData.displayName || formData.fullName,
                  formData.email,
                )}
            </span>
          </div>
          <div>
            <h3 className="text-xl font-semibold text-sidebar-foreground">
              {formData.displayName || formData.fullName || "—"}
            </h3>
            <p className="text-sidebar-foreground/60">
              {formatMemberSince(user.profile?.created_at)}
            </p>
          </div>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 sm:gap-6">
          <div>
            <Label className="dashboard-label">
              Display Name
            </Label>
            {isEditing ? (
              <Input
                value={formData.displayName}
                maxLength={120}
                onChange={(e) =>
                  setFormData({ ...formData, displayName: e.target.value })
                }
                className="dashboard-field mt-2"
              />
            ) : (
              <p className="mt-2 text-sidebar-foreground flex items-center gap-2">
                <User className="w-4 h-4 text-sidebar-foreground/40" />
                {formData.displayName || "Uses full name"}
              </p>
            )}
          </div>

          <div>
            <Label className="dashboard-label">
              Full Name
            </Label>
            {isEditing ? (
              <Input
                value={formData.fullName}
                maxLength={120}
                onChange={(e) =>
                  setFormData({ ...formData, fullName: e.target.value })
                }
                className="dashboard-field mt-2"
              />
            ) : (
              <p className="mt-2 text-sidebar-foreground flex items-center gap-2">
                <User className="w-4 h-4 text-sidebar-foreground/40" />
                {formData.fullName || "—"}
              </p>
            )}
          </div>

          <div>
            <Label className="dashboard-label">
              Email Address
            </Label>
            {isEditing ? (
              <Input
                type="email"
                value={formData.email}
                readOnly
                className="dashboard-field mt-2"
              />
            ) : (
              <p className="mt-2 text-sidebar-foreground flex items-center gap-2">
                <Mail className="w-4 h-4 text-sidebar-foreground/40" />
                {formData.email}
              </p>
            )}
          </div>

          <div>
            <Label className="dashboard-label">
              Verified phone
            </Label>
            {isEditing ? (
              <Input
                type="tel"
                value={formData.phone}
                onChange={(e) =>
                  setFormData({ ...formData, phone: e.target.value })
                }
                className="dashboard-field mt-2"
              />
            ) : (
              <p className="mt-2 text-sidebar-foreground flex items-center gap-2">
                <Phone className="w-4 h-4 text-sidebar-foreground/40" />
                {maskPhone(formData.phone)}
              </p>
            )}
          </div>
        </div>

        {isEditing && (
          <div className="flex gap-3 mt-6">
            <Button
              variant="outline"
              onClick={() => setIsEditing(false)}
              className="min-h-11 rounded-xl border-sidebar-border text-sidebar-foreground hover:bg-sidebar-accent"
            >
              Cancel
            </Button>
            <Button
              onClick={handleSave}
              disabled={isSaving}
              className="min-h-11 rounded-xl bg-sidebar-primary hover:bg-sidebar-primary/90 gap-2"
            >
              {isSaving ? (
                <div className="w-4 h-4 border-2 border-sidebar-primary-foreground/30 border-t-sidebar-primary-foreground rounded-full animate-spin" />
              ) : (
                <>
                  <Check className="w-4 h-4" />
                  Save Changes
                </>
              )}
            </Button>
          </div>
        )}
      </motion.div>

      {user.id && (
        <KycVerificationSection userId={user.id} />
      )}

      {/* Notifications */}
      <motion.div
        {...reveal}
        className="dashboard-card rounded-[1.5rem] p-5 sm:p-6 mb-6"
      >
        <h2 className="dashboard-section-title mb-5 sm:mb-6">
          <Bell className="w-5 h-5" />
          Notifications
        </h2>

        <div className="space-y-3 sm:space-y-4">
          <div className="premium-row flex items-center justify-between gap-4 rounded-2xl border border-sidebar-border bg-sidebar-accent p-4">
            <div>
              <p className="font-medium text-sidebar-foreground">
                Order updates
              </p>
              <p className="text-sm text-sidebar-foreground/60">
                    Wallet credits, reviews, and payout status.
              </p>
            </div>
            <Switch
              checked={notifications.orderUpdates}
              onCheckedChange={(checked) =>
                setNotifications({ ...notifications, orderUpdates: checked })
              }
            />
          </div>

          <div className="premium-row flex items-center justify-between gap-4 rounded-2xl border border-sidebar-border bg-sidebar-accent p-4">
            <div>
              <p className="font-medium text-sidebar-foreground">
                    Product updates
              </p>
              <p className="text-sm text-sidebar-foreground/60">
                    Important platform announcements.
              </p>
            </div>
            <Switch
              checked={notifications.promotions}
              onCheckedChange={(checked) =>
                setNotifications({ ...notifications, promotions: checked })
              }
            />
          </div>

          <div className="premium-row flex items-center justify-between gap-4 rounded-2xl border border-sidebar-border bg-sidebar-accent p-4">
            <div>
              <p className="font-medium text-sidebar-foreground">
                Security alerts
              </p>
              <p className="text-sm text-sidebar-foreground/60">
                    Login and account-change notices.
              </p>
            </div>
            <Switch
              checked={notifications.security}
              onCheckedChange={(checked) =>
                setNotifications({ ...notifications, security: checked })
              }
            />
          </div>
        </div>
      </motion.div>

      {/* Security */}
      <motion.div
        {...reveal}
        className="dashboard-card rounded-[1.5rem] p-5 sm:p-6"
      >
        <h2 className="dashboard-section-title mb-5 sm:mb-6">
          <Lock className="w-5 h-5" />
          Security
        </h2>

        <div className="space-y-4">
          <div className="premium-row flex items-center justify-between gap-4 rounded-2xl border border-sidebar-border bg-sidebar-accent p-4">
            <div>
              <p className="font-medium text-sidebar-foreground">
              Change password
              </p>
              <p className="text-sm text-sidebar-foreground/60">
              Keep account access secure.
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              className="min-h-11 rounded-xl border-sidebar-border text-sidebar-foreground hover:bg-sidebar-accent"
            >
              Change
            </Button>
          </div>

        </div>
      </motion.div>
      </div>
    </div>
  );
}
