"use client";

import { useEffect, useState } from "react";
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
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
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
      name: user.name,
      email: user.email,
      phone: user.phone,
    });
  }, [user.loading, user.name, user.email, user.phone]);

  const handleSave = async () => {
    if (!user.id) return;
    setIsSaving(true);
    try {
      await updateProfile(user.id, {
        full_name: formData.name,
        phone: formData.phone,
      });
      await createClient().auth.updateUser({
        data: { full_name: formData.name, phone: formData.phone },
      });
      await user.refresh();
      setIsEditing(false);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="p-6 lg:p-8 max-w-4xl">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-2xl lg:text-3xl font-serif font-semibold text-sidebar-foreground">
          Profile Settings
        </h1>
        <p className="text-sidebar-foreground/60 mt-1">
          Manage your account information and preferences
        </p>
      </div>

      {/* Profile Info */}
      <div
        className="dashboard-card rounded-2xl p-6 mb-6"
      >
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-lg font-semibold text-sidebar-foreground flex items-center gap-2">
            <User className="w-5 h-5" />
            Personal Information
          </h2>
          {!isEditing && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsEditing(true)}
              className="border-sidebar-border text-sidebar-foreground hover:bg-sidebar-accent"
            >
              Edit Profile
            </Button>
          )}
        </div>

        <div className="flex items-center gap-6 mb-6">
          <div className="w-20 h-20 rounded-full bg-sidebar-primary/20 flex items-center justify-center">
            <span className="text-2xl font-semibold text-sidebar-primary">
              {user.initials || getInitials(formData.name, formData.email)}
            </span>
          </div>
          <div>
            <h3 className="text-xl font-semibold text-sidebar-foreground">
              {formData.name || "—"}
            </h3>
            <p className="text-sidebar-foreground/60">
              {formatMemberSince(user.profile?.created_at)}
            </p>
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-6">
          <div>
            <Label className="text-sidebar-foreground/60 text-sm">
              Full Name
            </Label>
            {isEditing ? (
              <Input
                value={formData.name}
                onChange={(e) =>
                  setFormData({ ...formData, name: e.target.value })
                }
                className="mt-2 bg-white border-sidebar-border text-sidebar-foreground"
              />
            ) : (
              <p className="mt-2 text-sidebar-foreground flex items-center gap-2">
                <User className="w-4 h-4 text-sidebar-foreground/40" />
                {formData.name}
              </p>
            )}
          </div>

          <div>
            <Label className="text-sidebar-foreground/60 text-sm">
              Email Address
            </Label>
            {isEditing ? (
              <Input
                type="email"
                value={formData.email}
                readOnly
                className="mt-2 bg-white border-sidebar-border text-sidebar-foreground"
              />
            ) : (
              <p className="mt-2 text-sidebar-foreground flex items-center gap-2">
                <Mail className="w-4 h-4 text-sidebar-foreground/40" />
                {formData.email}
              </p>
            )}
          </div>

          <div>
            <Label className="text-sidebar-foreground/60 text-sm">
              Phone Number
            </Label>
            {isEditing ? (
              <Input
                type="tel"
                value={formData.phone}
                onChange={(e) =>
                  setFormData({ ...formData, phone: e.target.value })
                }
                className="mt-2 bg-white border-sidebar-border text-sidebar-foreground"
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
              className="border-sidebar-border text-sidebar-foreground hover:bg-sidebar-accent"
            >
              Cancel
            </Button>
            <Button
              onClick={handleSave}
              disabled={isSaving}
              className="bg-sidebar-primary hover:bg-sidebar-primary/90 gap-2"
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
      </div>

      {user.id && (
        <KycVerificationSection userId={user.id} />
      )}

      {/* Notifications */}
      <div
        className="dashboard-card rounded-2xl p-6 mb-6"
      >
        <h2 className="text-lg font-semibold text-sidebar-foreground flex items-center gap-2 mb-6">
          <Bell className="w-5 h-5" />
          Notification Preferences
        </h2>

        <div className="space-y-4">
          <div className="flex items-center justify-between p-4 rounded-xl bg-sidebar-accent">
            <div>
              <p className="font-medium text-sidebar-foreground">
                Order Updates
              </p>
              <p className="text-sm text-sidebar-foreground/60">
                Receive notifications about your orders
              </p>
            </div>
            <Switch
              checked={notifications.orderUpdates}
              onCheckedChange={(checked) =>
                setNotifications({ ...notifications, orderUpdates: checked })
              }
            />
          </div>

          <div className="flex items-center justify-between p-4 rounded-xl bg-sidebar-accent">
            <div>
              <p className="font-medium text-sidebar-foreground">
                Promotional Updates
              </p>
              <p className="text-sm text-sidebar-foreground/60">
                Receive news about special offers
              </p>
            </div>
            <Switch
              checked={notifications.promotions}
              onCheckedChange={(checked) =>
                setNotifications({ ...notifications, promotions: checked })
              }
            />
          </div>

          <div className="flex items-center justify-between p-4 rounded-xl bg-sidebar-accent">
            <div>
              <p className="font-medium text-sidebar-foreground">
                Security Alerts
              </p>
              <p className="text-sm text-sidebar-foreground/60">
                Get notified about security events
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
      </div>

      {/* Security */}
      <div
        className="dashboard-card rounded-2xl p-6"
      >
        <h2 className="text-lg font-semibold text-sidebar-foreground flex items-center gap-2 mb-6">
          <Lock className="w-5 h-5" />
          Security
        </h2>

        <div className="space-y-4">
          <div className="flex items-center justify-between p-4 rounded-xl bg-sidebar-accent">
            <div>
              <p className="font-medium text-sidebar-foreground">
                Change Password
              </p>
              <p className="text-sm text-sidebar-foreground/60">
                Update your account password
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              className="border-sidebar-border text-sidebar-foreground hover:bg-sidebar-accent"
            >
              Change
            </Button>
          </div>

        </div>
      </div>
    </div>
  );
}
