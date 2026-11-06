import { redirect } from "next/navigation";
import { RegistrationForm } from "@/components/auth/registration-form";
import { getCurrentProfile } from "@/lib/auth";
import { homeForProfile } from "@/lib/roles";
import { createClient } from "@/lib/supabase/server";

export const instant = false;

export default async function StudentRegistrationPage() {
  const profile = await getCurrentProfile();
  if (profile) redirect(homeForProfile(profile));

  const supabase = await createClient();
  const [{ data: classes }, { data: workshops }] = await Promise.all([
    supabase.from("classes").select("id, name").order("name"),
    supabase.from("workshops").select("id, name").order("name"),
  ]);

  return <RegistrationForm role="student" classes={classes ?? []} workshops={workshops ?? []} />;
}
