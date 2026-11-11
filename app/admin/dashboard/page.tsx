import { AdminDashboard } from "@/components/admin/admin-dashboard";
import { getAdminDashboardData } from "@/lib/admin-dashboard-data";

export const instant = false;

export default async function AdminDashboardPage() {
  return <AdminDashboard data={await getAdminDashboardData()} />;
}
