"use client";

import Link from "next/link";
import { useState, useSyncExternalStore, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Clock3, ListChecks } from "lucide-react";
import { toast } from "sonner";
import { bulkApproveAction } from "@/app/teacher/actions";
import { QueueRecordCard } from "@/components/teacher/queue-record-card";
import { ReviewActions } from "@/components/teacher/review-actions";
import { ReportAttachmentList, type AttachmentLink } from "@/components/student/report-attachment-list";
import { StatusBadge } from "@/components/student/status-badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { queueHref, type QueueFilters } from "@/lib/reviews";
import { formatSchoolDate, formatSchoolTimestamp } from "@/lib/dates";
import type { QueueRecord } from "@/lib/reviewer-data";

function subscribeToScreen(callback: () => void) {
  const query = window.matchMedia("(max-width: 1023px)");
  query.addEventListener("change", callback);
  return () => query.removeEventListener("change", callback);
}
const mobileSnapshot = () => window.matchMedia("(max-width: 1023px)").matches;
const serverSnapshot = () => false;

function ReviewDetail({ record, attachments, reviewerName }: { record: QueueRecord; attachments: AttachmentLink[]; reviewerName: string }) {
  return <div className="grid gap-4">
    <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="mb-1 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">{record.kind === "attendance" ? "Attendance" : "Report"} · {formatSchoolDate(record.date, { dateStyle: "medium" })}</p><h2 className="break-words text-lg font-semibold">{record.studentName}</h2><p className="text-xs text-muted-foreground">{record.className} · {record.workshopName}</p></div><StatusBadge status={record.status} /></div>
    {record.kind === "attendance" ? <div className="flex items-start gap-3 rounded-md bg-primary/[0.07] p-4"><Clock3 aria-hidden="true" className="mt-0.5 size-5 shrink-0" /><div><p className="font-semibold">Checked in at {record.checkInAt ? formatSchoolTimestamp(record.checkInAt) : "—"}</p><p className="text-sm text-muted-foreground">Attendance submitted for review</p></div></div> : <>
      <section className="grid gap-2"><h3 className="text-sm font-semibold">Daily report</h3><p className="min-w-0 rounded-md border p-4 whitespace-pre-wrap break-words leading-7">{record.body}</p></section>
      <section className="grid gap-2"><h3 className="text-sm font-semibold">Attachments</h3>{attachments.length ? <ReportAttachmentList attachments={attachments} /> : <p className="text-sm text-muted-foreground">No attachments for this report.</p>}</section>
    </>}
    {record.reviewedBy && <p className="text-sm"><strong>Reviewed by:</strong> {reviewerName}{record.reviewedAt && <span className="mt-1 block text-xs text-muted-foreground">{formatSchoolTimestamp(record.reviewedAt)}</span>}</p>}
    {record.reviewNote && <div className={`rounded-md border p-3 ${record.status === "rejected" ? "border-destructive/30 bg-destructive/10 text-destructive" : "bg-muted"}`}><p className="font-semibold">Reviewer note</p><p className="mt-1 whitespace-pre-wrap break-words text-sm">{record.reviewNote}</p></div>}
    <ReviewActions key={`${record.key}:${record.status}`} record={record} />
  </div>;
}

export function QueueWorkspace({ records, selected, attachments, reviewerName, total, pages, filters, role = "teacher" }: { records: QueueRecord[]; selected: QueueRecord | null; attachments: AttachmentLink[]; reviewerName: string; total: number; pages: number; filters: QueueFilters; role?: "teacher" | "mentor" }) {
  const [checked, setChecked] = useState<Set<string>>(new Set());
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const mobile = useSyncExternalStore(subscribeToScreen, mobileSnapshot, serverSnapshot);
  const pendingKeys = records.filter((record) => record.status === "pending").map((record) => record.key);
  const selectedKeys = pendingKeys.filter((key) => checked.has(key));
  const closeDetail = () => router.replace(queueHref(filters, { item: "" }, role), { scroll: false });
  const toggle = (key: string, value: boolean) => setChecked((previous) => { const next = new Set(previous); if (value) next.add(key); else next.delete(key); return next; });
  const approveSelected = () => startTransition(async () => {
    try {
      const result = await bulkApproveAction(selectedKeys);
      if (result.ok) toast.success(result.message); else toast.error(result.message);
      setChecked(new Set());
      router.refresh();
    } catch { toast.error("Could not confirm bulk approval. Refresh before trying again."); }
  });
  const detail = selected ? <ReviewDetail record={selected} attachments={attachments} reviewerName={reviewerName} /> : null;
  return <>
    <div className="grid items-start gap-3 lg:grid-cols-[minmax(330px,0.85fr)_minmax(0,1.3fr)]">
      <Card>
        <CardHeader><div className="flex flex-wrap items-center justify-between gap-3"><CardTitle className="text-lg font-semibold">{total} {total === 1 ? "item" : "items"}</CardTitle><label className="flex min-h-11 items-center gap-2 text-sm"><Checkbox aria-label="Select all pending items" disabled={pending || !pendingKeys.length} checked={selectedKeys.length > 0 && selectedKeys.length === pendingKeys.length} indeterminate={selectedKeys.length > 0 && selectedKeys.length < pendingKeys.length} onCheckedChange={(value) => setChecked(value === true ? new Set(pendingKeys) : new Set())} />Select all pending</label></div></CardHeader>
        <CardContent className="grid gap-3">
          <div className="grid max-h-[65vh] gap-2 overflow-y-auto lg:max-h-[calc(100svh-330px)]">
            {records.map((record) => <div className={`relative grid gap-2 rounded-md border p-3 ${selected?.key === record.key ? "border-primary/60 bg-primary/[0.04]" : ""}`} key={record.key}>
              <Link className="min-w-0 rounded-md outline-offset-4 focus-visible:outline-2" href={queueHref(filters, { item: record.key }, role)} scroll={false}><QueueRecordCard record={record} /></Link>
              <label className="flex min-h-11 items-center gap-2 text-xs text-muted-foreground"><Checkbox aria-label={`Select ${record.studentName} ${record.kind} ${record.date}`} disabled={pending || record.status !== "pending"} checked={record.status === "pending" && checked.has(record.key)} onCheckedChange={(value) => toggle(record.key, value === true)} />{record.status === "pending" ? "Select for bulk approval" : "Already reviewed"}</label>
            </div>)}
          </div>
          {!records.length && <div className="grid justify-items-center gap-2 py-8 text-center"><ListChecks className="size-8 text-muted-foreground" aria-hidden="true" /><p className="font-semibold">All caught up</p><p className="text-sm text-muted-foreground">There are no items matching these filters.</p></div>}
          {selectedKeys.length > 0 && <Button className="h-11 w-full" onClick={approveSelected} disabled={pending}><Check aria-hidden="true" />{pending ? "Approving…" : `Approve ${selectedKeys.length} selected`}</Button>}
          {pages > 1 && <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3"><Button variant="outline" size="sm" className="h-11" disabled={filters.page <= 1} nativeButton={false} render={<Link href={queueHref(filters, { page: filters.page - 1, item: "" }, role)} />}>Previous</Button><span className="text-xs text-muted-foreground">Page {filters.page} of {pages}</span><Button variant="outline" size="sm" className="h-11" disabled={filters.page >= pages} nativeButton={false} render={<Link href={queueHref(filters, { page: filters.page + 1, item: "" }, role)} />}>Next</Button></div>}
        </CardContent>
      </Card>
      <Card className="hidden lg:flex"><CardContent>{detail ?? <div className="grid justify-items-center gap-2 py-12 text-center"><ListChecks aria-hidden="true" className="size-8 text-muted-foreground" /><p className="font-semibold">Select a review item</p><p className="text-sm text-muted-foreground">Choose attendance or a report to inspect it.</p></div>}</CardContent></Card>
    </div>
    <Dialog open={Boolean(mobile && filters.item && selected?.key === filters.item)} onOpenChange={(open) => { if (!open) closeDetail(); }}>
      <DialogContent className="max-h-[85svh] overflow-y-auto"><DialogHeader><DialogTitle>Review {selected?.kind === "attendance" ? "attendance" : "report"}</DialogTitle><DialogDescription>Inspect the submission before making a decision.</DialogDescription></DialogHeader>{detail}</DialogContent>
    </Dialog>
  </>;
}
