"use client";

import type { ReactNode } from "react";
import { DynamicContextProvider } from "@dynamic-labs/sdk-react-core";
import { EthereumWalletConnectors } from "@dynamic-labs/ethereum";
import { SolanaWalletConnectors } from "@dynamic-labs/solana";

const dynamicEnvironmentId = process.env.NEXT_PUBLIC_DYNAMIC_ENVIRONMENT_ID;
const fallbackEnvironmentId = "00000000-0000-0000-0000-000000000000";
const ethereumRpcUrl = process.env.NEXT_PUBLIC_ETHEREUM_RPC_URL ?? "https://ethereum-rpc.publicnode.com";
const bscRpcUrl = process.env.NEXT_PUBLIC_BSC_RPC_URL ?? "https://bsc-dataseed.binance.org";
const baseRpcUrl = process.env.NEXT_PUBLIC_BASE_RPC_URL ?? "https://mainnet.base.org";

const evmNetworks = [
  {
    blockExplorerUrls: ["https://etherscan.io"],
    chainId: 1,
    iconUrls: [],
    name: "Ethereum",
    nativeCurrency: {
      decimals: 18,
      name: "Ether",
      symbol: "ETH",
    },
    networkId: 1,
    rpcUrls: [ethereumRpcUrl],
    vanityName: "Ethereum Mainnet",
  },
  {
    blockExplorerUrls: ["https://bscscan.com"],
    chainId: 56,
    iconUrls: [],
    name: "BNB Smart Chain",
    nativeCurrency: {
      decimals: 18,
      name: "BNB",
      symbol: "BNB",
    },
    networkId: 56,
    rpcUrls: [bscRpcUrl],
    vanityName: "BNB Smart Chain",
  },
  {
    blockExplorerUrls: ["https://basescan.org"],
    chainId: 8453,
    iconUrls: ["/chains/base.svg"],
    name: "Base",
    nativeCurrency: {
      decimals: 18,
      name: "Ether",
      symbol: "ETH",
    },
    networkId: 8453,
    rpcUrls: [baseRpcUrl],
    vanityName: "Base",
  },
];

export function DynamicWalletProvider({ children }: { children: ReactNode }) {
  return (
    <DynamicContextProvider
      settings={{
        environmentId: dynamicEnvironmentId ?? fallbackEnvironmentId,
        appName: "AMOTCX",
        appLogoUrl: "/brand-logo.png",
        walletConnectors: [EthereumWalletConnectors, SolanaWalletConnectors],
        walletConnectPreferredChains: ["eip155:56", "eip155:8453", "eip155:1"],
        mobileExperience: "redirect",
        overrides: {
          evmNetworks,
        },
      }}
    >
      {children}
    </DynamicContextProvider>
  );
}
