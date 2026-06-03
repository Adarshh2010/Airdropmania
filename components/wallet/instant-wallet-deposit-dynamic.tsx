"use client";

import { DynamicWalletProvider } from "@/components/dynamic-wallet-provider";
import {
  InstantWalletDeposit,
  type InstantWalletDepositProps,
} from "@/components/wallet/instant-wallet-deposit";

export function InstantWalletDepositDynamic(props: InstantWalletDepositProps) {
  return (
    <DynamicWalletProvider>
      <InstantWalletDeposit {...props} />
    </DynamicWalletProvider>
  );
}
