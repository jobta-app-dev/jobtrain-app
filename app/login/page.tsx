import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth/login-form";
import { getCurrentProfile } from "@/lib/auth";
import { homeForProfile } from "@/lib/roles";

export const instant = false;

export default async function LoginPage() {
  const profile = await getCurrentProfile();
  if (profile) redirect(homeForProfile(profile));
  return <LoginForm />;
}
