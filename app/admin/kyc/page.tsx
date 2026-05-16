"use client";

import { KycReviewPanel } from "@/components/admin/kyc-review-panel";

export default function AdminKycPage() {
  return (
    <div className="p-6 lg:p-8">
      <div className="mb-8">
        <h1 className="text-2xl lg:text-3xl font-serif font-semibold text-sidebar-foreground">
          KYC Verification
        </h1>
        <p className="text-sidebar-foreground/60 mt-1">
          Review Indian government ID proofs and approve users for higher daily limits
        </p>
      </div>
      <KycReviewPanel />
    </div>
  );
}
