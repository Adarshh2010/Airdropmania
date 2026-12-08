"use client";

import { useEffect, useRef } from "react";
import { createClient } from "@/lib/supabase/client";
import { clearWalletOverviewCache } from "@/lib/db/wallet";
import { useDashboardUser } from "@/lib/hooks/use-dashboard-user";
import { writePanelCache } from "@/lib/panel-cache";
import { announceDepositCredited } from "@/components/dashboard/deposit-celebration";

export const WALLET_BALANCE_EVENT = "amotcx:wallet-balance";

/**
 * One live subscription to the signed-in user's wallet balance for the whole
 * panel. Every change (deposit credit, withdrawal debit, admin adjustment)
 * reaches every open page immediately; an increase plays the deposit moment.
 */
export function WalletRealtime() {
  const { id: userId } = useDashboardUser();
  const lastBalance = useRef<number | null>(null);

  useEffect(() => {
    if (!userId) return;
    const supabase = createClient();
    const channel = supabase
      .channel(`panel-wallet-${userId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "wallet_balances", filter: `user_id=eq.${userId}` },
        (payload: { new: Record<string, unknown> }) => {
          const next = Number(payload.new?.available_balance);
          if (!Number.isFinite(next)) return;
          const previous = lastBalance.current;
          lastBalance.current = next;
          clearWalletOverviewCache();
          writePanelCache(userId, { balance: next });
          window.dispatchEvent(new CustomEvent(WALLET_BALANCE_EVENT, { detail: { balance: next } }));
          if (previous !== null && next > previous) {
            announceDepositCredited({ amount: next - previous, balance: next });
          }
        },
      )
      .subscribe();

    // Seed the starting balance so the first change can be measured.
    const seed = (event: Event) => {
      const balance = Number((event as CustomEvent<{ balance?: number }>).detail?.balance);
      if (Number.isFinite(balance)) lastBalance.current = balance;
    };
    window.addEventListener("amotcx:wallet-scan", seed);
    void supabase
      .from("wallet_balances")
      .select("available_balance")
      .eq("user_id", userId)
      .eq("asset", "USDT")
      .maybeSingle()
      .then(({ data }) => {
        if (lastBalance.current === null && data) lastBalance.current = Number(data.available_balance ?? 0);
      });

    return () => {
      window.removeEventListener("amotcx:wallet-scan", seed);
      void supabase.removeChannel(channel);
    };
  }, [userId]);

  return null;
}
