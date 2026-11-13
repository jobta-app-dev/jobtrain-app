"use server";

import { createClient } from "@/lib/supabase/server";
import { homeForProfile, type Profile } from "@/lib/roles";
import type { ActionState } from "@/lib/action-state";

export type PasswordResult = ActionState & { home?: string };

export async function updateOwnPassword(password: string): Promise<PasswordResult> {
  if (typeof password !== "string" || password.length < 8 || password.length > 72) return { ok: false, message: "Use a password between 8 and 72 characters." };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, message: "This reset link is invalid or expired." };
  const { data: profile } = await supabase.from("profiles").select("role, status, deleted").eq("id", user.id).maybeSingle();
  if (!profile || profile.deleted) return { ok: false, message: "This account cannot access the app." };
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { ok: false, message: "Could not update the password. Generate a new reset link and try again." };
  const home = profile.role === "teacher" && profile.status !== "active" ? "/pending-approval" : homeForProfile(profile as Profile);
  return { ok: true, message: "Password updated.", home };
}
