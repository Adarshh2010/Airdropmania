"use client";

import { useState, useEffect, useRef } from "react";
import Image from "next/image";
import { Check, Copy, ChevronDown, Loader2 } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { fetchWalletDepositConfig } from "@/lib/db/settings";
import { fetchUserDepositAddresses } from "@/lib/db/wallet";

type ChainId = "evm" | "trc20" | "sol";

const CHAINS = [
  {
    id: "evm" as ChainId,
    name: "EVM Chains",
    subtitle: "Base, BSC, Ethereum",
    shortName: "EVM",
    logos: ["/chains/base.svg", "/chains/bnb.png", "/chains/eth.svg"],
  },
  {
    id: "trc20" as ChainId,
    name: "TRON Network",
    subtitle: "TRC20",
    shortName: "TRC20",
    logos: ["/chains/trc.png"],
  },
  {
    id: "sol" as ChainId,
    name: "Solana",
    subtitle: "Solana SOL",
    shortName: "Solana",
    logos: ["/chains/sol.svg"],
  },
];

function truncateAddress(value: string, edge = 6) {
  if (value.length <= edge * 2 + 3) return value;
  return `${value.slice(0, edge)}...${value.slice(-edge)}`;
}

export function WalletAddressWidget() {
  const [selectedChainId, setSelectedChainId] = useState<ChainId>("evm");
  const [addresses, setAddresses] = useState<Record<ChainId, string>>({
    evm: "",
    trc20: "",
    sol: "",
  });
  const [loading, setLoading] = useState(true);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const copyTimeoutRef = useRef<number | null>(null);

  const selectedChain = CHAINS.find((c) => c.id === selectedChainId) ?? CHAINS[0];
  const activeAddress = addresses[selectedChainId];

  useEffect(() => {
    async function load() {
      try {
        const [config, userAddrs] = await Promise.all([
          fetchWalletDepositConfig().catch(() => null),
          fetchUserDepositAddresses().catch(() => null),
        ]);

        setAddresses({
          evm: userAddrs?.base?.address || config?.base?.address || "",
          trc20: userAddrs?.trc20?.address || config?.trc20?.address || "",
          sol: userAddrs?.sol?.address || config?.sol?.address || "",
        });
      } catch (err) {
        console.error("Failed to load widget addresses:", err);
      } finally {
        setLoading(false);
      }
    }
    load();

    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      if (copyTimeoutRef.current) window.clearTimeout(copyTimeoutRef.current);
    };
  }, []);

  const handleCopy = async () => {
    if (!activeAddress) return;
    try {
      await navigator.clipboard.writeText(activeAddress);
      setCopied(true);
      if (copyTimeoutRef.current) window.clearTimeout(copyTimeoutRef.current);
      copyTimeoutRef.current = window.setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error("Failed to copy address:", err);
    }
  };

  const handleChainSelect = (chainId: ChainId) => {
    setSelectedChainId(chainId);
    setDropdownOpen(false);
  };

  return (
    <div className="relative inline-flex items-center" ref={dropdownRef}>
      {/* Widget Container */}
      <div className="flex h-10 items-center overflow-hidden rounded-2xl border border-[var(--dashboard-panel-border)] bg-[var(--dashboard-panel-bg)]/80 p-1 shadow-sm backdrop-blur-md transition-all duration-200 hover:border-sidebar-primary/20">
        
        {/* Left Side: Chain Selector */}
        <button
          type="button"
          onClick={() => setDropdownOpen(!dropdownOpen)}
          className="flex h-full items-center gap-1.5 rounded-xl px-2.5 transition-colors hover:bg-sidebar-accent/50 text-sidebar-foreground"
          aria-label="Select chain"
        >
          {/* Overlapping Logos */}
          <div className="flex -space-x-1.5 items-center">
            {selectedChain.logos.map((logo, idx) => (
              <div
                key={logo}
                className="relative z-10 w-4 h-4 rounded-full overflow-hidden border border-[var(--dashboard-panel-bg)] bg-white shadow-sm flex items-center justify-center shrink-0"
                style={{ zIndex: 10 - idx }}
              >
                <Image
                  src={logo}
                  alt=""
                  width={14}
                  height={14}
                  className="object-contain w-full h-full"
                />
              </div>
            ))}
          </div>
          
          <span className="text-[11.5px] font-bold tracking-tight text-sidebar-foreground/75 sm:text-xs">
            {selectedChain.shortName}
          </span>
          <ChevronDown className={`h-3 w-3 shrink-0 text-sidebar-foreground/45 transition-transform duration-200 ${dropdownOpen ? "rotate-180" : ""}`} />
        </button>

        {/* Divider */}
        <div className="h-4 w-px bg-[var(--dashboard-panel-border)]" />

        {/* Right Side: Address Display & Copy Action */}
        <button
          type="button"
          onClick={handleCopy}
          disabled={loading || !activeAddress}
          className="group/btn relative flex h-full items-center gap-1.5 rounded-xl px-3 font-mono text-[11px] font-medium text-sidebar-foreground/70 transition-all hover:bg-sidebar-accent/60 active:scale-[0.985] disabled:pointer-events-none"
        >
          {loading ? (
            <div className="flex items-center gap-1.5">
              <Loader2 className="h-3 w-3 animate-spin text-sidebar-primary" />
              <span className="text-[10px] text-sidebar-foreground/40 font-sans">Loading...</span>
            </div>
          ) : activeAddress ? (
            <>
              <span className="group-hover/btn:text-sidebar-primary transition-colors">
                {truncateAddress(activeAddress, 4)}
              </span>
              <div className="relative flex h-4.5 w-4.5 items-center justify-center">
                <AnimatePresence mode="wait" initial={false}>
                  {copied ? (
                    <motion.div
                      key="copied"
                      initial={{ scale: 0.7, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={{ scale: 0.7, opacity: 0 }}
                      transition={{ duration: 0.15 }}
                      className="absolute text-emerald-500"
                    >
                      <Check className="h-3.5 w-3.5" />
                    </motion.div>
                  ) : (
                    <motion.div
                      key="copy"
                      initial={{ scale: 0.7, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={{ scale: 0.7, opacity: 0 }}
                      transition={{ duration: 0.15 }}
                      className="absolute text-sidebar-foreground/35 group-hover/btn:text-sidebar-primary transition-colors"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </>
          ) : (
            <span className="text-[10px] text-sidebar-foreground/30 font-sans">No Address</span>
          )}

          {/* Copy Tooltip */}
          <AnimatePresence>
            {copied && (
              <motion.div
                initial={{ opacity: 0, y: 8, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.95 }}
                transition={{ duration: 0.15 }}
                className="absolute bottom-full left-1/2 z-50 mb-2 -translate-x-1/2 whitespace-nowrap rounded-lg bg-[#0f172a]/95 px-2 py-1 text-[10px] font-sans font-bold text-white shadow-md shadow-black/10 dark:bg-neutral-800"
              >
                Copied Address!
              </motion.div>
            )}
          </AnimatePresence>
        </button>
      </div>

      {/* Dropdown Menu */}
      <AnimatePresence>
        {dropdownOpen && (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.96 }}
            transition={{ duration: 0.15, ease: [0.22, 1, 0.36, 1] }}
            className="absolute top-full left-0 z-50 mt-2 w-64 rounded-2xl border border-[var(--dashboard-panel-border)] bg-[var(--dashboard-panel-bg-strong)] p-1.5 shadow-[0_16px_34px_rgba(16,24,40,0.12)] backdrop-blur-xl dark:shadow-[0_24px_60px_rgba(0,0,0,0.5)]"
          >
            <div className="px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-sidebar-foreground/35">
              Select Wallet Network
            </div>
            
            <div className="space-y-0.5 mt-1">
              {CHAINS.map((chain) => {
                const active = selectedChainId === chain.id;
                const addr = addresses[chain.id];
                return (
                  <button
                    key={chain.id}
                    type="button"
                    onClick={() => handleChainSelect(chain.id)}
                    className={`flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-all ${
                      active
                        ? "bg-sidebar-primary/8 text-sidebar-foreground font-semibold"
                        : "text-sidebar-foreground/60 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground"
                    }`}
                  >
                    {/* logos */}
                    <div className="flex -space-x-1.5 items-center shrink-0">
                      {chain.logos.map((logo, idx) => (
                        <div
                          key={logo}
                          className="relative z-10 w-[18px] h-[18px] rounded-full overflow-hidden border border-white dark:border-[#0f1720] bg-white shadow-sm flex items-center justify-center shrink-0"
                          style={{ zIndex: 10 - idx }}
                        >
                          <Image
                            src={logo}
                            alt=""
                            width={16}
                            height={16}
                            className="object-contain w-full h-full"
                          />
                        </div>
                      ))}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="text-[12.5px] font-semibold tracking-tight leading-none text-sidebar-foreground">
                        {chain.name}
                      </div>
                      <div className="text-[10px] text-sidebar-foreground/45 mt-0.5 leading-none truncate">
                        {addr ? truncateAddress(addr, 8) : "Loading..."}
                      </div>
                    </div>

                    {active && (
                      <div className="h-2 w-2 rounded-full bg-sidebar-primary shrink-0 shadow-[0_0_8px_var(--sidebar-primary)]" />
                    )}
                  </button>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
