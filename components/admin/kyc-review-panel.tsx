"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, ExternalLink, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  fetchPendingKycUsers,
  getKycDocumentSignedUrl,
  kycStoragePathFromUrl,
  reviewKyc,
  type AdminKycUser,
} from "@/lib/db/kyc";

export function KycReviewPanel() {
  const [users, setUsers] = useState<AdminKycUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [actingId, setActingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const rows = await fetchPendingKycUsers();
      setUsers(rows);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load KYC queue");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openDocument = async (user: AdminKycUser) => {
    if (!user.kyc_document_url) return;
    const tab = window.open("about:blank", "_blank", "noopener,noreferrer");
    try {
      const path = kycStoragePathFromUrl(user.kyc_document_url);
      const url = await getKycDocumentSignedUrl(path);
      if (tab) {
        tab.location.href = url;
      } else {
        window.location.href = url;
      }
    } catch (err) {
      tab?.close();
      setError("Could not open document. Check storage bucket policies.");
    }
  };

  const handleReview = async (
    userId: string,
    decision: "approved" | "rejected",
  ) => {
    setActingId(userId);
    setError(null);
    try {
      await reviewKyc(userId, decision);
      setUsers((prev) => prev.filter((u) => u.id !== userId));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Review failed");
    } finally {
      setActingId(null);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16 text-sidebar-foreground/60">
        <Loader2 className="h-6 w-6 animate-spin mr-2" />
        Loading KYC submissions…
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {error && (
        <p className="text-sm text-red-600 bg-red-50 border border-red-100 rounded-xl px-4 py-3">
          {error}
        </p>
      )}

      {users.length === 0 && (
        <div className="dashboard-card rounded-2xl p-10 text-center text-sidebar-foreground/60">
          No pending KYC submissions.
        </div>
      )}

      {users.map((user) => (
        <div
          key={user.id}
          className="dashboard-card rounded-2xl p-6 flex flex-col lg:flex-row lg:items-center gap-4"
        >
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-sidebar-foreground">
              {user.full_name?.trim() || user.email}
            </p>
            <p className="text-sm text-sidebar-foreground/60 mt-0.5">
              {user.email}
              {user.phone ? ` • ${user.phone}` : ""}
            </p>
            <p className="text-xs text-sidebar-foreground/50 mt-2">
              Submitted{" "}
              {user.kyc_submitted_at
                ? new Date(user.kyc_submitted_at).toLocaleString("en-IN")
                : "—"}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void openDocument(user)}
              disabled={!user.kyc_document_url}
              className="gap-1.5"
            >
              <ExternalLink className="h-4 w-4" />
              View ID
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={actingId === user.id}
              onClick={() => void handleReview(user.id, "approved")}
              className="bg-emerald-600 hover:bg-emerald-700 gap-1.5"
            >
              {actingId === user.id ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Check className="h-4 w-4" />
              )}
              Approve
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={actingId === user.id}
              onClick={() => void handleReview(user.id, "rejected")}
              className="text-red-600 border-red-200 hover:bg-red-50 gap-1.5"
            >
              <X className="h-4 w-4" />
              Reject
            </Button>
          </div>
        </div>
      ))}
    </div>
  );
}
