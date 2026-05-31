import DashboardLayout from "@/app/dashboard/layout";
import { CheckoutFlow } from "@/components/create-order/checkout-flow";

export default function CreateOrderPage() {
  return (
    <DashboardLayout>
      <CheckoutFlow />
    </DashboardLayout>
  );
}
