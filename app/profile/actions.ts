"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { ActionState } from "@/lib/action-state";

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  revalidatePath("/", "layout");
  redirect("/login");
}

export async function updateOwnProfile(_state: ActionState, formData: FormData): Promise<ActionState> {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { ok: false, message: "Sign in to update your profile." };

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();
  if (profileError || !profile || !["student", "teacher", "mentor", "admin"].includes(profile.role) || profile.status !== "active" || profile.deleted) {
    return { ok: false, message: "An active account is required." };
  }

  const name = String(formData.get("name") ?? "").trim();
  if (!name) return { ok: false, message: "Enter your name." };

  if (name !== profile.name) {
    const { data: saved, error } = await supabase.from("profiles").update({ name }).eq("id", profile.id).select("id").maybeSingle();
    if (error || !saved) return { ok: false, message: "Could not save your name. Try again." };
  }

  revalidatePath("/", "layout");
  return { ok: true, message: "Profile updated." };
}
