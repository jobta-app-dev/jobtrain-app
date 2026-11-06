"use client";

import { useActionState, useState } from "react";
import { useRouter } from "next/navigation";
import { ImagePlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { emptyActionState } from "@/lib/action-state";
import { submitReportAction } from "@/app/student/actions";
import { uploadReportAttachments, validateReportFiles } from "@/lib/supabase/upload-report-attachments";
import type { ActionState } from "@/lib/action-state";
import { ReportAttachmentList, type AttachmentLink } from "@/components/student/report-attachment-list";


export function ReportEditor({
  reportId,
  body: initialBody,
  attachments,
  label = "What did you work on today?",
  resubmitting = false,
}: {
  reportId?: string;
  body?: string;
  attachments: AttachmentLink[];
  label?: string;
  resubmitting?: boolean;
}) {
  const router = useRouter();
  const [body, setBody] = useState(initialBody ?? "");
  const [fileError, setFileError] = useState("");
  const [selectedFiles, setSelectedFiles] = useState<string[]>([]);
  const [state, action, pending] = useActionState(async (previous: ActionState, data: FormData): Promise<ActionState> => {
    const files = data.getAll("attachments").filter((value): value is File => typeof value !== "string" && value.size > 0);
    const error = validateReportFiles(files, attachments.length);
    if (error) return { ok: false, message: error };
    const textData = new FormData();
    textData.set("body", String(data.get("body") ?? ""));
    textData.set("report_id", String(data.get("report_id") ?? ""));
    textData.set("attachment_count", String(files.length));
    try {
      const saved = await submitReportAction(previous, textData);
      if (!saved.ok || !saved.reportId || !files.length) return saved;
      const uploaded = await uploadReportAttachments(saved.reportId, files);
      if (uploaded.ok) setSelectedFiles([]);
      router.refresh();
      return uploaded.ok ? saved : uploaded;
    } catch {
      return { ok: false, message: "Could not confirm the report was saved. Refresh to check it before retrying." };
    }
  }, emptyActionState);
  const characterCount = [...body].length;

  function validateFiles(event: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.currentTarget.files ?? []);
    setSelectedFiles(files.map((file) => file.name));
    setFileError(validateReportFiles(files, attachments.length));
  }

  return (
    <form action={action} className="grid gap-4">
      {reportId && <input name="report_id" type="hidden" value={reportId} />}
      {state.message && <p className={state.ok ? "rounded-md bg-success/10 px-3 py-2 text-sm text-success" : "rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive"} role={state.ok ? "status" : "alert"}>{state.message}</p>}
      {fileError && <p className="text-sm text-destructive" role="alert">{fileError}</p>}
      <div className="grid gap-2">
        <Label htmlFor="report-body">{label}</Label>
        <Textarea
          id="report-body"
          name="body"
          onChange={(event) => setBody(event.currentTarget.value)}
          placeholder="Describe the tasks and skills you practiced today…"
          required
          value={body}
        />
        <p className={`text-right text-xs ${characterCount > 500 ? "text-destructive" : "text-muted-foreground"}`} aria-live="polite">
          {characterCount}/500 characters
        </p>
      </div>
      {attachments.length > 0 && (
        <div className="grid gap-2">
          <p className="text-sm font-medium">Attachments ({attachments.length}/3)</p>
          <ReportAttachmentList attachments={attachments} />
        </div>
      )}
      {attachments.length < 3 && (
        <div className="grid gap-2">
          <Label htmlFor="report-attachments">Photos or PDF (optional)</Label>
          <input
            id="report-attachments"
            accept="image/jpeg,image/png,application/pdf"
            className="peer sr-only"
            multiple
            name="attachments"
            onChange={validateFiles}
            type="file"
          />
          <label className="flex min-h-[68px] cursor-pointer items-center gap-3 rounded-md border border-dashed border-border bg-muted/20 px-4 py-3 transition-colors hover:bg-muted/50 peer-focus-visible:ring-2 peer-focus-visible:ring-ring" htmlFor="report-attachments">
            <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-md bg-muted"><ImagePlus className="size-5" strokeWidth={1.8} /></span>
            <span className="min-w-0">
              <span className="block text-sm font-medium">{selectedFiles.length ? `${selectedFiles.length} file${selectedFiles.length === 1 ? "" : "s"} selected` : "Add photos or PDF"}</span>
              <span className="mt-1 block text-xs text-muted-foreground">Choose from your device or camera</span>
            </span>
          </label>
          {selectedFiles.length > 0 && <p className="truncate text-xs text-muted-foreground">{selectedFiles.join(", ")}</p>}
          <p className="text-xs text-muted-foreground">JPG, PNG, or PDF. Up to 3 files total, 5 MB each.</p>
        </div>
      )}
      <Button className="h-11 w-full" disabled={pending || characterCount > 500 || Boolean(fileError)} size="lg" type="submit">
        {pending ? "Saving report…" : resubmitting ? "Resubmit for review" : reportId ? "Save changes" : "Send report"}
      </Button>
    </form>
  );
}
