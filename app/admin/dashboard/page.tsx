import { RoleHome } from "@/components/workspace/role-home";
import { requireRole } from "@/lib/auth";

export const instant = false;

export default async function AdminDashboardPage() {
  const profile = await requireRole("admin");
  return <RoleHome profile={profile} title="Admin Dashboard" />;
}
