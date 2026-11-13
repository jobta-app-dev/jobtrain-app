"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import type { ActionState } from "@/lib/action-state";
import { createClient } from "@/lib/supabase/server";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function validDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function refreshPeriodViews() {
  for (const path of ["/admin/periods", "/profile", "/student/today", "/student/history", "/teacher/dashboard", "/teacher/queue", "/mentor/queue"]) revalidatePath(path);
}

export async function createTrainingPeriod(input: { name: string; startDate: string; endDate: string }): Promise<ActionState> {
  await requireRole("admin");
  const name = typeof input?.name === "string" ? input.name.trim() : "";
  if (!name || !validDate(input?.startDate) || !validDate(input?.endDate)) return { ok: false, message: "Enter a name and valid start and end dates." };
  if (input.startDate > input.endDate) return { ok: false, message: "End date must be on or after start date." };

  const supabase = await createClient();
  const { data, error } = await supabase.from("training_periods").insert({
    name, start_date: input.startDate, end_date: input.endDate,
  }).select("id").maybeSingle();
  if (error || !data) return { ok: false, message: "Could not create this training period. Check the details and try again." };
  refreshPeriodViews();
  return { ok: true, message: "Training period created." };
}

export async function activateTrainingPeriod(id: string): Promise<ActionState> {
  await requireRole("admin");
  if (!uuid.test(id)) return { ok: false, message: "Invalid training period." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_active_training_period", { p_period_id: id });
  if (error) return { ok: false, message: error.message.includes("not found") ? "Training period not found. Refresh and try again." : "Could not activate this training period. Refresh and try again." };
  refreshPeriodViews();
  return { ok: true, message: "Active training period updated." };
}

export async function updateTrainingPeriod(input: { id: string; name: string; startDate: string; endDate: string }): Promise<ActionState> {
  await requireRole("admin");
  const name = typeof input?.name === "string" ? input.name.trim() : "";
  if (!uuid.test(input?.id) || !name || !validDate(input?.startDate) || !validDate(input?.endDate) || input.startDate > input.endDate) return { ok: false, message: "Enter a name and valid date range." };
  const supabase = await createClient();
  const { data, error } = await supabase.from("training_periods").update({ name, start_date: input.startDate, end_date: input.endDate }).eq("id", input.id).select("id").maybeSingle();
  if (error || !data) return { ok: false, message: error?.message.includes("Periods with") ? "Dates are locked because this period has attendance or reports. You can still rename it." : "Could not save this period. Refresh and try again." };
  refreshPeriodViews();
  return { ok: true, message: "Training period updated." };
}

export async function deleteTrainingPeriod(id: string): Promise<ActionState> {
  await requireRole("admin");
  if (!uuid.test(id)) return { ok: false, message: "Invalid training period." };
  const supabase = await createClient();
  const { data, error } = await supabase.from("training_periods").delete().eq("id", id).select("id").maybeSingle();
  if (error || !data) return { ok: false, message: "Cannot delete this period. Active periods and periods with attendance or reports must be kept." };
  refreshPeriodViews();
  return { ok: true, message: "Training period deleted." };
}
