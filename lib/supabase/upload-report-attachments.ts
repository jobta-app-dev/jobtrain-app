import { createClient } from "@/lib/supabase/client";
import { registerReportAttachmentsAction, type ReportAttachment } from "@/app/student/actions";
import type { ActionState } from "@/lib/action-state";

export function validateReportFiles(files: File[], existingCount: number) {
  if (existingCount + files.length > 3) return "A report can have no more than 3 attachments in total.";
  if (files.some((file) => !["image/jpeg", "image/png", "application/pdf"].includes(file.type))) return "Attachments must be JPG, PNG, or PDF files.";
  if (files.some((file) => file.size > 5 * 1024 * 1024)) return "Each attachment must be 5 MB or smaller.";
  return "";
}

export async function uploadReportAttachments(reportId: string, files: File[]): Promise<ActionState> {
  const supabase = createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return { ok: false, message: "The report text was saved. Sign in again to upload attachments." };
  const paths: string[] = [];
  const attachments: ReportAttachment[] = [];
  const cleanUp = async () => {
    try {
      const { error } = await supabase.storage.from("report-attachments").remove(paths);
      if (!error) return "";
    } catch {}
    return " Incomplete uploads could not be removed; ask an admin for help.";
  };
  for (const file of files) {
    const safeName = file.name.replace(/[^A-Za-z0-9._-]/g, "_").slice(0, 120) || "attachment";
    const path = `reports/${user.id}/${reportId}/${crypto.randomUUID()}-${safeName}`;
    paths.push(path);
    try {
      const { error } = await supabase.storage.from("report-attachments").upload(path, file, { contentType: file.type, upsert: false });
      if (error) throw error;
    } catch {
      return { ok: false, message: `The report text was saved, but an attachment could not be uploaded. Refresh and try again.${await cleanUp()}` };
    }
    attachments.push({ storage_path: path, file_name: file.name, mime_type: file.type });
  }
  try {
    const result = await registerReportAttachmentsAction(reportId, attachments);
    if (!result.ok) return { ...result, message: result.message + await cleanUp() };
    return result;
  } catch {
    // The metadata request may have committed; preserve uploads until refreshed.
    return { ok: false, message: "The report text was saved, but upload confirmation was lost. Refresh to check your attachments before retrying." };
  }
}
