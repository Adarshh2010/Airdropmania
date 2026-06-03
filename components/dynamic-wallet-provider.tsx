"use client";

import type { ReactNode } from "react";
import { DynamicContextProvider } from "@dynamic-labs/sdk-react-core";
import { EthereumWalletConnectors } from "@dynamic-labs/ethereum";
import { SolanaWalletConnectors } from "@dynamic-labs/solana";

const dynamicEnvironmentId = process.env.NEXT_PUBLIC_DYNAMIC_ENVIRONMENT_ID;
const fallbackEnvironmentId = "00000000-0000-0000-0000-000000000000";

export function DynamicWalletProvider({ children }: { children: ReactNode }) {
  return (
    <DynamicContextProvider
      settings={{
        environmentId: dynamicEnvironmentId ?? fallbackEnvironmentId,
        appName: "AMOTCX",
        appLogoUrl: "/brand-logo.png",
        walletConnectors: [EthereumWalletConnectors, SolanaWalletConnectors],
        walletConnectPreferredChains: ["eip155:56", "eip155:1"],
      }}
    >
      {children}
    </DynamicContextProvider>
  );
}
