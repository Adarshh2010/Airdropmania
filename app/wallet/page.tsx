import DashboardLayout from "@/app/dashboard/layout";
import DashboardWalletPage from "@/app/dashboard/wallet/page";

export default function WalletRoute() {
  return (
    <DashboardLayout>
      <DashboardWalletPage />
    </DashboardLayout>
  );
}
