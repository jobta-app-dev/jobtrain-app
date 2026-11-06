"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { schoolDate } from "@/lib/dates";
import type { ActionState } from "@/lib/action-state";

const attachmentTypes = new Set(["image/jpeg", "image/png", "application/pdf"]);
export type ReportActionState = ActionState & { reportId?: string };
export type ReportAttachment = { storage_path: string; file_name: string; mime_type: string };

async function getStudentContext() {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { error: "Sign in to continue." } as const;

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  if (error || !profile || profile.role !== "student" || profile.status !== "active" || profile.deleted) {
    return { error: "An active student account is required." } as const;
  }

  return { supabase, profile } as const;
}

function checkInMessage(message: string) {
  if (message.includes("workshop assignment")) return "Ask an administrator to assign your workshop before checking in.";
  if (message.includes("training period")) return "There is no active training period today.";
  if (message.includes("Active student")) return "An active student account is required.";
  return "Could not check in. Please try again.";
}

export async function checkInAction(_state: ActionState, _formData: FormData): Promise<ActionState> {
  void _state;
  void _formData;
  const context = await getStudentContext();
  if ("error" in context) return { ok: false, message: context.error ?? "An active student account is required." };

  const { error } = await context.supabase.rpc("check_in_today");
  if (error) return { ok: false, message: checkInMessage(error.message) };

  revalidatePath("/student/today");
  revalidatePath("/student/history");
  return { ok: true, message: "Your attendance is recorded for today." };
}

export async function submitReportAction(_state: ActionState, formData: FormData): Promise<ReportActionState> {
  void _state;
  const context = await getStudentContext();
  if ("error" in context) return { ok: false, message: context.error ?? "An active student account is required." };

  const { supabase, profile } = context;
  const body = String(formData.get("body") ?? "").trim();
  if (!body || [...body].length > 500) {
    return { ok: false, message: "Write between 1 and 500 characters." };
  }

  const attachmentCount = Number(formData.get("attachment_count") ?? 0);
  if (!Number.isInteger(attachmentCount) || attachmentCount < 0 || attachmentCount > 3) {
    return { ok: false, message: "Choose no more than 3 attachments." };
  }

  const requestedReportId = String(formData.get("report_id") ?? "");
  const today = schoolDate();
  let reportId = "";
  let reportDate = today;
  let reportPeriodId = "";
  let isResubmission = false;

  if (requestedReportId) {
    const { data: report, error } = await supabase
      .from("reports")
      .select("id, date, period_id, status")
      .eq("id", requestedReportId)
      .eq("student_id", profile.id)
      .maybeSingle();
    if (error || !report) return { ok: false, message: "That report is no longer available." };
    if (report.status !== "pending" && report.status !== "rejected") {
      return { ok: false, message: "This report has already been reviewed and can no longer be changed." };
    }
    reportId = report.id;
    reportDate = report.date;
    reportPeriodId = report.period_id;
    isResubmission = report.status === "rejected";
  } else {
    if (!profile.workshop_id) return { ok: false, message: "Ask an administrator to assign your workshop before submitting a report." };

    const { data: period, error: periodError } = await supabase
      .from("training_periods")
      .select("id, start_date, end_date")
      .eq("is_active", true)
      .maybeSingle();
    if (periodError) return { ok: false, message: "Could not check the active training period." };
    if (!period || today < period.start_date || today > period.end_date) {
      return { ok: false, message: "There is no active training period today." };
    }

    const { data: attendance, error: attendanceError } = await supabase
      .from("attendance")
      .select("period_id")
      .eq("student_id", profile.id)
      .eq("date", today)
      .maybeSingle();
    if (attendanceError) return { ok: false, message: "Could not check today's attendance." };
    if (!attendance) return { ok: false, message: "Check in before submitting today's report." };
    if (attendance.period_id !== period.id) return { ok: false, message: "Today's check-in is outside the active training period." };
    reportPeriodId = period.id;

    const { data: existing, error: existingError } = await supabase
      .from("reports")
      .select("id, date, period_id, status")
      .eq("student_id", profile.id)
      .eq("date", today)
      .maybeSingle();
    if (existingError) return { ok: false, message: "Could not check today's report." };
    if (existing && existing.status !== "pending" && existing.status !== "rejected") {
      return { ok: false, message: "Today's report has already been reviewed." };
    }
    if (existing) {
      reportId = existing.id;
      reportDate = existing.date;
      reportPeriodId = existing.period_id;
      isResubmission = existing.status === "rejected";
    }
  }

  const { data: currentAttachments, error: attachmentsError } = reportId
    ? await supabase.from("report_attachments").select("id").eq("report_id", reportId)
    : { data: [], error: null };
  if (attachmentsError) return { ok: false, message: "Could not read the current attachments." };
  if ((currentAttachments?.length ?? 0) + attachmentCount > 3) {
    return { ok: false, message: "A report can have no more than 3 attachments in total." };
  }

  if (reportId) {
    const { data: saved, error } = await supabase.from("reports").update({
      body,
      status: "pending",
      reviewed_by: null,
      reviewed_at: null,
      review_note: null,
    }).eq("id", reportId).in("status", ["pending", "rejected"]).select("id").maybeSingle();
    if (!error && !saved) {
      revalidatePath("/student/today");
      revalidatePath("/student/history");
      revalidatePath(`/student/history/${reportDate}`);
      return { ok: false, message: "This report has already been reviewed. Your changes were not saved." };
    }
    if (error) return { ok: false, message: "This report could not be saved. Refresh the page and try again." };
  } else {
    const { data: report, error } = await supabase.from("reports").insert({
      student_id: profile.id,
      period_id: reportPeriodId,
      date: reportDate,
      body,
    }).select("id").single();
    if (error || !report) {
      return { ok: false, message: error?.code === "23505" ? "Today's report already exists. Refresh the page." : "Could not submit the report. Check in and try again." };
    }
    reportId = report.id;
  }

  if (attachmentCount === 0) {
    revalidatePath("/student/today");
    revalidatePath("/student/history");
    revalidatePath(`/student/history/${reportDate}`);
  }
  return { ok: true, reportId, message: isResubmission ? "Report resubmitted for review." : "Report saved." };
}

export async function registerReportAttachmentsAction(reportId: string, attachments: ReportAttachment[]): Promise<ActionState> {
  const context = await getStudentContext();
  if ("error" in context) return { ok: false, message: context.error ?? "An active student account is required." };
  const { supabase, profile } = context;
  if (typeof reportId !== "string" || !Array.isArray(attachments) || attachments.length < 1 || attachments.length > 3
      || attachments.some((item) => !item || typeof item.storage_path !== "string"
        || !item.storage_path.startsWith(`reports/${profile.id}/${reportId}/`)
        || typeof item.file_name !== "string" || !item.file_name.trim()
        || !attachmentTypes.has(item.mime_type))) {
    return { ok: false, message: "Invalid report attachments." };
  }
  // Storage enforces file size/type; database triggers enforce ownership and count.
  const { error } = await supabase.from("report_attachments").insert(attachments.map((item) => ({
    report_id: reportId, storage_path: item.storage_path, file_name: item.file_name, mime_type: item.mime_type,
  })));
  revalidatePath("/student/today");
  revalidatePath("/student/history/[date]", "page");
  if (error) return { ok: false, message: "The report text was saved, but attachments could not be registered. Refresh and try again." };
  return { ok: true, message: "Report and attachments saved." };
}
