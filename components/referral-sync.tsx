"use client";

import { useEffect, useRef } from "react";
import { attachReferralCodeForCurrentUser } from "@/lib/db/referrals";
import {
  REFERRAL_STORAGE_KEY,
  clearReferralCookie,
  normalizeReferralCode,
  readReferralCookie,
} from "@/lib/referrals/config";
import { useDashboardUser } from "@/lib/hooks/use-dashboard-user";

export function ReferralSync() {
  const user = useDashboardUser();
  const syncedRef = useRef(false);

  useEffect(() => {
    if (!user.id || syncedRef.current) return;

    const code = normalizeReferralCode(
      window.localStorage.getItem(REFERRAL_STORAGE_KEY),
    ) || readReferralCookie();
    if (!code) return;

    syncedRef.current = true;
    attachReferralCodeForCurrentUser(code)
      .then(() => {
        window.localStorage.removeItem(REFERRAL_STORAGE_KEY);
        clearReferralCookie();
      })
      .catch(() => {
        syncedRef.current = false;
      });
  }, [user.id]);

  return null;
}
