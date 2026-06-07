"use client";

/**
 * Interactive calculator: must stay client-side for controlled inputs.
 * Removed: Framer Motion whileInView (IntersectionObserver + animation bookkeeping per element).
 * Removed: fake live rate interval — only recalculates when amount/chain changes (static demo rate).
 */
import { useEffect, useState } from "react";
import Image from "next/image";
import { Activity, ArrowDown, ShieldCheck } from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import Link from "next/link";
import { useRate } from "@/components/rate-provider";
import { APP_ROUTES } from "@/lib/domain";

const chains = [
  { id: "trc20", code: "TRC20", network: "Tron", fee: "0 fee", logo: "/chains/trc.png" },
  { id: "bep20", code: "BEP20", network: "BSC", fee: "0 fee", logo: "/chains/bnb.png" },
  { id: "erc20", code: "ERC20", network: "Ethereum", fee: "0 fee", logo: "/chains/eth.svg" },
  { id: "sol", code: "SOL", network: "Solana", fee: "0 fee", logo: "/chains/sol.svg" },
  { id: "base", code: "BASE", network: "Base USDC", fee: "0 fee", logo: "/chains/base.svg" },
];

function formatAmount(value: number, decimals = 2) {
  if (!Number.isFinite(value)) return "";
  return String(Math.round(value * 10 ** decimals) / 10 ** decimals);
}

export function Calculator() {
  const { rate, loading: rateLoading } = useRate();
  const reduceMotion = useReducedMotion();
  const [amount, setAmount] = useState("1000");
  const [inrAmount, setInrAmount] = useState("");
  const [selectedChain, setSelectedChain] = useState("trc20");
  const [lastEdited, setLastEdited] = useState<"usdt" | "inr">("usdt");
  const selectedChainMeta = chains.find((chain) => chain.id === selectedChain) ?? chains[0];
  const selectedAsset = selectedChain === "base" ? "USDC" : "USDT";
  const conversionKey = `${selectedChain}-${amount}-${inrAmount}`;

  useEffect(() => {
    if (rateLoading) return;
    if (lastEdited === "inr") {
      const inr = parseFloat(inrAmount);
      setAmount(Number.isFinite(inr) ? formatAmount(inr / rate, 4) : "");
      return;
    }

    const usdt = parseFloat(amount);
    setInrAmount(Number.isFinite(usdt) ? formatAmount(usdt * rate) : "");
  }, [amount, inrAmount, lastEdited, rate, rateLoading]);

  const handleUsdtChange = (value: string) => {
    setLastEdited("usdt");
    setAmount(value);
    const usdt = parseFloat(value);
    setInrAmount(Number.isFinite(usdt) ? formatAmount(usdt * rate) : "");
  };

  const handleInrChange = (value: string) => {
    setLastEdited("inr");
    setInrAmount(value);
    const inr = parseFloat(value);
    setAmount(Number.isFinite(inr) ? formatAmount(inr / rate, 4) : "");
  };

  return (
    <section className="home-section home-section-depth home-section-divider bg-background px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
      <div className="mx-auto max-w-3xl">
        <div className="mb-6 text-center sm:mb-8">
          <div className="mx-auto mb-3 inline-flex items-center gap-2 rounded-full bg-white/75 px-3.5 py-2 text-xs font-semibold text-muted-foreground ring-1 ring-border/70 shadow-sm sm:text-sm">
            <ShieldCheck className="h-4 w-4 text-accent" />
            Preview before you transfer
          </div>
          <h2 className="font-serif text-3xl font-semibold text-foreground sm:text-4xl">
            Live Rate Calculator
          </h2>
          <p className="mt-2 text-sm text-muted-foreground sm:text-base">
            See exactly what you&apos;ll receive before you sell
          </p>
        </div>

        <motion.div
          initial={reduceMotion ? false : { opacity: 0, y: 12 }}
          whileInView={reduceMotion ? undefined : { opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          className="premium-card rounded-[1.75rem] p-4 sm:p-5 lg:p-6"
        >
          <motion.div
            animate={reduceMotion ? undefined : { opacity: [0.9, 1, 0.9] }}
            transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}
            className="mb-5 flex flex-wrap items-center justify-center gap-2 rounded-2xl bg-accent/10 px-3 py-2.5 ring-1 ring-accent/15"
          >
            <Activity className="h-4 w-4 text-accent" />
            <span className="text-sm font-medium text-muted-foreground">Live Rate</span>
            <span className="financial-nums text-lg font-semibold text-foreground">
              {rateLoading ? (
                <Skeleton className="inline-block h-6 w-24 align-middle" />
              ) : (
                <>
                  1 {selectedAsset} = {"\u20B9"}
                  {rate.toFixed(2)}
                </>
              )}
            </span>
          </motion.div>

          <div className="space-y-4">
            <div>
              <label className="mb-2 block text-sm font-semibold text-muted-foreground">
                You Sell
              </label>
              <motion.div
                className="relative transition-transform duration-150 focus-within:scale-[1.005]"
              >
                <Input
                  type="number"
                  value={amount}
                  disabled={rateLoading}
                  onChange={(e) => handleUsdtChange(e.target.value)}
                  className="financial-nums h-12 rounded-2xl border-border bg-background pr-20 text-xl font-semibold focus:border-accent sm:h-14"
                  placeholder="0"
                />
                <span className="absolute right-4 top-1/2 -translate-y-1/2 font-semibold text-muted-foreground">
                  {selectedAsset}
                </span>
              </motion.div>
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between gap-3">
                <label className="block text-sm font-semibold text-muted-foreground">
                  Select Network
                </label>
                <motion.span
                  key={selectedChain}
                  initial={reduceMotion ? false : { opacity: 0, y: 4 }}
                  animate={reduceMotion ? undefined : { opacity: 1, y: 0 }}
                  transition={{ duration: 0.18 }}
                  className="inline-flex items-center gap-1.5 rounded-full bg-accent/10 px-2.5 py-1 text-[11px] font-bold text-accent ring-1 ring-accent/15"
                >
                  <Image
                    src={selectedChainMeta.logo}
                    alt=""
                    width={14}
                    height={14}
                    className="h-3.5 w-3.5 rounded-full object-contain"
                  />
                  {selectedChainMeta.code}
                </motion.span>
              </div>
              <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-[#0052ff]/[0.08] px-2.5 py-1 text-[11px] font-bold text-[#0052ff] ring-1 ring-[#0052ff]/15 dark:bg-[#0052ff]/15 dark:text-blue-100 dark:ring-[#0052ff]/25">
                <Image
                  src="/chains/base.svg"
                  alt=""
                  width={14}
                  height={14}
                  className="h-3.5 w-3.5 rounded-md object-contain"
                />
                Powered by Base
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                {chains.map((chain) => (
                  <motion.button
                    key={chain.id}
                    type="button"
                    onClick={() => setSelectedChain(chain.id)}
                    whileHover={reduceMotion ? undefined : { y: -2 }}
                    whileTap={reduceMotion ? undefined : { scale: 0.98 }}
                    transition={{ duration: 0.16 }}
                    className={`relative overflow-hidden rounded-2xl border p-2.5 text-left transition-colors duration-200 ${
                      selectedChain === chain.id
                        ? "border-accent bg-accent/10 shadow-sm"
                        : "border-border bg-white/70 hover:border-accent/50 dark:bg-white/[0.04]"
                    }`}
                  >
                    {selectedChain === chain.id && (
                      <motion.span
                        layoutId="calculator-chain-active"
                        className="absolute inset-0 bg-accent/[0.08]"
                        transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                      />
                    )}
                    <span className="relative flex items-center gap-2">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white shadow-sm ring-1 ring-border/70 dark:bg-white/10">
                        <Image
                          src={chain.logo}
                          alt={`${chain.network} logo`}
                          width={22}
                          height={22}
                          className="h-5 w-5 rounded-full object-contain"
                        />
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-bold leading-tight text-foreground">
                          {chain.code}
                        </span>
                        <span className="block truncate text-[11px] font-medium leading-tight text-muted-foreground">
                          {chain.network}
                        </span>
                      </span>
                    </span>
                    <span className="relative mt-2 block rounded-full bg-secondary px-2 py-0.5 text-center text-[10px] font-bold text-muted-foreground">
                      {chain.fee}
                    </span>
                  </motion.button>
                ))}
              </div>
            </div>

            <div className="flex justify-center">
              <motion.div
                key={conversionKey}
                initial={reduceMotion ? false : { y: -4, opacity: 0.65 }}
                animate={reduceMotion ? undefined : { y: 0, opacity: 1 }}
                transition={{ duration: 0.18 }}
                className="flex h-10 w-10 items-center justify-center rounded-full border border-border bg-white shadow-sm dark:bg-white/[0.05]"
              >
                <ArrowDown className="h-4 w-4 text-muted-foreground" />
              </motion.div>
            </div>

            <div>
              <label className="mb-2 block text-sm font-semibold text-muted-foreground">
                You Receive
              </label>
              <motion.div
                animate={
                  !reduceMotion && lastEdited === "usdt"
                    ? { scale: [1, 1.006, 1] }
                    : undefined
                }
                transition={{ duration: 0.2 }}
                className="relative transition-transform duration-150 focus-within:scale-[1.005]"
              >
                <span className="absolute left-4 top-1/2 z-10 -translate-y-1/2 text-xl font-semibold text-accent">
                  {"\u20B9"}
                </span>
                  <Input
                    type="number"
                  value={rateLoading ? "" : inrAmount}
                  onChange={(e) => handleInrChange(e.target.value)}
                  disabled={rateLoading}
                  className="financial-nums h-12 rounded-2xl border-accent/20 bg-accent/5 pl-10 pr-20 text-xl font-semibold focus:border-accent sm:h-14"
                  placeholder="0"
                />
                <span className="absolute right-4 top-1/2 -translate-y-1/2 font-semibold text-muted-foreground">
                  INR
                </span>
              </motion.div>
            </div>

            <Link href={APP_ROUTES.createOrder} className="block">
              <motion.div whileTap={reduceMotion ? undefined : { scale: 0.99 }}>
                <Button
                  size="lg"
                  className="h-12 w-full rounded-2xl bg-primary text-base font-bold hover:bg-primary/90 sm:h-14 sm:text-lg"
                >
                  Start Selling
                </Button>
              </motion.div>
            </Link>

            <p className="text-center text-xs font-medium text-muted-foreground sm:text-sm">
              Only transact in round figures for a better experience
            </p>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
