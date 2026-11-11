"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import type { ActionState } from "@/lib/action-state";
import { createClient } from "@/lib/supabase/server";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const message = (code?: string) => code === "23505" ? "That name is already used." : code === "23503" ? "This record is still assigned and cannot be deleted." : "Could not save the academic setup. Try again.";

export async function saveMajor(input: { id?: string; name: string }): Promise<ActionState> {
  await requireRole("admin");
  if (!input || typeof input !== "object") return { ok: false, message: "Enter a valid major name." };
  const name = typeof input?.name === "string" ? input.name.trim() : "";
  if (!name || name.length > 120 || (input.id && !uuid.test(input.id))) return { ok: false, message: "Enter a valid major name." };
  const supabase = await createClient();
  const result = input.id
    ? await supabase.from("majors").update({ name }).eq("id", input.id).select("id").maybeSingle()
    : await supabase.from("majors").insert({ name }).select("id").maybeSingle();
  if (result.error) return { ok: false, message: message(result.error.code) };
  if (!result.data) return { ok: false, message: "Major not found. Refresh and try again." };
  revalidatePath("/admin/classes");
  return { ok: true, message: input.id ? "Major updated." : "Major created." };
}

export async function deleteMajor(id: string): Promise<ActionState> {
  await requireRole("admin");
  if (!uuid.test(id)) return { ok: false, message: "Invalid major." };
  const supabase = await createClient();
  const { count, error: countError } = await supabase.from("classes").select("id", { count: "exact", head: true }).eq("major_id", id);
  if (countError) return { ok: false, message: "Could not check this major's classes." };
  if (count) return { ok: false, message: "Move its classes to another major before deleting it." };
  const { data, error } = await supabase.from("majors").delete().eq("id", id).select("id").maybeSingle();
  if (error) return { ok: false, message: message(error.code) };
  if (!data) return { ok: false, message: "Major not found. Refresh and try again." };
  revalidatePath("/admin/classes");
  return { ok: true, message: "Major deleted." };
}

export async function saveClass(input: { id?: string; name: string; majorId: string; teacherIds: string[] }): Promise<ActionState> {
  await requireRole("admin");
  if (!input || typeof input !== "object") return { ok: false, message: "Enter valid class details." };
  const name = typeof input?.name === "string" ? input.name.trim() : "";
  if (!name || name.length > 120 || !uuid.test(input.majorId) || !Array.isArray(input.teacherIds) || !input.teacherIds.length
      || input.teacherIds.some((id) => !uuid.test(id)) || (input.id && !uuid.test(input.id))) {
    return { ok: false, message: "Enter a class name, choose a major, and assign at least one active teacher." };
  }
  const { error } = await (await createClient()).rpc("save_class_with_teachers", {
    p_class_id: input.id ?? null, p_name: name, p_major_id: input.majorId, p_teacher_ids: input.teacherIds,
  });
  if (error) return { ok: false, message: error.code === "23505" ? "That class name is already used in this major." : "Could not save this class. Check the major and active teacher assignments." };
  revalidatePath("/admin/classes");
  revalidatePath("/admin/users");
  revalidatePath("/profile");
  revalidatePath("/teacher/students");
  return { ok: true, message: input.id ? "Class updated." : "Class created." };
}

export async function deleteClass(id: string): Promise<ActionState> {
  await requireRole("admin");
  if (!uuid.test(id)) return { ok: false, message: "Invalid class." };
  const supabase = await createClient();
  const [{ count: studentCount, error: studentError }, { count: requestCount, error: requestError }] = await Promise.all([
    supabase.from("profiles").select("id", { count: "exact", head: true }).eq("role", "student").eq("class_id", id),
    supabase.from("teacher_requested_classes").select("id", { count: "exact", head: true }).eq("class_id", id),
  ]);
  if (studentError || requestError) return { ok: false, message: "Could not check whether this class is still assigned." };
  if (studentCount) return { ok: false, message: "This class has students and cannot be deleted." };
  if (requestCount) return { ok: false, message: "This class is still listed in teacher requests and cannot be deleted." };
  const { data, error } = await supabase.from("classes").delete().eq("id", id).select("id").maybeSingle();
  if (error) return { ok: false, message: message(error.code) };
  if (!data) return { ok: false, message: "Class not found. Refresh and try again." };
  revalidatePath("/admin/classes");
  return { ok: true, message: "Class deleted." };
}
