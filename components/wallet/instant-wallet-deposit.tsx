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
  Wallet,
  AlertCircle,
} from "lucide-react";
import { Buffer } from "buffer";
import { PublicKey, SystemProgram, Transaction, TransactionInstruction } from "@solana/web3.js";
import { AnimatePresence, m, useReducedMotion } from "framer-motion";
import { encodeFunctionData, parseUnits, type Address } from "viem";
import { base, bsc, mainnet } from "viem/chains";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { clearWalletOverviewCache, formatWalletUsdt, submitWalletDeposit, type WalletDepositNetwork } from "@/lib/db/wallet";
import { createClient as createSupabaseBrowserClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

type DepositTarget = {
  network: "bep20" | "erc20" | "base" | "sol";
  label: string;
  assetSymbol: "USDT" | "USDC";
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

const quickAmounts = [200, 500, 1000, 5000];
const pendingDepositStorageKey = "amotcx:pending-instant-deposit";
const tokenProgramId = new PublicKey("TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA");
const associatedTokenProgramId = new PublicKey("ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL");
const maxU64 = BigInt("18446744073709551615");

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

function formatQuickAmount(value: number) {
  if (value >= 1000) return `$${value / 1000}k`;
  return `$${value}`;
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
    return null;
  }

  return data.session?.access_token ?? null;
}

function getEvmNetworkName(chainId: number | null | undefined) {
  if (chainId === bsc.id) return "BNB Smart Chain";
  if (chainId === base.id) return "Base";
  if (chainId === mainnet.id) return "Ethereum Mainnet";
  return "selected network";
}

function getEvmViemChain(activeTarget: DepositTarget) {
  if (activeTarget.chainId === bsc.id) return bsc;
  if (activeTarget.chainId === base.id) return base;
  if (activeTarget.chainId === mainnet.id) return mainnet;
  return null;
}

function getClientSolanaRpcUrl() {
  return process.env.NEXT_PUBLIC_SOLANA_RPC_URL ?? "https://solana-rpc.publicnode.com";
}

async function getAssociatedTokenAddress(mint: PublicKey, owner: PublicKey) {
  const [address] = PublicKey.findProgramAddressSync(
    [owner.toBuffer(), tokenProgramId.toBuffer(), mint.toBuffer()],
    associatedTokenProgramId,
  );
  return address;
}

function createAssociatedTokenAccountInstruction(
  payer: PublicKey,
  associatedToken: PublicKey,
  owner: PublicKey,
  mint: PublicKey,
) {
  return new TransactionInstruction({
    programId: associatedTokenProgramId,
    keys: [
      { pubkey: payer, isSigner: true, isWritable: true },
      { pubkey: associatedToken, isSigner: false, isWritable: true },
      { pubkey: owner, isSigner: false, isWritable: false },
      { pubkey: mint, isSigner: false, isWritable: false },
      { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
      { pubkey: tokenProgramId, isSigner: false, isWritable: false },
    ],
  });
}

function createTokenTransferInstruction(source: PublicKey, destination: PublicKey, owner: PublicKey, amount: bigint) {
  if (amount < BigInt(0) || amount > maxU64) {
    throw new Error("Invalid Solana deposit amount.");
  }

  const data = new Uint8Array(9);
  const view = new DataView(data.buffer);
  view.setUint8(0, 3);
  view.setBigUint64(1, amount, true);

  return new TransactionInstruction({
    programId: tokenProgramId,
    keys: [
      { pubkey: source, isSigner: false, isWritable: true },
      { pubkey: destination, isSigner: false, isWritable: true },
      { pubkey: owner, isSigner: true, isWritable: false },
    ],
    data: Buffer.from(data),
  });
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

  if (/not configured in supportedNetworks|chains not explicitly configured|eip155:56|eip155:1|eip155:8453/i.test(details)) {
    return `${networkName} is not available in the wallet configuration. Reconnect your wallet and try again.`;
  }

  if (/4902|unrecognized chain|wallet_switchEthereumChain|switchChain|chain disconnected|chain not found/i.test(details)) {
    return `Switch to ${networkName} and try again.`;
  }

  if (/insufficient funds|transfer amount exceeds balance|execution reverted/i.test(details)) {
    return `Insufficient ${target?.assetSymbol ?? "USDT"} or gas balance for this deposit.`;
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

  const target = network === "bep20" || network === "erc20" || network === "base" || network === "sol" ? targets[network] : null;
  const targetAssetSymbol = target?.assetSymbol ?? (network === "base" ? "USDC" : "USDT");
  const primaryWallet = dynamic?.primaryWallet;
  const numericAmount = Number(amount);
  const amountValid = Number.isFinite(numericAmount) && numericAmount > 0;
  const expectedChain = network === "bep20" || network === "erc20" || network === "base" ? "EVM" : network === "sol" ? "SOL" : null;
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
      ? `Switch to a ${expectedChain === "EVM" ? "supported EVM" : "Solana"} wallet.`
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
  const currentStep = useMemo(() => {
    if (status === "success") return 4;
    if (isProcessing || hasPendingTx) return 3;
    if (connectedWallet.isConnected && connectedWallet.isCompatible) return 2;
    return 1;
  }, [connectedWallet.isConnected, connectedWallet.isCompatible, status, isProcessing, hasPendingTx]);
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
            ? `Deposit ${targetAssetSymbol}`
            : "Change wallet"
          : "Connect wallet";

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
      } catch {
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
    const maxAttempts = network === "sol" ? 120 : 45;
    const retryDelayMs = network === "sol" ? 1000 : 2000;

    for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
      try {
        const accessToken = await getSupabaseAccessToken();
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
        if (!canRetryVerification(message) || attempt === maxAttempts - 1) {
          throw new Error(message);
        }
        await new Promise((resolve) => window.setTimeout(resolve, retryDelayMs));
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
      const destinationAccount = await connection.getAccountInfo(destinationAta);
      if (!destinationAccount) {
        transaction.add(createAssociatedTokenAccountInstruction(owner, destinationAta, treasury, mint));
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (/403|access forbidden|fetch failed|failed to fetch|network/i.test(message)) {
        throw new Error("Could not prepare Solana deposit. Please try again in a few seconds.");
      }
      transaction.add(createAssociatedTokenAccountInstruction(owner, destinationAta, treasury, mint));
    }

    transaction.add(createTokenTransferInstruction(sourceAta, destinationAta, owner, rawAmount));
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
      setError(walletMismatchMessage ?? `Switch to a ${expectedChain === "EVM" ? "supported EVM" : "Solana"} wallet.`);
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
            <p className="mt-1 text-sm text-sidebar-foreground/55">Use Manual Deposit or choose another network</p>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="rounded-[1.35rem] border border-sidebar-border/70 bg-[linear-gradient(180deg,rgba(255,255,255,0.9),rgba(251,250,246,0.76))] p-3.5 shadow-[0_18px_48px_-40px_rgba(12,40,24,0.5)] backdrop-blur dark:border-emerald-400/15 dark:bg-[linear-gradient(180deg,rgba(255,255,255,0.055),rgba(255,255,255,0.025))] sm:rounded-[1.75rem] sm:p-5">
      <div className="flex items-start justify-between gap-3 mb-4">
        <div>
          <h2 className="text-lg font-bold text-sidebar-foreground sm:text-xl">
            Instant Deposit
          </h2>
        </div>
        <span className="inline-flex w-fit shrink-0 items-center gap-2 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-100 dark:bg-emerald-400/10 dark:text-emerald-200 dark:ring-emerald-400/20">
          {target?.label ?? network.toUpperCase()}
        </span>
      </div>

      {currentStep === 1 && (
        <div className="flex flex-col items-center justify-center py-6 text-center">
          <div className="relative mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-sidebar-primary/10 text-sidebar-primary ring-4 ring-sidebar-primary/5 dark:bg-white/[0.05] dark:text-emerald-400">
            <Wallet className="h-7 w-7 animate-pulse" />
          </div>
          <h3 className="text-lg font-bold text-foreground">
            {!connectedWallet.isConnected ? "Connect Wallet" : "Compatible Wallet Required"}
          </h3>
          <p className="mt-2 max-w-[280px] text-xs font-semibold text-muted-foreground leading-relaxed">
            {!connectedWallet.isConnected
              ? "Connect your Web3 wallet to authorize instant deposits."
              : walletMismatchMessage || `Switch to a ${expectedChain === "EVM" ? "supported EVM" : "Solana"} wallet.`}
          </p>

          <div className="mt-6 flex w-full max-w-[240px] flex-col gap-2">
            <Button
              type="button"
              onClick={() => {
                if (primaryWallet) {
                  disconnectActiveWallet(true);
                  return;
                }
                dynamic?.setShowAuthFlow(true);
              }}
              disabled={!dynamicEnvironmentId || isProcessing}
              className="h-11 w-full rounded-2xl bg-sidebar-primary hover:bg-sidebar-primary/95 text-white font-bold active:scale-[0.98] transition-transform"
            >
              {!connectedWallet.isConnected ? "Connect Wallet" : "Switch Wallet"}
            </Button>
            {connectedWallet.isConnected && (
              <Button
                type="button"
                variant="outline"
                onClick={() => disconnectActiveWallet(false)}
                className="h-11 w-full rounded-2xl border-border/80 text-muted-foreground font-semibold active:scale-[0.98] transition-transform"
              >
                Disconnect
              </Button>
            )}
          </div>
        </div>
      )}

      {currentStep === 2 && (
        <div className="space-y-4">
          <div className="flex items-center justify-between rounded-xl bg-secondary/50 dark:bg-white/[0.03] px-3 py-2 border border-border/40 dark:border-white/5">
            <div className="flex items-center gap-2 min-w-0">
              <span className="relative flex h-2 w-2 shrink-0">
                <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75 animate-ping" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
              </span>
              <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Wallet Connected</span>
              <span className="financial-nums text-[11px] font-bold text-foreground bg-background dark:bg-white/[0.05] px-1.5 py-0.5 rounded border border-border/50 dark:border-white/5 truncate">
                {truncateAddress(connectedWallet.walletAddress)}
              </span>
            </div>
            <button
              type="button"
              onClick={() => disconnectActiveWallet(false)}
              className="text-xs font-bold text-rose-500 hover:text-rose-600 transition-colors"
            >
              Disconnect
            </button>
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground" htmlFor="instant-deposit-amount">
                Deposit Amount
              </label>
            </div>
            <div className="relative mt-2">
              <Input
                id="instant-deposit-amount"
                inputMode="decimal"
                value={amount}
                onChange={(event) => {
                  setAmount(event.target.value.replace(/[^0-9.]/g, ""));
                  if (status === "idle") setError(null);
                }}
                placeholder={`0.00`}
                className="financial-nums h-13 rounded-2xl border-sidebar-border bg-white/90 dark:bg-black/20 px-4 text-xl font-semibold shadow-inner focus-visible:ring-sidebar-primary/20"
              />
              <div className="absolute right-3.5 top-1/2 -translate-y-1/2 text-sm font-black text-muted-foreground/60">
                {targetAssetSymbol}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-4 gap-1.5 sm:gap-2">
            {quickAmounts.map((item) => (
              <button
                type="button"
                key={item}
                onClick={() => setAmount(String(item))}
                className={cn(
                  "financial-nums rounded-xl border px-1 py-2 text-[11px] font-bold transition-all duration-200 active:scale-[0.96] sm:text-xs",
                  amount === String(item)
                    ? "border-sidebar-primary bg-sidebar-primary text-white shadow-md shadow-sidebar-primary/10"
                    : "border-border bg-white dark:bg-white/[0.04] text-muted-foreground hover:border-sidebar-primary/30 hover:text-foreground",
                )}
              >
                +{formatQuickAmount(item)}
              </button>
            ))}
          </div>

          <div className="rounded-xl bg-secondary/30 dark:bg-black/10 border border-border/40 p-3 text-xs text-muted-foreground font-semibold space-y-2">
            <div className="flex justify-between">
              <span>Destination workspace</span>
              <span className="font-bold text-foreground">AMOTCX balance</span>
            </div>
            <div className="flex justify-between">
              <span>Active Network</span>
              <span className="font-bold text-foreground">{target?.label ?? network.toUpperCase()}</span>
            </div>
          </div>

          {visibleError && (
            <p className="rounded-xl bg-rose-50 px-3 py-2.5 text-xs font-semibold text-rose-800 ring-1 ring-rose-100 dark:bg-rose-400/10 dark:text-rose-100 dark:ring-rose-400/20">
              {visibleError}
            </p>
          )}

          <Button
            type="button"
            onClick={() => {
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
              (!needsNetworkSwitch && !amountValid)
            }
            className="w-full h-11 rounded-2xl bg-sidebar-primary hover:bg-sidebar-primary/90 text-white font-bold active:scale-[0.985] shadow-lg shadow-sidebar-primary/10 transition-transform"
          >
            {isSwitchingChain ? (
              <span className="inline-flex items-center gap-1.5">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Switching Network
              </span>
            ) : needsNetworkSwitch ? (
              `Switch Network to ${expectedNetworkName}`
            ) : (
              `Deposit ${amountValid ? amount : ""} ${targetAssetSymbol}`
            )}
          </Button>
        </div>
      )}

      {currentStep === 3 && (
        <div className="py-2 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-foreground">
                {status === "error" ? "Verification Interrupted" : "Verifying Deposit"}
              </h3>
              <p className="mt-0.5 text-xs text-muted-foreground font-semibold">
                {status === "error" ? "Please retry verification below." : "Do not close this page."}
              </p>
            </div>
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-sidebar-primary/10 text-sidebar-primary dark:bg-white/[0.05]">
              {status === "error" ? (
                <AlertCircle className="h-4 w-4 text-rose-500" />
              ) : (
                <Loader2 className="h-4 w-4 animate-spin" />
              )}
            </div>
          </div>

          <div className="relative h-1.5 overflow-hidden rounded-full bg-secondary dark:bg-black/20">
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

          <div className="space-y-3">
            {progressSteps.map((step, index) => {
              const state = getProgressState(index, status, connectedWallet.isCompatible);
              return (
                <div key={step.key} className="flex items-center justify-between text-xs font-semibold">
                  <div className="flex items-center gap-3">
                    <span
                      className={cn(
                        "flex h-5 w-5 items-center justify-center rounded-full text-[9px] font-extrabold ring-1 transition-all duration-200",
                        state === "complete" && "bg-emerald-500 text-white ring-emerald-500/25",
                        state === "active" && "bg-sidebar-primary text-white shadow-[0_0_0_4px_rgba(16,185,129,0.12)] ring-sidebar-primary/25",
                        state === "pending" && "bg-secondary text-muted-foreground ring-border",
                      )}
                    >
                      {state === "complete" ? <CheckCircle2 className="h-3 w-3" /> : index + 1}
                    </span>
                    <span
                      className={cn(
                        "transition-colors duration-200",
                        state === "complete" && "text-foreground",
                        state === "active" && "text-sidebar-primary font-bold",
                        state === "pending" && "text-muted-foreground/60",
                      )}
                    >
                      {step.label}
                    </span>
                  </div>
                  {state === "active" && (
                    <span className="text-[9px] font-extrabold uppercase text-sidebar-primary tracking-wider animate-pulse">Checking</span>
                  )}
                  {state === "complete" && (
                    <span className="text-[9px] font-extrabold uppercase text-emerald-500 tracking-wider">Done</span>
                  )}
                </div>
              );
            })}
          </div>

          {txHash && target && (
            <div className="flex items-center justify-between rounded-xl bg-secondary/50 dark:bg-white/[0.03] p-3 border border-border/50 dark:border-white/5">
              <span className="text-xs font-bold text-muted-foreground">Transaction Hash</span>
              <Link
                href={`${target.explorerTxUrl}${txHash}`}
                target="_blank"
                className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-sidebar-primary underline-offset-4 hover:underline"
              >
                {truncateAddress(txHash)}
                <ExternalLink className="h-3 w-3" />
              </Link>
            </div>
          )}

          {visibleError && (
            <p className="rounded-xl bg-rose-50 px-3 py-2.5 text-xs font-semibold text-rose-800 ring-1 ring-rose-100 dark:bg-rose-400/10 dark:text-rose-100 dark:ring-rose-400/20">
              {visibleError}
            </p>
          )}

          {status === "error" && (
            <Button
              type="button"
              onClick={retryVerification}
              className="w-full h-11 rounded-2xl bg-sidebar-primary hover:bg-sidebar-primary/90 text-white font-bold active:scale-[0.985] shadow-lg shadow-sidebar-primary/10 transition-transform"
            >
              Retry Verification
            </Button>
          )}
        </div>
      )}

      {currentStep === 4 && (
        <div className="flex flex-col items-center justify-center py-6 text-center">
          <div className="relative mb-5 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500 text-white shadow-xl shadow-emerald-500/20 ring-4 ring-emerald-500/10">
            <svg
              className="h-8 w-8 text-white"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth="3"
            >
              <m.path
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 0.35, ease: "easeOut", delay: 0.15 }}
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M5 13l4 4L19 7"
              />
            </svg>
          </div>
          <h3 className="text-lg font-black tracking-tight text-foreground">Deposit Confirmed</h3>
          <p className="mt-1.5 max-w-[260px] text-xs font-semibold text-muted-foreground leading-relaxed">
            Your instant deposit has been verified and credited to your balance.
          </p>

          <div className="mt-5 w-full rounded-2xl bg-secondary/40 dark:bg-white/[0.03] border border-border/40 p-4 text-xs font-bold text-muted-foreground space-y-2.5">
            <div className="flex items-center justify-between">
              <span>Amount Deposited</span>
              <span className="financial-nums font-black text-foreground text-sm">
                {formatWalletUsdt(credited?.amount ?? numericAmount)} {targetAssetSymbol}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span>Network</span>
              <span className="font-extrabold text-foreground">{target?.label ?? network.toUpperCase()}</span>
            </div>
            {txHash && target && (
              <div className="flex items-center justify-between border-t border-border/40 pt-2.5">
                <span>Transaction Hash</span>
                <Link href={`${target.explorerTxUrl}${txHash}`} target="_blank" className="inline-flex items-center gap-1 text-sidebar-primary font-mono font-semibold">
                  {truncateAddress(txHash)}
                  <ExternalLink className="h-3 w-3" />
                </Link>
              </div>
            )}
          </div>

          <div className="mt-6 w-full">
            <Button
              type="button"
              onClick={() => {
                setAmount("");
                setStatus("idle");
                setTxHash("");
                setError(null);
                setCredited(null);
              }}
              className="h-11 w-full rounded-2xl bg-sidebar-primary hover:bg-sidebar-primary/95 text-white font-bold active:scale-[0.985] shadow-lg shadow-sidebar-primary/10 transition-transform"
            >
              Done
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
