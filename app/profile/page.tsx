import DashboardLayout from "@/app/dashboard/layout";
import ProfilePage from "@/app/dashboard/profile/page";

export default function ProfileRoute() {
  return (
    <DashboardLayout>
      <ProfilePage />
    </DashboardLayout>
  );
}
