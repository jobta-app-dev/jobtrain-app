"use client";

import { useId, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, X } from "lucide-react";
import { toast } from "sonner";
import { reviewRecordAction } from "@/app/teacher/actions";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { QueueRecord } from "@/lib/reviewer-data";

export function ReviewActions({ record }: { record: Pick<QueueRecord, "key" | "kind" | "status" | "studentName"> }) {
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const noteId = useId();
  const router = useRouter();
  if (record.status !== "pending") return null;
  const review = (status: "approved" | "rejected") => {
    if (status === "rejected" && !note.trim()) { setError("A rejection note is required."); return; }
    setError("");
    startTransition(async () => {
      try {
        const result = await reviewRecordAction(record.key, status, note);
        if (result.ok) toast.success(result.message);
        else if (result.conflict) toast.info(result.message);
        else { setError(result.message); toast.error(result.message); }
        if (result.ok || result.conflict) { setOpen(false); setNote(""); }
        router.refresh();
      } catch { setError("Could not confirm this review. Refresh before trying again."); toast.error("Could not confirm this review. Refresh before trying again."); }
    });
  };
  return <>
    <div className="flex flex-wrap justify-end gap-2">
      <Button className="h-11 md:h-[34px]" variant="outline" disabled={pending} onClick={() => setOpen(true)}><X aria-hidden="true" />Reject</Button>
      <Button className="h-11 md:h-[34px]" disabled={pending} onClick={() => review("approved")}><Check aria-hidden="true" />{pending ? "Saving…" : "Approve"}</Button>
    </div>
    {error && !open && <p className="mt-2 text-sm text-destructive" role="alert">{error}</p>}
    <Dialog open={open} onOpenChange={(value) => { if (!pending) setOpen(value); }}>
      <DialogContent>
        <DialogHeader><DialogTitle>Reject {record.kind === "report" ? "report" : "attendance"}</DialogTitle><DialogDescription>Explain what {record.studentName} needs to correct.</DialogDescription></DialogHeader>
        <form className="grid gap-4" onSubmit={(event) => { event.preventDefault(); review("rejected"); }}>
          <div className="grid gap-2"><Label htmlFor={noteId}>Rejection note</Label><Textarea id={noteId} value={note} onChange={(event) => setNote(event.currentTarget.value)} required autoFocus /></div>
          {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
          <DialogFooter><Button className="h-11" type="button" variant="outline" disabled={pending} onClick={() => setOpen(false)}>Cancel</Button><Button className="h-11" type="submit" disabled={pending || !note.trim()}>{pending ? "Saving…" : "Confirm rejection"}</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  </>;
}
