import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthCard } from "@/components/auth/auth-card";
import { Button } from "@/components/ui/button";
import { getCurrentProfile } from "@/lib/auth";

export const instant = false;

export default async function PendingApprovalPage() {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (profile.role !== "teacher") redirect("/");
  if (profile.status === "active") redirect("/teacher/dashboard");

  const rejected = profile.status === "rejected";
  return (
    <AuthCard
      title={rejected ? "Request not approved" : "Pending approval"}
      description={rejected
        ? "Your teacher request was not approved. Contact an administrator if you need more information."
        : "Your teacher request is waiting for an administrator to review it."}
    >
      <Button render={<Link href="/profile" />} nativeButton={false} className="w-full">Go to Profile</Button>
    </AuthCard>
  );
}
