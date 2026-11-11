import { ResetPassword } from "@/components/auth/reset-password";
import { getCurrentProfile } from "@/lib/auth";

export const instant = false;

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const params = await searchParams;
  const profile = await getCurrentProfile();
  const invalid = params.error === "invalid";
  return <ResetPassword available={Boolean(profile) && !invalid} invalid={invalid} />;
}
