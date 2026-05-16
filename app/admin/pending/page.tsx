'use client'

import { PageHeader } from '@/components/admin/page-header'
import { PendingOrdersWorkbench } from '@/components/admin/pending-orders-workbench'

export default function AdminPendingPage() {
  return (
    <>
      <PageHeader
        title="Pending orders"
        description="Dense workbench for verification. Actions update Supabase instantly."
      />
      <PendingOrdersWorkbench />
    </>
  )
}
