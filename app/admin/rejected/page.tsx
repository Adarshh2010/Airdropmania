'use client'

import { PageHeader } from '@/components/admin/page-header'
import { OrdersArchiveTable } from '@/components/admin/orders-archive-table'

export default function AdminRejectedPage() {
  return (
    <>
      <PageHeader
        title="Rejected orders"
        description="Orders that were declined during verification."
      />
      <OrdersArchiveTable statuses={['rejected']} emptyLabel="No rejected orders" />
    </>
  )
}
