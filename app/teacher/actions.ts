"use server";

import { revalidatePath } from "next/cache";
import { getReviewActor } from "@/lib/reviewer-data";
import { parseReviewKey } from "@/lib/reviews";
import type { ActionState } from "@/lib/action-state";

export type ReviewResult = ActionState & { conflict?: boolean };
type TeacherClient = Awaited<ReturnType<typeof getReviewActor>>["supabase"];

async function decide(supabase: TeacherClient, key: string, status: "approved" | "rejected", note: string): Promise<ReviewResult> {
  const target = parseReviewKey(key);
  if (!target) return { ok: false, message: "Choose a valid review item." };
  const readRecord = () => supabase.from("review_queue").select("status, reviewed_by").eq("kind", target.kind).eq("id", target.id).maybeSingle();
  const { data, error } = await readRecord();
  if (error || !data) return { ok: false, message: "This item is unavailable or outside your assigned students." };
  const conflict = async (reviewedBy: string | null): Promise<ReviewResult> => {
    const names = await supabase.rpc("get_reviewer_staff_names");
    const name = names.data?.find((person) => person.id === reviewedBy)?.name;
    return { ok: false, conflict: true, message: name ? `Already reviewed by ${name}. The item has been refreshed.` : "Already reviewed. The item has been refreshed." };
  };
  if (data.status !== "pending") return conflict(data.reviewed_by);
  const result = target.kind === "attendance"
    ? await supabase.rpc("review_attendance", { p_attendance_id: target.id, p_status: status, p_note: note || undefined })
    : await supabase.rpc("review_report", { p_report_id: target.id, p_status: status, p_note: note || undefined });
  if (result.error) {
    const latest = await readRecord();
    if (!latest.error && latest.data && latest.data.status !== "pending") return conflict(latest.data.reviewed_by);
    return { ok: false, message: "Could not review this item. Refresh and try again." };
  }
  return { ok: true, message: `${target.kind === "attendance" ? "Attendance" : "Report"} ${status}.` };
}

function refreshReviews() {
  revalidatePath("/teacher", "layout");
  revalidatePath("/mentor", "layout");
  revalidatePath("/student/today");
  revalidatePath("/student/history");
  revalidatePath("/student/history/[date]", "page");
}

export async function reviewRecordAction(key: unknown, status: unknown, note: unknown = ""): Promise<ReviewResult> {
  const { supabase } = await getReviewActor();
  if (typeof key !== "string" || !parseReviewKey(key) || (status !== "approved" && status !== "rejected")) return { ok: false, message: "Choose a valid review decision." };
  const reason = typeof note === "string" ? note.trim() : "";
  if (status === "rejected" && !reason) return { ok: false, message: "A rejection note is required." };
  const result = await decide(supabase, key, status, reason);
  refreshReviews();
  return result;
}

export async function bulkApproveAction(keys: unknown): Promise<ActionState & { approved: number; skipped: number; failed: number }> {
  const { supabase } = await getReviewActor();
  if (!Array.isArray(keys) || !keys.length || keys.length > 100 || keys.some((key) => !parseReviewKey(key))) return { ok: false, message: "Select between 1 and 100 valid items.", approved: 0, skipped: 0, failed: 0 };
  const uniqueKeys = [...new Set(keys as string[])];
  const results: ReviewResult[] = [];
  for (let offset = 0; offset < uniqueKeys.length; offset += 5) {
    results.push(...await Promise.all(uniqueKeys.slice(offset, offset + 5).map((key) => decide(supabase, key, "approved", ""))));
  }
  const approved = results.filter((result) => result.ok).length;
  const skipped = results.filter((result) => result.conflict).length;
  const failed = results.length - approved - skipped;
  refreshReviews();
  return { ok: failed === 0, approved, skipped, failed, message: `${approved} approved; ${skipped} skipped (already reviewed)${failed ? `; ${failed} could not be approved` : ""}.` };
}
