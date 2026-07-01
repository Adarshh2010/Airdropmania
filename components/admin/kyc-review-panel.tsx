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
  const [preview, setPreview] = useState<{
    name: string;
    url: string | null;
    loading: boolean;
    type: "image" | "pdf";
  } | null>(null);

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
    const path = kycStoragePathFromUrl(user.kyc_document_url);
    const type = path.toLowerCase().endsWith(".pdf") ? "pdf" : "image";
    setPreview({
      name: user.full_name?.trim() || user.email,
      url: null,
      loading: true,
      type,
    });
    try {
      const url = await getKycDocumentSignedUrl(path, user.kyc_document_url);
      setPreview({
        name: user.full_name?.trim() || user.email,
        url,
        loading: false,
        type,
      });
    } catch {
      setPreview(null);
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
      void fetch("/api/notifications/email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "kyc_reviewed",
          targetUserId: userId,
          decision,
        }),
      }).catch(() => null);
      void fetch("/api/notifications/telegram", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "kyc_reviewed",
          status: `KYC ${decision}`,
        }),
      });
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

      {preview && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/50 p-3 backdrop-blur-sm">
          <div className="flex max-h-[92svh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-sidebar-border bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-sidebar-border px-4 py-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-sidebar-foreground">
                  {preview.name}
                </p>
                <p className="text-xs text-sidebar-foreground/50">
                  KYC document preview
                </p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setPreview(null)}
                className="shrink-0"
              >
                <X className="h-5 w-5" />
              </Button>
            </div>
            <div className="min-h-[60svh] overflow-auto bg-[#f7faf7] p-3">
              {preview.loading && (
                <div className="flex min-h-[58svh] items-center justify-center text-sidebar-foreground/60">
                  <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                  Loading document…
                </div>
              )}
              {!preview.loading && preview.url && preview.type === "pdf" && (
                <iframe
                  title="KYC PDF document"
                  src={preview.url}
                  className="h-[72svh] w-full rounded-xl border border-sidebar-border bg-white"
                />
              )}
              {!preview.loading && preview.url && preview.type === "image" && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={preview.url}
                  alt="KYC document"
                  className="mx-auto max-h-[72svh] w-auto max-w-full rounded-xl bg-white object-contain shadow-sm"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
