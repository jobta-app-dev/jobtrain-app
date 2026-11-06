import { RoleHome } from "@/components/workspace/role-home";
import { requireRole } from "@/lib/auth";

export const instant = false;

export default async function TeacherDashboardPage() {
  const profile = await requireRole("teacher");
  return <RoleHome profile={profile} title="Dashboard" />;
}
