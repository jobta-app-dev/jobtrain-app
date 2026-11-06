import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { homeForProfile, type Profile } from "@/lib/roles";

export async function getCurrentProfile(): Promise<Profile | null> {
  await connection();
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  return profile?.deleted ? null : profile;
}

export async function requireRole(role: Profile["role"]) {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (profile.role === "teacher" && profile.status !== "active") {
    redirect("/pending-approval");
  }
  if (profile.status !== "active") redirect("/login");
  if (profile.role !== role) redirect(homeForProfile(profile));
  return profile;
}
