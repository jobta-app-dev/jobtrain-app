import { redirect } from "next/navigation";
import { RoleChoice } from "@/components/auth/role-choice";
import { getCurrentProfile } from "@/lib/auth";
import { homeForProfile } from "@/lib/roles";

export const instant = false;

export default async function RegisterPage() {
  const profile = await getCurrentProfile();
  if (profile) redirect(homeForProfile(profile));
  return <RoleChoice />;
}
