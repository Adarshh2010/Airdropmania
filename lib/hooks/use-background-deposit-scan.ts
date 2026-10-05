"use client";

import { useEffect } from "react";
import { msSinceLastDepositScan, refreshWalletBalances } from "@/lib/db/wallet";

/** Check for new deposits this often while a signed-in user has the site open. */
export const BACKGROUND_SCAN_MS = 15_000;

/**
 * Site-wide deposit check for the user panel:
 * - once when the user first opens the site,
 * - every 15 seconds while the tab is visible (paused when hidden),
 * - right away when the user comes back to the tab after 15+ seconds.
 *
 * Scans are shared across pages (see refreshWalletBalances), so navigating
 * between pages never triggers an extra call.
 */
export function useBackgroundDepositScan() {
  useEffect(() => {
    const run = () => {
      if (document.visibilityState !== "visible") return;
      if (msSinceLastDepositScan() < BACKGROUND_SCAN_MS - 500) return;
      void refreshWalletBalances({ minIntervalMs: BACKGROUND_SCAN_MS - 500 }).catch(() => undefined);
    };

    run();
    const id = window.setInterval(run, BACKGROUND_SCAN_MS);
    document.addEventListener("visibilitychange", run);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", run);
    };
  }, []);
}
