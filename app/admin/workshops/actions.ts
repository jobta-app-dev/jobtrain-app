"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import type { ActionState } from "@/lib/action-state";
import { createClient } from "@/lib/supabase/server";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function refreshWorkshopViews() {
  for (const path of ["/admin/workshops", "/admin/users", "/profile", "/mentor/queue", "/mentor/students", "/student/today", "/student/history"]) revalidatePath(path);
}

export async function saveWorkshop(input: { id?: string; name: string; address: string; mentorId: string | null }): Promise<ActionState> {
  await requireRole("admin");
  if (!input || typeof input !== "object") return { ok: false, message: "Enter valid workshop details." };
  const name = typeof input.name === "string" ? input.name.trim() : "";
  const address = typeof input.address === "string" ? input.address.trim() : "";
  if (!name || !address || (input.id && !uuid.test(input.id)) || (input.mentorId !== null && !uuid.test(input.mentorId))) {
    return { ok: false, message: "Enter a workshop name and address." };
  }
  const supabase = await createClient();
  let result;
  if (input.id) {
    const current = await supabase.from("workshops").select("mentor_id").eq("id", input.id).maybeSingle();
    if (current.error) return { ok: false, message: "Could not load this workshop. Refresh and try again." };
    if (!current.data) return { ok: false, message: "Workshop not found. Refresh and try again." };
    const update: { name: string; address: string; mentor_id?: string | null } = { name, address };
    if (current.data.mentor_id !== input.mentorId) update.mentor_id = input.mentorId;
    result = await supabase.from("workshops").update(update).eq("id", input.id).select("id").maybeSingle();
  } else {
    result = await supabase.from("workshops").insert({ name, address, mentor_id: input.mentorId }).select("id").maybeSingle();
  }
  if (result.error) return { ok: false, message: result.error.code === "23505" ? "That mentor is already assigned to another workshop." : "Could not save this workshop. Choose an active mentor and try again." };
  if (!result.data) return { ok: false, message: "Workshop not found. Refresh and try again." };
  refreshWorkshopViews();
  return { ok: true, message: input.id ? "Workshop updated." : "Workshop created." };
}

export async function deleteWorkshop(id: string): Promise<ActionState> {
  await requireRole("admin");
  if (!uuid.test(id)) return { ok: false, message: "Invalid workshop." };
  const supabase = await createClient();
  const { count, error: countError } = await supabase.from("profiles").select("id", { count: "exact", head: true }).eq("role", "student").eq("workshop_id", id);
  if (countError) return { ok: false, message: "Could not check whether this workshop still has students." };
  if (count) return { ok: false, message: "This workshop has students and cannot be deleted." };
  const { data, error } = await supabase.from("workshops").delete().eq("id", id).select("id").maybeSingle();
  if (error) return { ok: false, message: error.code === "23503" ? "This workshop still has assigned records and cannot be deleted." : "Could not delete this workshop. Try again." };
  if (!data) return { ok: false, message: "Workshop not found. Refresh and try again." };
  refreshWorkshopViews();
  return { ok: true, message: "Workshop deleted." };
}
