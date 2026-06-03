"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { isEthereumWallet } from "@dynamic-labs/ethereum";
import { isSolanaWallet } from "@dynamic-labs/solana";
import { useDynamicContext } from "@dynamic-labs/sdk-react-core";
import {
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  LogOut,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Wallet,
} from "lucide-react";
import { PublicKey, Transaction } from "@solana/web3.js";
import { AnimatePresence, m, useReducedMotion } from "framer-motion";
import {
  createAssociatedTokenAccountInstruction,
  createTransferInstruction,
  getAccount,
  getAssociatedTokenAddress,
} from "@solana/spl-token";
import { encodeFunctionData, parseUnits, type Address } from "viem";
import { bsc, mainnet } from "viem/chains";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { clearWalletOverviewCache, formatWalletUsdt, submitWalletDeposit, type WalletDepositNetwork } from "@/lib/db/wallet";
import { createClient as createSupabaseBrowserClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

type DepositTarget = {
  network: "bep20" | "erc20" | "sol";
  label: string;
  chainId: number | null;
  tokenAddress: string;
  treasuryAddress: string;
  decimals: number;
  explorerTxUrl: string;
};

type TargetsResponse = Partial<Record<DepositTarget["network"], DepositTarget>> & {
  error?: string;
};

type InstantStatus = "idle" | "review" | "confirming" | "broadcast" | "verifying" | "success" | "error";
type ProgressState = "complete" | "active" | "pending";
type WalletChainType = "EVM" | "SOL" | "unknown";
type DynamicWallet = NonNullable<ReturnType<typeof useDynamicContext>["primaryWallet"]>;
type PendingInstantDeposit = {
  network: WalletDepositNetwork;
  txHash: string;
  amount: string;
  savedAt: number;
};

const erc20TransferAbi = [
  {
    type: "function",
    name: "transfer",
    stateMutability: "nonpayable",
    inputs: [
      { name: "to", type: "address" },
      { name: "amount", type: "uint256" },
    ],
    outputs: [{ name: "success", type: "bool" }],
  },
] as const;

const quickAmounts = [50, 100, 250, 500];
const pendingDepositStorageKey = "amotcx:pending-instant-deposit";

const progressSteps = [
  { key: "wallet", label: "Wallet Connected" },
  { key: "sent", label: "Transaction Sent" },
  { key: "confirmed", label: "Blockchain Confirmed" },
  { key: "funds", label: "Funds Added" },
] as const;

function truncateAddress(value: string) {
  if (value.length <= 14) return value;
  return `${value.slice(0, 6)}...${value.slice(-6)}`;
}

function isEvmAddress(value: string) {
  return /^0x[a-fA-F0-9]{40}$/.test(value);
}

function getValidSolanaPublicKey(value: string) {
  if (!value || value.startsWith("0x")) return "";
  try {
    return new PublicKey(value).toBase58();
  } catch {
    return "";
  }
}

function getConnectorField(wallet: DynamicWallet | null | undefined, key: string) {
  return (wallet?.connector as unknown as Record<string, unknown> | undefined)?.[key];
}

function getWalletChainType(wallet: DynamicWallet | null | undefined, solanaPublicKey: string): WalletChainType {
  if (!wallet) return "unknown";

  const connectorChains = [
    wallet.chain,
    getConnectorField(wallet, "connectedChain"),
    ...(Array.isArray(getConnectorField(wallet, "supportedChains")) ? (getConnectorField(wallet, "supportedChains") as unknown[]) : []),
  ]
    .filter(Boolean)
    .map((value) => String(value).toUpperCase());

  if (isEthereumWallet(wallet) || isEvmAddress(wallet.address) || connectorChains.some((value) => /^(EVM|ETH|ETHEREUM)$/.test(value) || value.startsWith("EIP155"))) {
    return "EVM";
  }

  if (isSolanaWallet(wallet) || solanaPublicKey || connectorChains.some((value) => /^(SOL|SVM|SOLANA)$/.test(value))) {
    return "SOL";
  }

  return "unknown";
}

function canRetryVerification(message: string) {
  return /not found|no matching|confirm|pending|blockchain|transaction/i.test(message);
}

function savePendingDeposit(deposit: Omit<PendingInstantDeposit, "savedAt">) {
  try {
    window.localStorage.setItem(
      pendingDepositStorageKey,
      JSON.stringify({ ...deposit, savedAt: Date.now() } satisfies PendingInstantDeposit),
    );
  } catch {
    // Local recovery is best-effort. The tx hash is still visible in the current UI state.
  }
}

function readPendingDeposit() {
  try {
    const raw = window.localStorage.getItem(pendingDepositStorageKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PendingInstantDeposit>;
    if (!parsed.network || !parsed.txHash || typeof parsed.txHash !== "string") return null;
    return parsed as PendingInstantDeposit;
  } catch {
    return null;
  }
}

function clearPendingDeposit(txHash?: string) {
  try {
    if (txHash) {
      const pending = readPendingDeposit();
      if (pending?.txHash && pending.txHash !== txHash) return;
    }
    window.localStorage.removeItem(pendingDepositStorageKey);
  } catch {
    // Ignore storage errors.
  }
}

async function getSupabaseAccessToken() {
  const supabase = createSupabaseBrowserClient();
  const { data, error } = await supabase.auth.getSession();

  if (error) {
    console.warn("[AMOTCX instant deposit] Unable to read Supabase session", {
      message: error.message,
    });
  }

  return data.session?.access_token ?? null;
}

function getEvmNetworkName(chainId: number | null | undefined) {
  if (chainId === bsc.id) return "BNB Smart Chain";
  if (chainId === mainnet.id) return "Ethereum Mainnet";
  return "selected network";
}

function getEvmViemChain(activeTarget: DepositTarget) {
  if (activeTarget.chainId === bsc.id) return bsc;
  if (activeTarget.chainId === mainnet.id) return mainnet;
  return null;
}

function getClientSolanaRpcUrl() {
  return process.env.NEXT_PUBLIC_SOLANA_RPC_URL ?? "https://solana-rpc.publicnode.com";
}

async function fetchSolanaRecentBlockhash() {
  const response = await fetch("/api/wallet/solana-blockhash", {
    credentials: "include",
    cache: "no-store",
  });
  const data = (await response.json().catch(() => null)) as { blockhash?: string; error?: string } | null;

  if (!response.ok || !data?.blockhash) {
    throw new Error(data?.error ?? "Could not prepare Solana deposit. Please try again.");
  }

  return data.blockhash;
}

function getErrorMessage(error: unknown, target?: DepositTarget | null) {
  const message = error instanceof Error ? error.message : String(error || "");
  const code = typeof error === "object" && error && "code" in error ? String((error as { code?: unknown }).code) : "";
  const cause = typeof error === "object" && error && "cause" in error ? String((error as { cause?: unknown }).cause) : "";
  const details = `${message} ${code} ${cause}`;
  const networkName = getEvmNetworkName(target?.chainId);

  if (/4001|user rejected|user denied|rejected by user|denied by user|transaction rejected|transaction denied|request rejected|signature rejected|signature denied|cancelled|canceled/i.test(details)) {
    return "Transaction denied";
  }

  if (/not configured in supportedNetworks|chains not explicitly configured|eip155:56|eip155:1/i.test(details)) {
    return `${networkName} is not available in the wallet configuration. Reconnect your wallet and try again.`;
  }

  if (/4902|unrecognized chain|wallet_switchEthereumChain|switchChain|chain disconnected|chain not found/i.test(details)) {
    return `Switch to ${networkName} and try again.`;
  }

  if (/insufficient funds|transfer amount exceeds balance|execution reverted/i.test(details)) {
    return "Insufficient USDT or gas balance for this deposit.";
  }

  if (/invalid address|invalid params|bad address/i.test(details)) {
    return "Deposit settings are invalid. Please contact support.";
  }

  if (/recent blockhash|access forbidden|Solana RPC failed|403/i.test(details)) {
    return "Could not prepare Solana deposit. Please try again in a few seconds.";
  }

  return message || "Deposit failed.";
}

function getProgressState(index: number, status: InstantStatus, hasWallet: boolean): ProgressState {
  const activeIndex =
    status === "success"
      ? 4
      : status === "verifying"
        ? 2
        : status === "broadcast"
          ? 1
          : status === "confirming"
            ? 0
            : hasWallet
              ? 0
              : -1;

  if (status === "success" || index < activeIndex) return "complete";
  if (index === activeIndex) return "active";
  return "pending";
}

function getProgressPercent(status: InstantStatus, hasWallet: boolean) {
  if (status === "success") return 100;
  if (status === "verifying") return 72;
  if (status === "broadcast") return 48;
  if (status === "confirming") return 26;
  if (hasWallet) return 12;
  return 0;
}

async function fetchTargets() {
  const response = await fetch("/api/wallet/deposit-targets", {
    credentials: "include",
    cache: "no-store",
  });
  const data = (await response.json().catch(() => null)) as TargetsResponse | null;
  if (!response.ok) throw new Error(data?.error ?? "Instant deposit unavailable.");
  return data ?? {};
}

export type InstantWalletDepositProps = {
  network: WalletDepositNetwork;
  onVerified: (amount: number, balance: number, txHash: string) => Promise<void> | void;
};

export function InstantWalletDeposit({
  network,
  onVerified,
}: InstantWalletDepositProps) {
  const dynamicEnvironmentId = process.env.NEXT_PUBLIC_DYNAMIC_ENVIRONMENT_ID;
  const dynamic = useDynamicContext();
  const prefersReducedMotion = useReducedMotion();
  const [targets, setTargets] = useState<TargetsResponse>({});
  const [amount, setAmount] = useState("");
  const [status, setStatus] = useState<InstantStatus>("idle");
  const [txHash, setTxHash] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [credited, setCredited] = useState<{ amount: number; balance: number } | null>(null);
  const [connectedChainId, setConnectedChainId] = useState<number | null>(null);
  const [checkingChain, setCheckingChain] = useState(false);
  const [isSwitchingChain, setIsSwitchingChain] = useState(false);

  const target = network === "bep20" || network === "erc20" || network === "sol" ? targets[network] : null;
  const primaryWallet = dynamic?.primaryWallet;
  const numericAmount = Number(amount);
  const amountValid = Number.isFinite(numericAmount) && numericAmount > 0;
  const expectedChain = network === "bep20" || network === "erc20" ? "EVM" : network === "sol" ? "SOL" : null;
  const connectedWallet = useMemo(() => {
    const walletAddress = primaryWallet?.address ?? "";
    const solanaPublicKey = getValidSolanaPublicKey(walletAddress);
    const walletType = getWalletChainType(primaryWallet, solanaPublicKey);
    const isConnected = Boolean(primaryWallet && walletAddress);
    const isCompatible = Boolean(isConnected && expectedChain && walletType === expectedChain);

    return {
      isConnected,
      isCompatible,
      solanaPublicKey,
      walletAddress,
      walletType,
    };
  }, [expectedChain, primaryWallet]);
  const walletMismatchMessage =
    connectedWallet.isConnected && !connectedWallet.isCompatible && expectedChain
      ? `Switch to a ${expectedChain === "EVM" ? "BEP20/ERC20" : "Solana"} wallet.`
      : null;
  const expectedNetworkName = getEvmNetworkName(target?.chainId);
  const expectedEvmChain = target && expectedChain === "EVM" ? getEvmViemChain(target) : null;
  const needsNetworkSwitch = Boolean(
    connectedWallet.isCompatible &&
      expectedChain === "EVM" &&
      target?.chainId &&
      connectedChainId !== null &&
      connectedChainId !== target.chainId,
  );
  const chainMismatchMessage = needsNetworkSwitch ? `Switch to ${expectedNetworkName}` : null;
  const progressPercent = getProgressPercent(status, connectedWallet.isCompatible);
  const isProcessing = status === "confirming" || status === "broadcast" || status === "verifying";
  const hasPendingTx = Boolean(txHash && status === "error");
  const staleWalletError = /connect (an? )?(evm|solana) wallet/i.test(error ?? "");
  const visibleError = chainMismatchMessage ?? walletMismatchMessage ?? (staleWalletError && connectedWallet.isCompatible ? null : error);
  const actionLabel =
    hasPendingTx
      ? "Retry verification"
      : isSwitchingChain
      ? "Switching network"
      : needsNetworkSwitch
        ? `Switch to ${expectedNetworkName}`
        : connectedWallet.isConnected
          ? connectedWallet.isCompatible
            ? "Deposit USDT"
            : "Change wallet"
          : "Connect wallet";

  useEffect(() => {
    console.log("[AMOTCX instant deposit wallet]", {
      selectedNetwork: network,
      walletType: connectedWallet.walletType,
      walletAddress: connectedWallet.walletAddress,
      solanaPublicKey: connectedWallet.solanaPublicKey,
      connectedChainId,
      expectedChainId: target?.chainId ?? null,
      isConnected: connectedWallet.isConnected,
    });
  }, [
    connectedChainId,
    connectedWallet.isConnected,
    connectedWallet.solanaPublicKey,
    connectedWallet.walletAddress,
    connectedWallet.walletType,
    network,
    target?.chainId,
  ]);

  useEffect(() => {
    if (connectedWallet.isCompatible && staleWalletError) {
      setError(null);
    }
  }, [connectedWallet.isCompatible, staleWalletError]);

  useEffect(() => {
    let cancelled = false;
    fetchTargets()
      .then((nextTargets) => {
        if (!cancelled) setTargets(nextTargets);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Instant deposit unavailable.");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    setStatus("idle");
    setTxHash("");
    setError(null);
    setCredited(null);
    setConnectedChainId(null);
    setIsSwitchingChain(false);

    const pending = readPendingDeposit();
    if (pending?.network === network) {
      setTxHash(pending.txHash);
      setAmount(pending.amount ?? "");
      setStatus("error");
      setError("Verification was interrupted after your wallet sent the transaction. Retry verification to add funds.");
    }
  }, [network]);

  useEffect(() => {
    let cancelled = false;

    async function readEvmChain() {
      setConnectedChainId(null);
      if (!primaryWallet || !isEthereumWallet(primaryWallet) || expectedChain !== "EVM" || !target?.chainId) return;

      setCheckingChain(true);
      try {
        const walletClient = await primaryWallet.getWalletClient(String(target.chainId));
        const chainId = await walletClient.getChainId();
        if (!cancelled) setConnectedChainId(Number(chainId));
      } catch (err) {
        console.warn("[AMOTCX instant deposit wallet] Unable to read EVM chain", {
          selectedNetwork: network,
          expectedChainId: target.chainId,
          message: err instanceof Error ? err.message : String(err),
        });
        if (!cancelled) setConnectedChainId(null);
      } finally {
        if (!cancelled) setCheckingChain(false);
      }
    }

    void readEvmChain();

    return () => {
      cancelled = true;
    };
  }, [expectedChain, network, primaryWallet, target?.chainId]);

  function clearDepositStatus() {
    setStatus("idle");
    setTxHash("");
    setError(null);
    setCredited(null);
  }

  async function disconnectActiveWallet(openWalletPicker = false) {
    if (!primaryWallet) {
      if (openWalletPicker) dynamic?.setShowAuthFlow(true);
      return;
    }

    clearDepositStatus();
    try {
      await primaryWallet.connector.endSession();
    } catch {
      // Some injected wallets do not expose a true disconnect. Dynamic logout still clears the app session.
    }

    try {
      await dynamic?.handleLogOut();
    } catch {
      // Keep the page quiet. Failed wallet disconnects should not block deposit UI with a large error.
    }

    if (openWalletPicker) {
      window.setTimeout(() => dynamic?.setShowAuthFlow(true), 180);
    }
  }

  async function switchSelectedEvmChain(activeTarget: DepositTarget) {
    if (!primaryWallet || !isEthereumWallet(primaryWallet)) {
      throw new Error("Connect an EVM wallet.");
    }
    if (!activeTarget.chainId || !getEvmViemChain(activeTarget)) {
      throw new Error(`${activeTarget.label} is not configured for instant deposit.`);
    }

    const walletClient = await primaryWallet.getWalletClient(String(activeTarget.chainId));
    await walletClient.switchChain({ id: activeTarget.chainId });
    const nextChainId = Number(await walletClient.getChainId());
    setConnectedChainId(nextChainId);

    if (nextChainId !== activeTarget.chainId) {
      throw new Error(`Switch to ${getEvmNetworkName(activeTarget.chainId)} and try again.`);
    }
  }

  async function switchNetworkFromButton() {
    if (!target) return;
    setError(null);
    setIsSwitchingChain(true);
    try {
      await switchSelectedEvmChain(target);
    } catch (err) {
      setError(getErrorMessage(err, target));
    } finally {
      setIsSwitchingChain(false);
    }
  }

  async function verifyUntilCredited(nextTxHash: string) {
    setStatus("verifying");
    for (let attempt = 0; attempt < 45; attempt += 1) {
      try {
        const accessToken = await getSupabaseAccessToken();
        console.info("[AMOTCX instant deposit] verifying transaction", {
          network,
          txHash: nextTxHash,
          attempt: attempt + 1,
          hasAccessToken: Boolean(accessToken),
        });
        const result = await submitWalletDeposit({ network, txHash: nextTxHash, accessToken });
        clearWalletOverviewCache();
        const creditedAmount = Number(result.deposit?.amount ?? 0);
        const balance = Number(result.balance ?? 0);
        setCredited({ amount: creditedAmount, balance });
        setStatus("success");
        clearPendingDeposit(nextTxHash);
        await onVerified(creditedAmount, balance, nextTxHash);
        return;
      } catch (err) {
        const message = err instanceof Error ? err.message : "Deposit verification failed.";
        if (message === "Already credited") {
          setStatus("success");
          clearPendingDeposit(nextTxHash);
          await onVerified(0, 0, nextTxHash);
          return;
        }
        if (message === "Unauthorized") {
          throw new Error("Verification needs your AMOTCX session. Your transaction hash is saved; sign in again if needed and retry verification.");
        }
        if (!canRetryVerification(message) || attempt === 44) {
          throw new Error(message);
        }
        await new Promise((resolve) => window.setTimeout(resolve, 2000));
      }
    }
  }

  async function retryVerification() {
    if (!txHash) return;
    setError(null);
    setCredited(null);
    try {
      await verifyUntilCredited(txHash);
    } catch (err) {
      setStatus("error");
      setError(getErrorMessage(err, target));
    }
  }

  async function sendEvmDeposit(activeTarget: DepositTarget) {
    if (!primaryWallet || !isEthereumWallet(primaryWallet)) {
      throw new Error("Connect an EVM wallet.");
    }
    const configuredChain = getEvmViemChain(activeTarget);
    if (!activeTarget.chainId || !configuredChain) {
      throw new Error(`${activeTarget.label} is not configured for instant deposit.`);
    }

    const walletClient = await primaryWallet.getWalletClient(String(activeTarget.chainId));
    if (!walletClient.account) throw new Error("Wallet not ready.");

    const currentChainId = Number(await walletClient.getChainId());
    if (currentChainId !== activeTarget.chainId) {
      throw new Error(`Switch to ${getEvmNetworkName(activeTarget.chainId)} and try again.`);
    }

    const data = encodeFunctionData({
      abi: erc20TransferAbi,
      functionName: "transfer",
      args: [activeTarget.treasuryAddress as Address, parseUnits(amount, activeTarget.decimals)],
    });

    return walletClient.sendTransaction({
      account: walletClient.account,
      chain: configuredChain,
      to: activeTarget.tokenAddress as Address,
      data,
    });
  }

  async function sendSolDeposit(activeTarget: DepositTarget) {
    if (!primaryWallet || !connectedWallet.solanaPublicKey) {
      throw new Error("Connect a Solana wallet.");
    }

    const { Connection } = await import("@solana/web3.js");
    const connection = new Connection(getClientSolanaRpcUrl(), "confirmed");
    const signer =
      (await (primaryWallet as unknown as { getSigner?: () => Promise<unknown> }).getSigner?.()) ??
      (await (primaryWallet.connector as unknown as { getSigner?: () => Promise<unknown> }).getSigner?.());
    const walletSigner = signer as {
      signAndSendTransaction?: (transaction: Transaction) => Promise<{ signature?: string } | string>;
      signTransaction?: (transaction: Transaction) => Promise<Transaction>;
    };

    if (!walletSigner) throw new Error("Wallet not ready.");

    const owner = new PublicKey(connectedWallet.solanaPublicKey);
    const mint = new PublicKey(activeTarget.tokenAddress);
    const treasury = new PublicKey(activeTarget.treasuryAddress);

    if (owner.equals(treasury)) {
      throw new Error("Connect your personal Solana wallet. The AMOTCX deposit wallet cannot deposit to itself.");
    }

    const sourceAta = await getAssociatedTokenAddress(mint, owner);
    const destinationAta = await getAssociatedTokenAddress(mint, treasury);
    const rawAmount = parseUnits(amount, activeTarget.decimals);
    const transaction = new Transaction();

    try {
      await getAccount(connection, destinationAta);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (/403|access forbidden|fetch failed|failed to fetch|network/i.test(message)) {
        throw new Error("Could not prepare Solana deposit. Please try again in a few seconds.");
      }
      transaction.add(createAssociatedTokenAccountInstruction(owner, destinationAta, treasury, mint));
    }

    transaction.add(createTransferInstruction(sourceAta, destinationAta, owner, rawAmount));
    const blockhash = await fetchSolanaRecentBlockhash();
    transaction.feePayer = owner;
    transaction.recentBlockhash = blockhash;

    if (walletSigner.signAndSendTransaction) {
      const sent = await walletSigner.signAndSendTransaction(transaction);
      return typeof sent === "string" ? sent : sent.signature ?? "";
    }

    if (walletSigner.signTransaction) {
      const signed = await walletSigner.signTransaction(transaction);
      return connection.sendRawTransaction(signed.serialize(), { skipPreflight: false });
    }

    throw new Error("Wallet cannot sign.");
  }

  async function startDeposit() {
    setError(null);
    setCredited(null);

    if (!dynamicEnvironmentId) {
      setError("Instant deposit unavailable.");
      return;
    }
    if (!target?.treasuryAddress) {
      setError("Settings missing.");
      return;
    }
    if (!amountValid) {
      setError("Enter amount.");
      return;
    }
    if (!connectedWallet.isConnected) {
      dynamic.setShowAuthFlow(true);
      return;
    }
    if (!connectedWallet.isCompatible) {
      setError(walletMismatchMessage ?? `Switch to a ${expectedChain === "EVM" ? "BEP20/ERC20" : "Solana"} wallet.`);
      return;
    }
    if (expectedChain === "EVM") {
      if (!expectedEvmChain) {
        setError(`${target.label} is not configured for instant deposit.`);
        return;
      }
      if (needsNetworkSwitch) {
        await switchNetworkFromButton();
        return;
      }
    }

    try {
      setStatus("confirming");
      const nextTxHash = network === "sol" ? await sendSolDeposit(target) : await sendEvmDeposit(target);
      if (!nextTxHash) throw new Error("No TX hash.");
      setTxHash(nextTxHash);
      savePendingDeposit({ network, txHash: nextTxHash, amount });
      setStatus("broadcast");
      await verifyUntilCredited(nextTxHash);
    } catch (err) {
      setStatus("error");
      setError(getErrorMessage(err, target));
    }
  }

  if (network === "trc20") {
    return (
      <section className="rounded-[1.35rem] border border-sidebar-border/70 bg-white/70 p-4 shadow-sm backdrop-blur dark:border-emerald-400/15 dark:bg-white/[0.035]">
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-1 h-5 w-5 shrink-0 text-sidebar-primary" />
          <div>
            <h3 className="text-base font-semibold text-sidebar-foreground">Instant deposit is currently unavailable on TRC20</h3>
            <p className="mt-1 text-sm text-sidebar-foreground/50">Use Manual Deposit or choose another network</p>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="rounded-[1.35rem] border border-sidebar-border/70 bg-[linear-gradient(180deg,rgba(255,255,255,0.9),rgba(251,250,246,0.76))] p-3 shadow-[0_18px_48px_-40px_rgba(12,40,24,0.5)] backdrop-blur dark:border-emerald-400/15 dark:bg-[linear-gradient(180deg,rgba(255,255,255,0.055),rgba(255,255,255,0.025))] sm:rounded-[1.75rem] sm:p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-sidebar-foreground sm:text-2xl">
            Deposit USDT
          </h2>
        </div>
        <span className="inline-flex w-fit shrink-0 items-center gap-2 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-100 dark:bg-emerald-400/10 dark:text-emerald-200 dark:ring-emerald-400/20">
          <Sparkles className="h-3.5 w-3.5" />
          {target?.label ?? network.toUpperCase()}
        </span>
      </div>

      <div className="mt-4 grid gap-3 lg:grid-cols-[0.9fr_1.1fr]">
        <div className="rounded-[1.15rem] border border-sidebar-border/70 bg-white/62 p-3 shadow-sm dark:bg-black/14">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-sidebar-foreground/45">Connected wallet</p>
              <p className="mt-1 text-sm font-semibold text-sidebar-foreground">
                {connectedWallet.isConnected ? truncateAddress(connectedWallet.walletAddress) : "Connect wallet"}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {primaryWallet && (
                <button
                  type="button"
                  onClick={() => disconnectActiveWallet(false)}
                  disabled={isProcessing}
                  className="inline-flex h-8 items-center gap-1.5 rounded-full border border-sidebar-border/70 bg-white/70 px-2.5 text-[11px] font-semibold text-sidebar-foreground/55 transition hover:border-red-200 hover:text-red-600 disabled:pointer-events-none disabled:opacity-45 dark:bg-white/[0.04] dark:hover:border-red-400/25 dark:hover:text-red-200"
                  aria-label="Disconnect wallet"
                >
                  <LogOut className="h-3 w-3" />
                  Disconnect
                </button>
              )}
              <span
                className={cn(
                  "flex h-10 w-10 items-center justify-center rounded-2xl ring-1",
                  connectedWallet.isCompatible && "bg-emerald-50 text-emerald-700 ring-emerald-100 dark:bg-emerald-400/10 dark:text-emerald-200 dark:ring-emerald-400/20",
                  connectedWallet.isConnected && !connectedWallet.isCompatible && "bg-amber-50 text-amber-700 ring-amber-100 dark:bg-amber-400/10 dark:text-amber-200 dark:ring-amber-400/20",
                  !connectedWallet.isConnected && "bg-sidebar-accent text-sidebar-foreground/45",
                )}
              >
                <Wallet className="h-5 w-5" />
              </span>
            </div>
          </div>
          <Button
            type="button"
            variant={primaryWallet ? "outline" : "default"}
            onClick={() => {
              if (primaryWallet) {
                disconnectActiveWallet(true);
                return;
              }
              dynamic?.setShowAuthFlow(true);
            }}
            className="mt-3 h-11 w-full rounded-2xl"
            disabled={!dynamicEnvironmentId || isProcessing}
          >
            {primaryWallet ? "Change wallet" : "Connect wallet"}
          </Button>
          {connectedWallet.isCompatible && (
            <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-100 dark:bg-emerald-400/10 dark:text-emerald-200 dark:ring-emerald-400/20">
              <CheckCircle2 className="h-3.5 w-3.5" />
              {expectedChain === "EVM" && connectedChainId ? `Connected to ${getEvmNetworkName(connectedChainId)}` : "Connected"}
            </p>
          )}
          {checkingChain && connectedWallet.isCompatible && expectedChain === "EVM" && (
            <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-sidebar-accent px-3 py-1 text-xs font-semibold text-sidebar-foreground/55 ring-1 ring-sidebar-border dark:bg-white/[0.04]">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Checking network
            </p>
          )}
          {connectedWallet.isConnected && !connectedWallet.isCompatible && (
            <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800 ring-1 ring-amber-100 dark:bg-amber-400/10 dark:text-amber-100 dark:ring-amber-400/20">
              {connectedWallet.walletType === "EVM" ? "EVM wallet connected" : "Wrong wallet"}
            </p>
          )}
        </div>

        <div className="rounded-[1.15rem] border border-sidebar-border/70 bg-white/62 p-3 shadow-sm dark:bg-black/14">
          <label className="text-sm font-semibold text-sidebar-foreground/75" htmlFor="instant-deposit-amount">
            Amount
          </label>
          <Input
            id="instant-deposit-amount"
            inputMode="decimal"
            value={amount}
            onChange={(event) => {
              setAmount(event.target.value.replace(/[^0-9.]/g, ""));
              if (status === "idle") setError(null);
            }}
            placeholder="0.00 USDT"
            className="mt-2 h-16 rounded-2xl border-sidebar-border bg-white/90 px-4 text-2xl font-semibold shadow-sm transition-all focus-visible:ring-sidebar-primary/30 dark:bg-black/20"
          />
          <div className="mt-3 grid grid-cols-4 gap-2">
            {quickAmounts.map((item) => (
              <button
                type="button"
                key={item}
                onClick={() => setAmount(String(item))}
                className={cn(
                  "rounded-xl border px-2 py-2 text-xs font-semibold transition-all duration-200 active:scale-[0.96]",
                  amount === String(item)
                    ? "border-sidebar-primary/45 bg-sidebar-primary text-white shadow-[0_10px_22px_-18px_rgba(12,94,55,0.8)]"
                    : "border-sidebar-border bg-white/70 text-sidebar-foreground/65 hover:border-sidebar-primary/35 hover:text-sidebar-primary dark:bg-white/[0.04]",
                )}
              >
                {item}
              </button>
            ))}
          </div>
          <div className="mt-3 rounded-2xl bg-sidebar-accent/60 p-3 text-sm text-sidebar-foreground/65 dark:bg-black/16">
            <div className="flex items-start justify-between gap-3">
              <span>To</span>
              <span className="text-right">
                <span className="block font-semibold text-sidebar-foreground/75">AMOTCX wallet</span>
              </span>
            </div>
            <div className="mt-2 flex justify-between gap-3">
              <span>Network</span>
              <span className="font-semibold">{target?.label ?? network.toUpperCase()}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-3 overflow-hidden rounded-[1.15rem] border border-sidebar-border/70 bg-white/62 p-3 shadow-sm dark:bg-black/14">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-sidebar-foreground">
              Verification
            </h3>
          </div>
          {isProcessing && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-100 dark:bg-emerald-400/10 dark:text-emerald-200 dark:ring-emerald-400/20">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Live
            </span>
          )}
        </div>

        <div className="relative mt-4 h-1.5 overflow-hidden rounded-full bg-sidebar-accent dark:bg-black/20">
          <m.div
            className="absolute inset-y-0 left-0 rounded-full bg-sidebar-primary"
            initial={false}
            animate={{ width: `${progressPercent}%` }}
            transition={{ duration: 0.28, ease: "easeOut" }}
          />
          {isProcessing && !prefersReducedMotion && (
            <m.div
              className="absolute inset-y-0 left-0 w-24 rounded-full bg-white/35 blur-sm"
              animate={{ x: ["-40%", "260%"] }}
              transition={{ duration: 1.35, repeat: Infinity, ease: "easeInOut" }}
            />
          )}
        </div>

        <div className="relative mt-4 grid grid-cols-4 gap-1">
          <span className="absolute left-[12.5%] right-[12.5%] top-3 h-px bg-sidebar-border/70 dark:bg-white/10" />
          {progressSteps.map((step, index) => {
            const state = getProgressState(index, status, connectedWallet.isCompatible);
            return (
              <div
                key={step.key}
                className={cn(
                  "relative text-center transition-all duration-200",
                  state === "complete" && "text-emerald-700 dark:text-emerald-200",
                  state === "active" && "text-sidebar-primary",
                  state === "pending" && "text-sidebar-foreground/45",
                )}
              >
                <span
                  className={cn(
                    "relative z-10 mx-auto flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold ring-1 transition-all duration-200",
                    state === "complete" && "bg-emerald-500 text-white ring-emerald-500/25",
                    state === "active" && "bg-sidebar-primary text-white shadow-[0_0_0_5px_rgba(16,185,129,0.12)] ring-sidebar-primary/25",
                    state === "pending" && "bg-sidebar-accent text-sidebar-foreground/45 ring-sidebar-border",
                  )}
                >
                  {state === "complete" ? <CheckCircle2 className="h-4 w-4" /> : index + 1}
                </span>
                <p className="mt-2 text-[10px] font-semibold leading-3 sm:text-xs sm:leading-4">{step.label}</p>
              </div>
            );
          })}
        </div>

        {txHash && target && (
          <Link href={`${target.explorerTxUrl}${txHash}`} target="_blank" className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-sidebar-accent px-3 py-1.5 text-xs font-semibold text-sidebar-foreground/60 underline-offset-4 hover:text-sidebar-primary hover:underline dark:bg-white/[0.04]">
            {truncateAddress(txHash)}
            <ExternalLink className="h-3.5 w-3.5" />
          </Link>
        )}
      </div>

      <AnimatePresence>
        {status === "success" && target && (
          <m.div
            initial={prefersReducedMotion ? false : { opacity: 0 }}
            animate={prefersReducedMotion ? undefined : { opacity: 1 }}
            exit={prefersReducedMotion ? undefined : { opacity: 0 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/45 p-3 backdrop-blur-sm sm:items-center"
          >
            <m.div
              initial={prefersReducedMotion ? false : { opacity: 0, y: 18, scale: 0.985 }}
              animate={prefersReducedMotion ? undefined : { opacity: 1, y: 0, scale: 1 }}
              exit={prefersReducedMotion ? undefined : { opacity: 0, y: 12, scale: 0.985 }}
              transition={{ duration: 0.24, ease: "easeOut" }}
              className="w-full max-w-md rounded-[1.5rem] border border-emerald-200/70 bg-white p-5 text-sidebar-foreground shadow-[0_30px_90px_-50px_rgba(0,0,0,0.6)] dark:border-emerald-400/15 dark:bg-[#06140d] dark:text-emerald-50"
            >
              <span className="relative mx-auto flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-emerald-500 text-white shadow-[0_16px_32px_-20px_rgba(16,185,129,0.9)]">
                {!prefersReducedMotion && (
                  <m.span
                    className="absolute inset-0 rounded-2xl bg-emerald-400/45"
                    animate={{ scale: [1, 1.55], opacity: [0.45, 0] }}
                    transition={{ duration: 1.1, repeat: 2, ease: "easeOut" }}
                  />
                )}
                <CheckCircle2 className="relative h-7 w-7" />
              </span>
              <div className="mt-4 text-center">
                <h3 className="text-xl font-semibold">Funds Added Successfully</h3>
                <p className="mt-1 text-sm text-sidebar-foreground/55 dark:text-emerald-50/60">Your AMOTCX balance has been updated.</p>
              </div>
              <div className="mt-5 rounded-2xl bg-sidebar-accent/60 p-4 text-sm dark:bg-white/[0.04]">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sidebar-foreground/55 dark:text-emerald-50/60">Amount deposited</span>
                  <span className="font-semibold">
                    {formatWalletUsdt(credited?.amount ?? numericAmount)} USDT
                  </span>
                </div>
                <div className="mt-3 flex items-center justify-between gap-3">
                  <span className="text-sidebar-foreground/55 dark:text-emerald-50/60">Network</span>
                  <span className="font-semibold">{target.label}</span>
                </div>
                {txHash && (
                  <Link href={`${target.explorerTxUrl}${txHash}`} target="_blank" className="mt-3 flex items-center justify-between gap-3 text-sidebar-primary underline-offset-4 hover:underline dark:text-emerald-200">
                    <span className="text-sidebar-foreground/55 no-underline dark:text-emerald-50/60">TX hash</span>
                    <span className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold">
                      {truncateAddress(txHash)}
                      <ExternalLink className="h-3.5 w-3.5" />
                    </span>
                  </Link>
                )}
              </div>
              <Button
                type="button"
                className="mt-5 h-12 w-full rounded-2xl bg-sidebar-primary text-white"
                onClick={() => {
                  setAmount("");
                  setStatus("idle");
                  setTxHash("");
                  setError(null);
                  setCredited(null);
                }}
              >
                Done
              </Button>
            </m.div>
          </m.div>
        )}
      </AnimatePresence>

      {visibleError && (
        <p className="mt-4 rounded-2xl bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800 ring-1 ring-rose-100 dark:bg-rose-400/10 dark:text-rose-100 dark:ring-rose-400/20">
          {visibleError}
        </p>
      )}

      <Button
        type="button"
        onClick={() => {
          if (hasPendingTx) {
            void retryVerification();
            return;
          }
          if (connectedWallet.isConnected && !connectedWallet.isCompatible) {
            void disconnectActiveWallet(true);
            return;
          }
          if (needsNetworkSwitch) {
            void switchNetworkFromButton();
            return;
          }
          void startDeposit();
        }}
        disabled={
          isProcessing ||
          isSwitchingChain ||
          checkingChain ||
          (!hasPendingTx && connectedWallet.isCompatible && !needsNetworkSwitch && !amountValid)
        }
        className="sticky bottom-3 z-20 mt-4 h-[52px] min-h-[52px] w-full rounded-2xl bg-sidebar-primary text-white shadow-[0_18px_34px_-24px_rgba(12,94,55,0.8)] transition-all duration-200 hover:scale-[1.01] hover:bg-sidebar-primary/90 active:scale-[0.985] disabled:scale-100 sm:static"
      >
        {isProcessing || isSwitchingChain ? (
          <span className="inline-flex items-center gap-2">
            <RefreshCw className="h-4 w-4 animate-spin" />
            {isSwitchingChain ? "Switching" : "Processing"}
          </span>
        ) : (
          <span className="inline-flex items-center gap-2">
            {actionLabel}
            <ArrowRight className="h-4 w-4" />
          </span>
        )}
      </Button>
    </section>
  );
}
