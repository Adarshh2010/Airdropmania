"use client";

/**
 * Interactive calculator: must stay client-side for controlled inputs.
 * Removed: Framer Motion whileInView (IntersectionObserver + animation bookkeeping per element).
 * Removed: fake live rate interval — only recalculates when amount/chain changes (static demo rate).
 */
import { useState } from "react";
import { ArrowDown, Sparkles, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import Link from "next/link";

const chains = [
  { id: "trc20", name: "TRC20 (Tron)", fee: "0 USDT" },
  { id: "bep20", name: "BEP20 (BSC)", fee: "0 USDT" },
  { id: "erc20", name: "ERC20 (Ethereum)", fee: "0 USDT" },
];

const RATE = 83.25;

function formatAmount(value: number, decimals = 2) {
  if (!Number.isFinite(value)) return "";
  return String(Math.round(value * 10 ** decimals) / 10 ** decimals);
}

export function Calculator() {
  const [amount, setAmount] = useState("1000");
  const [inrAmount, setInrAmount] = useState(formatAmount(1000 * RATE));
  const [selectedChain, setSelectedChain] = useState("trc20");

  const handleUsdtChange = (value: string) => {
    setAmount(value);
    const usdt = parseFloat(value);
    setInrAmount(Number.isFinite(usdt) ? formatAmount(usdt * RATE) : "");
  };

  const handleInrChange = (value: string) => {
    setInrAmount(value);
    const inr = parseFloat(value);
    setAmount(Number.isFinite(inr) ? formatAmount(inr / RATE, 4) : "");
  };

  return (
    <section className="py-24 px-4 sm:px-6 lg:px-8 bg-background">
      <div className="max-w-4xl mx-auto">
        <div className="text-center mb-12">
          <div className="mx-auto mb-4 inline-flex items-center gap-2 rounded-full bg-white/75 px-4 py-2 text-sm text-muted-foreground ring-1 ring-border/70 shadow-sm">
            <ShieldCheck className="h-4 w-4 text-accent" />
            Preview before you transfer
          </div>
          <h2 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-semibold text-foreground">
            Live Rate Calculator
          </h2>
          <p className="mt-4 text-lg text-muted-foreground">
            See exactly what you&apos;ll receive before you sell
          </p>
        </div>

        <div className="premium-card rounded-3xl p-6 sm:p-8 lg:p-12">
          <div className="flex flex-wrap items-center justify-center gap-2 mb-8 rounded-2xl bg-accent/10 px-4 py-3 ring-1 ring-accent/15">
            <Sparkles className="w-5 h-5 text-accent" />
            <span className="text-muted-foreground">Live Rate:</span>
            <span className="font-semibold text-foreground text-xl">
              1 USDT = {"\u20B9"}
              {RATE.toFixed(2)}
            </span>
          </div>

          <div className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-muted-foreground mb-2">
                You Sell
              </label>
              <div className="relative">
                <Input
                  type="number"
                  value={amount}
                  onChange={(e) => handleUsdtChange(e.target.value)}
                  className="h-16 text-2xl font-semibold pr-20 rounded-xl bg-background border-border focus:border-accent"
                  placeholder="0"
                />
                <span className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground font-medium">
                  USDT
                </span>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-muted-foreground mb-2">
                Select Network
              </label>
              <div className="grid grid-cols-3 gap-3">
                {chains.map((chain) => (
                  <button
                    key={chain.id}
                    type="button"
                    onClick={() => setSelectedChain(chain.id)}
                    className={`p-4 rounded-xl border transition-all text-left hover:-translate-y-0.5 ${
                      selectedChain === chain.id
                        ? "border-accent bg-accent/10 shadow-sm"
                        : "border-border bg-white/70 hover:border-accent/50"
                    }`}
                  >
                    <span className="block font-medium text-sm">{chain.name}</span>
                    <span className="block text-xs text-muted-foreground mt-1">
                      Fee from us: {chain.fee}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex justify-center">
              <div className="w-12 h-12 rounded-full bg-white border border-border flex items-center justify-center shadow-sm">
                <ArrowDown className="w-5 h-5 text-muted-foreground" />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-muted-foreground mb-2">
                You Receive
              </label>
              <div className="relative">
                <span className="absolute left-4 top-1/2 z-10 -translate-y-1/2 text-2xl font-semibold text-accent">
                  {"\u20B9"}
                </span>
                <Input
                  type="number"
                  value={inrAmount}
                  onChange={(e) => handleInrChange(e.target.value)}
                  className="h-16 text-2xl font-semibold pl-10 pr-20 rounded-xl bg-accent/5 border-accent/20 focus:border-accent"
                  placeholder="0"
                />
                <span className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground font-medium">
                  INR
                </span>
              </div>
            </div>

            <Link href="/login?next=%2Fdashboard%2Fcreate-order" className="block">
              <Button
                size="lg"
                className="w-full h-14 text-lg rounded-xl bg-primary hover:bg-primary/90"
              >
                Start Selling
              </Button>
            </Link>

            <p className="text-center text-sm text-muted-foreground">
              Only transact in round figures for a better experience
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
