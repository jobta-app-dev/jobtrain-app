"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { ActionState } from "@/lib/action-state";

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

export async function updateStudentProfile(_state: ActionState, formData: FormData): Promise<ActionState> {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { ok: false, message: "Sign in to update your profile." };

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();
  if (profileError || !profile || profile.role !== "student" || profile.status !== "active" || profile.deleted) {
    return { ok: false, message: "An active student account is required." };
  }

  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!name) return { ok: false, message: "Enter your name." };
  if (!/^[^\s@]+@[^\s@]+$/.test(email)) return { ok: false, message: "Enter a valid email address." };

  if (name !== profile.name) {
    const { error } = await supabase.from("profiles").update({ name }).eq("id", profile.id);
    if (error) return { ok: false, message: "Could not save your name. Try again." };
  }

  if (email !== profile.email) {
    const { error } = await supabase.auth.updateUser({ email });
    if (error) {
      const reason = error.message.toLowerCase().includes("invalid")
        ? "Supabase Auth rejected this email address."
        : "Supabase Auth could not process this email change.";
      return { ok: false, message: name !== profile.name ? `Your name was saved, but ${reason}` : reason };
    }
  }

  revalidatePath("/profile");
  return { ok: true, message: "Profile updated." };
}
