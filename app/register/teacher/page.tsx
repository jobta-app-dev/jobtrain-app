import { redirect } from "next/navigation";
import { RegistrationForm } from "@/components/auth/registration-form";
import { getCurrentProfile } from "@/lib/auth";
import { homeForProfile } from "@/lib/roles";
import { createClient } from "@/lib/supabase/server";

export const instant = false;

export default async function TeacherRegistrationPage() {
  const profile = await getCurrentProfile();
  if (profile) redirect(homeForProfile(profile));

  const supabase = await createClient();
  const { data: classes } = await supabase.from("classes").select("id, name").order("name");
  return <RegistrationForm role="teacher" classes={classes ?? []} workshops={[]} />;
}
