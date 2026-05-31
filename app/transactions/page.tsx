import DashboardLayout from "@/app/dashboard/layout";
import TransactionsPage from "@/app/dashboard/transactions/page";

export default function TransactionsRoute() {
  return (
    <DashboardLayout>
      <TransactionsPage />
    </DashboardLayout>
  );
}
