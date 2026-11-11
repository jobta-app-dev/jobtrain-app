"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import type { ActionState } from "@/lib/action-state";
import { parseReviewKey } from "@/lib/reviews";
import { createClient } from "@/lib/supabase/server";

export async function overrideAdminReview(key: unknown, status: unknown, reason: unknown): Promise<ActionState> {
  await requireRole("admin");
  const target = typeof key === "string" ? parseReviewKey(key) : null;
  if (!target || (status !== "pending" && status !== "approved" && status !== "rejected")) return { ok: false, message: "Choose a valid record and status." };
  const note = typeof reason === "string" ? reason.trim() : "";
  if (!note) return { ok: false, message: "Enter a reason for this override." };

  const supabase = await createClient();
  const result = target.kind === "attendance"
    ? await supabase.rpc("override_attendance_status", { p_attendance_id: target.id, p_status: status, p_reason: note })
    : await supabase.rpc("override_report_status", { p_report_id: target.id, p_status: status, p_reason: note });
  if (result.error) return { ok: false, message: result.error.message.includes("not found") ? "This record is no longer available." : "Could not save the override. Refresh and try again." };

  for (const path of ["/admin/attendance-reports", "/admin/logs", "/admin/dashboard", "/teacher/queue", "/mentor/queue", "/student/today", "/student/history", "/student/history/[date]"]) revalidatePath(path);
  return { ok: true, message: "Status override saved." };
}
