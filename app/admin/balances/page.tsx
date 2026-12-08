'use client'

import { PageHeader } from '@/components/admin/page-header'
import { WalletAdjustPanel } from '@/components/admin/wallet-adjust-panel'

export default function AdminBalancesPage() {
  return (
    <>
      <PageHeader
        title="Add / deduct funds"
        description="Credit or debit any user's USDT wallet. Every change is atomic and written to their ledger with your note."
      />
      <WalletAdjustPanel />
    </>
  )
}
