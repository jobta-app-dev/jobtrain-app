import { RoleHome } from "@/components/workspace/role-home";
import { requireRole } from "@/lib/auth";

export const instant = false;

export default async function MentorQueuePage() {
  const profile = await requireRole("mentor");
  return <RoleHome profile={profile} title="Review Queue" />;
}
