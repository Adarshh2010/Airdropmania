import DashboardLayout from "@/app/dashboard/layout";
import PaymentMethodsPage from "@/app/dashboard/payment-methods/page";

export default function PaymentMethodsRoute() {
  return (
    <DashboardLayout>
      <PaymentMethodsPage />
    </DashboardLayout>
  );
}
