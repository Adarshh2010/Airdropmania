"use client";

import { useEffect, useRef, useState } from "react";
import { CheckCircle } from "lucide-react";
import { useRate } from "@/components/rate-provider";

const chains = ["TRC20", "BEP20", "ERC20", "SOL", "BASE"];
const avatars = ["R", "P", "A", "S", "K", "M", "V", "N"];

type Settlement = {
  amount: number;
  usdt: number;
  time: string;
  chain: string;
  avatar: string;
};

const INITIAL_SETTLEMENTS: Settlement[] = [
  {
    amount: 44000,
    usdt: 511.63,
    time: "just now",
    chain: "TRC20",
    avatar: "S",
  },
  {
    amount: 82500,
    usdt: 959.58,
    time: "5 min ago",
    chain: "BEP20",
    avatar: "R",
  },
];

function makeSettlement(rate: number): Settlement {
  const amount = Math.round((10000 + Math.random() * 90000) / 500) * 500;
  return {
    amount,
    usdt: Math.round((amount / rate) * 100) / 100,
    time: "just now",
    chain: chains[Math.floor(Math.random() * chains.length)],
    avatar: avatars[Math.floor(Math.random() * avatars.length)],
  };
}

function formatInr(amount: number) {
  return amount.toLocaleString("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  });
}

function assetForChain(chain: string) {
  return chain === "BASE" ? "USDC" : "USDT";
}

function SettlementRow({ settlement }: { settlement: Settlement }) {
  return (
    <div className="premium-card rounded-2xl p-3.5 flex items-center gap-3 hover-lift">
      <div className="w-9 h-9 rounded-xl bg-accent/15 flex items-center justify-center flex-shrink-0 ring-1 ring-accent/15">
        <span className="text-accent font-bold text-sm">{settlement.avatar}</span>
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5">
          <CheckCircle className="w-3.5 h-3.5 text-emerald-500 flex-shrink-0" />
          <span className="text-xs font-semibold text-foreground">
            {formatInr(settlement.amount)}
          </span>
          <span className="text-xs text-muted-foreground">settled</span>
        </div>
        <div className="flex items-center gap-2 mt-0.5">
          <span className="text-xs text-muted-foreground" suppressHydrationWarning>
            {settlement.usdt.toLocaleString("en-IN")} {assetForChain(settlement.chain)}
          </span>
          <span className="w-1 h-1 rounded-full bg-border" />
          <span className="text-xs px-1.5 py-0.5 rounded-full bg-accent/10 text-accent font-medium">
            {settlement.chain}
          </span>
        </div>
      </div>
      <span className="text-xs text-muted-foreground flex-shrink-0">
        {settlement.time}
      </span>
    </div>
  );
}

export function LiveSettlements() {
  const { rate } = useRate();
  const rateRef = useRef(rate);
  const [settlements, setSettlements] = useState<Settlement[]>(INITIAL_SETTLEMENTS);

  useEffect(() => {
    rateRef.current = rate;
  }, [rate]);

  useEffect(() => {
    let timeoutId: ReturnType<typeof setTimeout>;

    const scheduleNext = () => {
      const delay = 20000 + Math.random() * 10000;
      timeoutId = setTimeout(() => {
        setSettlements((current) => [
          makeSettlement(rateRef.current),
          ...current.slice(0, 1).map((settlement) => ({
            ...settlement,
            time: "7 min ago",
          })),
        ]);
        scheduleNext();
      }, delay);
    };

    scheduleNext();
    return () => clearTimeout(timeoutId);
  }, []);

  return (
    <div className="w-full max-w-md space-y-2.5">
      <div className="flex items-center gap-2 px-1">
        <span className="w-2 h-2 rounded-full bg-emerald-500 opacity-90 animate-soft-pulse" />
        <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
          Live Settlements
        </span>
      </div>
      {settlements.map((settlement, index) => (
        <SettlementRow key={`${settlement.amount}-${settlement.avatar}-${index}`} settlement={settlement} />
      ))}
    </div>
  );
}
