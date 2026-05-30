"use client";

import { useEffect } from "react";
import { REFERRAL_STORAGE_KEY, normalizeReferralCode } from "@/lib/referrals/config";

export function ReferralCapture() {
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = normalizeReferralCode(params.get("ref"));
    if (code) window.localStorage.setItem(REFERRAL_STORAGE_KEY, code);
  }, []);

  return null;
}
