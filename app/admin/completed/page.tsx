'use client'

import { PageHeader } from '@/components/admin/page-header'
import { OrdersArchiveTable } from '@/components/admin/orders-archive-table'

export default function AdminCompletedPage() {
  return (
    <>
      <PageHeader
        title="Completed orders"
        description="All successfully settled OTC transactions."
      />
      <OrdersArchiveTable statuses={['completed']} emptyLabel="No completed orders yet" />
    </>
  )
}
