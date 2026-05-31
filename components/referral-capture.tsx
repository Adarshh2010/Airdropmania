"use client";

import { useEffect } from "react";
import {
  REFERRAL_STORAGE_KEY,
  normalizeReferralCode,
  readReferralCookie,
  writeReferralCookie,
} from "@/lib/referrals/config";

export function ReferralCapture() {
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code =
      normalizeReferralCode(params.get("ref")) ||
      readReferralCookie() ||
      normalizeReferralCode(window.localStorage.getItem(REFERRAL_STORAGE_KEY));

    if (!code) return;

    window.localStorage.setItem(REFERRAL_STORAGE_KEY, code);
    writeReferralCookie(code);
  }, []);

  return null;
}
