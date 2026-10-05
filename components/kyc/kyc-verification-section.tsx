"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AlertCircle, Fingerprint, Shield, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  fetchKycProfile,
  KYC_UNVERIFIED_DAILY_INR_LIMIT,
  KYC_VERIFIED_DAILY_INR_LIMIT,
  submitKycDocument,
  type KycProfile,
} from "@/lib/db/kyc";
import { uploadKycDocument } from "@/lib/db/storage";
import type { KycStatus } from "@/lib/db/types";

type Props = {
  userId: string;
  compact?: boolean;
  onStatusChange?: (status: KycStatus) => void;
};

export function KycVerificationSection({
  userId,
  compact = false,
  onStatusChange,
}: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [kyc, setKyc] = useState<KycProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!userId) return;
    setLoading(true);
    try {
      const row = await fetchKycProfile(userId);
      setKyc(row);
      if (row?.kyc_status) onStatusChange?.(row.kyc_status);
    } catch {
      setKyc({ kyc_status: "none" } as KycProfile);
    } finally {
      setLoading(false);
    }
  }, [userId, onStatusChange]);

  useEffect(() => {
    load();
  }, [load]);

  const status: KycStatus = kyc?.kyc_status ?? "none";

  const handleFile = async (file: File | null) => {
    if (!file || !userId) return;
    setError(null);
    setSuccess(null);
    setUploading(true);
    try {
      const url = await uploadKycDocument(userId, file);
      const updated = await submitKycDocument(userId, url);
      void fetch("/api/notifications/telegram", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "kyc_submitted",
          status: "KYC submitted for review",
        }),
      });
      setKyc(updated);
      onStatusChange?.(updated.kyc_status ?? "pending");
      setSuccess(
        "ID proof submitted. We will review it shortly — you will be notified once approved.",
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not upload document. Try again or use JPG/PNG/PDF under 5MB.",
      );
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const openPicker = () => fileRef.current?.click();

  if (loading) {
    return (
      <div className={compact ? "h-12" : "h-24 flex items-center justify-center"}>
        <div className="w-5 h-5 border-2 border-sidebar-primary/30 border-t-sidebar-primary rounded-full animate-spin" />
      </div>
    );
  }

  if (status === "approved") {
    if (compact) return null;

    return (
      <div className="dashboard-card rounded-2xl p-6 mb-6">
        <h2 className="text-lg font-semibold text-sidebar-foreground flex items-center gap-2 mb-6">
          <Shield className="w-5 h-5" />
          KYC Verification
        </h2>
        <div className="flex items-center gap-4 p-4 rounded-xl bg-emerald-50 border border-emerald-100">
          <Fingerprint className="w-6 h-6 text-emerald-600 flex-shrink-0" />
          <div className="flex-1">
            <p className="font-medium text-sidebar-foreground">KYC Completed</p>
            <p className="text-sm text-sidebar-foreground/60 mt-0.5">
              Your identity is verified. You can transact above ₹1,00,000 per day.
            </p>
          </div>
        </div>
        <div className="mt-6 grid sm:grid-cols-3 gap-4">
          <LimitCard label="Daily limit" value={`₹${(KYC_VERIFIED_DAILY_INR_LIMIT / 100000).toFixed(0)}L+`} />
          <LimitCard label="Status" value="Completed" valueClass="text-emerald-600" />
          <LimitCard
            label="Verified on"
            value={
              kyc?.kyc_reviewed_at
                ? new Date(kyc.kyc_reviewed_at).toLocaleDateString("en-IN")
                : "—"
            }
          />
        </div>
      </div>
    );
  }

  const bannerTone =
    status === "pending"
      ? "bg-blue-50 border-blue-100"
      : status === "rejected"
        ? "bg-red-50 border-red-100"
        : "bg-amber-50 border-amber-100";

  const iconColor =
    status === "pending"
      ? "text-blue-600"
      : status === "rejected"
        ? "text-red-600"
        : "text-amber-600";

  const title =
    status === "pending"
      ? "KYC under review"
      : status === "rejected"
        ? "KYC rejected"
        : "Upload Indian government ID";

  const description =
    status === "pending"
      ? "Your ID proof was submitted. Our team will verify it within 24–48 hours."
      : status === "rejected"
        ? kyc?.kyc_rejection_reason ||
          "Please upload a clear photo of your Aadhaar, PAN, or other valid Indian government ID."
        : "Upload Aadhaar, PAN, or passport to unlock transactions above ₹1,00,000 per day.";

  const canUpload = status === "none" || status === "rejected";

  const uploadButton = canUpload ? (
    <Button
      type="button"
      variant={compact ? "outline" : "default"}
      size={compact ? "sm" : "default"}
      disabled={uploading}
      onClick={openPicker}
      className={
        compact
          ? "border-sidebar-border text-sidebar-foreground hover:bg-sidebar-accent shrink-0"
          : "bg-sidebar-primary hover:bg-sidebar-primary/90 gap-2 shrink-0"
      }
    >
      {uploading ? (
        <div className="w-4 h-4 border-2 border-sidebar-primary-foreground/30 border-t-sidebar-primary-foreground rounded-full animate-spin" />
      ) : (
        <>
          {!compact && <Upload className="w-4 h-4" />}
          Verify Now
        </>
      )}
    </Button>
  ) : null;

  if (compact) {
    return (
      <>
        <input
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,application/pdf"
          className="hidden"
          onChange={(e) => void handleFile(e.target.files?.[0] ?? null)}
        />
        <div className="dashboard-card rounded-2xl p-4 mb-8 flex flex-col sm:flex-row sm:items-center gap-4">
          <div className="w-10 h-10 rounded-xl bg-sidebar-primary/20 flex items-center justify-center flex-shrink-0">
            <AlertCircle className="w-5 h-5 text-sidebar-primary" />
          </div>
          <div className="flex-1">
            <p className="text-sm font-medium text-sidebar-foreground">
              {status === "pending"
                ? "KYC verification in progress"
                : "Complete your KYC verification"}
            </p>
            <p className="text-xs text-sidebar-foreground/60 mt-0.5">{description}</p>
            {error && <p className="text-xs text-red-600 mt-1">{error}</p>}
            {success && <p className="text-xs text-emerald-700 mt-1">{success}</p>}
          </div>
          {uploadButton}
        </div>
      </>
    );
  }

  return (
    <div className="dashboard-card rounded-2xl p-6 mb-6">
      <input
        ref={fileRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,application/pdf"
        className="hidden"
        onChange={(e) => void handleFile(e.target.files?.[0] ?? null)}
      />

      <h2 className="text-lg font-semibold text-sidebar-foreground flex items-center gap-2 mb-6">
        <Shield className="w-5 h-5" />
        KYC Verification
      </h2>

      <div className={`flex flex-col sm:flex-row sm:items-center gap-4 p-4 rounded-xl border ${bannerTone}`}>
        <AlertCircle className={`w-6 h-6 flex-shrink-0 ${iconColor}`} />
        <div className="flex-1">
          <p className="font-medium text-sidebar-foreground">{title}</p>
          <p className="text-sm text-sidebar-foreground/60 mt-0.5">{description}</p>
          {error && <p className="text-sm text-red-600 mt-2">{error}</p>}
          {success && <p className="text-sm text-emerald-700 mt-2">{success}</p>}
        </div>
        {uploadButton}
      </div>

      <div className="mt-6 grid sm:grid-cols-3 gap-4">
        <LimitCard
          label="Current limit"
          value={`₹${KYC_UNVERIFIED_DAILY_INR_LIMIT.toLocaleString("en-IN")}/day`}
        />
        <LimitCard
          label="After KYC"
          value={`₹${(KYC_VERIFIED_DAILY_INR_LIMIT / 100000).toFixed(0)}L+/day`}
          valueClass="text-sidebar-primary"
        />
        <LimitCard
          label="Status"
          value={
            status === "pending"
              ? "Pending"
              : status === "rejected"
                ? "Rejected"
                : "Not verified"
          }
          valueClass={
            status === "pending"
              ? "text-blue-600"
              : status === "rejected"
                ? "text-red-600"
                : "text-amber-600"
          }
        />
      </div>
    </div>
  );
}

function LimitCard({
  label,
  value,
  valueClass = "text-sidebar-foreground",
}: {
  label: string;
  value: string;
  valueClass?: string;
}) {
  return (
    <div className="p-4 rounded-xl bg-sidebar-accent">
      <p className="text-sm text-sidebar-foreground/60">{label}</p>
      <p className={`text-lg font-semibold mt-1 ${valueClass}`}>{value}</p>
    </div>
  );
}
