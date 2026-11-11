"use client";

import Link from "next/link";
import { useId, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Activity, Clock3, Eye, FileText, Search } from "lucide-react";
import { toast } from "sonner";
import { overrideAdminReview } from "@/app/admin/attendance-reports/actions";
import { ReportAttachmentList } from "@/components/student/report-attachment-list";
import { StatusBadge } from "@/components/student/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { formatSchoolDate, formatSchoolTimestamp } from "@/lib/dates";
import type { AdminAttendanceReportsData, AdminReviewFilters, AdminReviewRecord } from "@/lib/admin-attendance-reports-data";

function reviewHref(filters: AdminReviewFilters, changes: Partial<AdminReviewFilters> = {}) {
  const value = { ...filters, ...changes };
  const params = new URLSearchParams();
  if (value.kind === "report") params.set("kind", "report");
  if (value.status !== "all") params.set("status", value.status);
  if (value.q) params.set("q", value.q);
  if (value.date) params.set("date", value.date);
  if (value.classId) params.set("class", value.classId);
  if (value.workshopId) params.set("workshop", value.workshopId);
  if (value.page > 1) params.set("page", String(value.page));
  if (value.item) params.set("item", value.item);
  return `/admin/attendance-reports?${params.toString()}`;
}
export function AdminAttendanceReports({ data }: { data: AdminAttendanceReportsData }) {
  const router = useRouter();
  const closeDetail = () => router.replace(reviewHref(data.filters, { item: "" }), { scroll: false });
  const detail = data.selected ? <ReviewDetail key={`${data.selected.key}:${data.selected.status}`} record={data.selected} attachments={data.attachments} /> : null;
  return <>
    <header><h1 className="text-xl font-semibold tracking-display md:text-[26px] lg:text-[30px]">Attendance and Reports</h1><p className="mt-1 text-sm text-muted-foreground">Review school-wide student submissions and override a status with a reason.</p></header>
    <Tabs value={data.filters.kind} onValueChange={(value) => {
      if (value === "attendance" || value === "report") router.push(reviewHref(data.filters, { kind: value, page: 1, item: "" }));
    }} className="grid gap-4">
      <TabsList className="grid h-11 w-full max-w-sm grid-cols-2">
        <TabsTrigger value="attendance">Attendance</TabsTrigger>
        <TabsTrigger value="report">Reports</TabsTrigger>
      </TabsList>
      <TabsContent value={data.filters.kind} className="grid gap-4">
        <FilterCard key={`${data.filters.kind}:${data.filters.status}:${data.filters.q}:${data.filters.date}:${data.filters.classId}:${data.filters.workshopId}`} data={data} />
        <SubmissionList data={data} />
      </TabsContent>
    </Tabs>
    <Dialog open={Boolean(data.filters.item && data.selected)} onOpenChange={(open) => { if (!open) closeDetail(); }}>
      <DialogContent className="max-h-[85svh] overflow-y-auto sm:max-w-xl">
        <DialogHeader><DialogTitle>{data.selected?.kind === "attendance" ? "Attendance details" : "Report details"}</DialogTitle><DialogDescription>Review this student submission or update its status.</DialogDescription></DialogHeader>
        {detail}
      </DialogContent>
    </Dialog>
  </>;
}

function FilterCard({ data }: { data: AdminAttendanceReportsData }) {
  const router = useRouter();
  const { filters } = data;
  const [query, setQuery] = useState(filters.q);
  const [date, setDate] = useState(filters.date);
  const [classId, setClassId] = useState(filters.classId || "all");
  const [workshopId, setWorkshopId] = useState(filters.workshopId || "all");
  const [status, setStatus] = useState<string>(filters.status);
  return <Card><CardHeader className="pb-3"><CardTitle className="text-base">Filter submissions</CardTitle><CardDescription>Search by student and narrow results by school placement or date.</CardDescription></CardHeader><CardContent>
    <form action="/admin/attendance-reports" method="get" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
      <input type="hidden" name="kind" value={filters.kind} />
      <FilterField label="Student"><Input name="q" type="search" maxLength={100} value={query} onChange={(event) => setQuery(event.currentTarget.value)} placeholder="Search student" /></FilterField>
      <FilterField label="Date"><Input name="date" type="date" value={date} onChange={(event) => setDate(event.currentTarget.value)} /></FilterField>
      <QuerySelect name="class" label="Class" value={classId} onValueChange={setClassId} options={data.classes.map((item) => [item.id, item.name])} />
      <QuerySelect name="workshop" label="Workshop" value={workshopId} onValueChange={setWorkshopId} options={data.workshops.map((item) => [item.id, item.name])} />
      <QuerySelect name="status" label="Status" value={status} onValueChange={setStatus} options={[["pending", "Pending"], ["approved", "Approved"], ["rejected", "Rejected"]]} />
      <div className="flex items-end gap-2"><Button className="h-10 flex-1" type="submit"><Search aria-hidden="true" />Filter</Button><Button className="h-10" type="button" variant="outline" onClick={() => { setQuery(""); setDate(""); setClassId("all"); setWorkshopId("all"); setStatus("all"); router.push(`/admin/attendance-reports${filters.kind === "report" ? "?kind=report" : ""}`); }}>Clear</Button></div>
    </form>
  </CardContent></Card>;
}

function FilterField({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="grid min-w-0 gap-1.5 text-xs font-medium text-muted-foreground">{label}{children}</label>;
}

function QuerySelect({ name, label, value, onValueChange, options }: { name: string; label: string; value: string; onValueChange: (value: string) => void; options: [string, string][] }) {
  const selectId = useId();
  const allLabel = label === "Class" ? "All classes" : label === "Status" ? "All statuses" : `All ${label.toLowerCase()}s`;
  return <div className="grid min-w-0 gap-1.5 text-xs font-medium text-muted-foreground"><Label htmlFor={selectId}>{label}</Label><Select value={value} onValueChange={(next) => onValueChange(next ?? "all")} itemToStringLabel={(next) => next === "all" ? allLabel : options.find(([option]) => option === next)?.[1] ?? label}>
    <SelectTrigger id={selectId} aria-label={label} className="h-10 w-full"><SelectValue placeholder={allLabel} /></SelectTrigger>
    <SelectContent><SelectItem value="all">{allLabel}</SelectItem>{options.map(([option, text]) => <SelectItem key={option} value={option}>{text}</SelectItem>)}</SelectContent>
  </Select><input type="hidden" name={name} value={value} /></div>;
}

function SubmissionList({ data }: { data: AdminAttendanceReportsData }) {
  const { filters, records, total, pages } = data;
  return <Card className="min-w-0"><CardHeader className="pb-3"><CardTitle className="text-lg">{total} {filters.kind === "attendance" ? "attendance record" : "report"}{total === 1 ? "" : "s"}</CardTitle><CardDescription>{filters.status === "all" ? "All statuses" : `${filters.status[0].toUpperCase()}${filters.status.slice(1)} submissions`}</CardDescription></CardHeader><CardContent className="grid gap-3">
    {records.length ? <>
      <div className="hidden md:block"><Table><TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Student</TableHead><TableHead>Placement</TableHead><TableHead>{filters.kind === "attendance" ? "Check-in" : "Report preview"}</TableHead><TableHead>Status</TableHead><TableHead><span className="sr-only">Details</span></TableHead></TableRow></TableHeader><TableBody>
        {records.map((record) => <TableRow key={record.key}>
          <TableCell>{formatSchoolDate(record.date, { dateStyle: "medium" })}</TableCell>
          <TableCell><span className="block max-w-[150px] truncate font-medium">{record.studentName}</span>{record.studentDeleted && <span className="mt-0.5 block text-xs text-muted-foreground">Deactivated</span>}</TableCell>
          <TableCell><span className="block max-w-[170px] truncate">{record.className}</span><span className="block max-w-[170px] truncate text-xs text-muted-foreground">{record.workshopName}</span></TableCell>
          <TableCell className="max-w-[220px] truncate">{filters.kind === "attendance" ? record.checkInAt ? formatSchoolTimestamp(record.checkInAt) : "—" : record.body}</TableCell>
          <TableCell><StatusBadge status={record.status} /></TableCell>
          <TableCell><Button size="sm" variant="outline" className="h-9" nativeButton={false} render={<Link href={reviewHref(filters, { item: record.key })} scroll={false} />}><Eye aria-hidden="true" />View</Button></TableCell>
        </TableRow>)}
      </TableBody></Table></div>
      <ul className="grid gap-2 md:hidden">{records.map((record) => <li key={record.key}><RecordCard record={record} href={reviewHref(filters, { item: record.key })} /></li>)}</ul>
    </> : <div className="grid justify-items-center gap-2 py-10 text-center"><Activity aria-hidden="true" className="size-8 text-muted-foreground" /><p className="font-semibold">No matching submissions</p><p className="text-sm text-muted-foreground">Try changing the filters or check the other tab.</p></div>}
    <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3"><span className="text-xs text-muted-foreground">{total ? `Showing ${(filters.page - 1) * 25 + 1}–${Math.min(filters.page * 25, total)} of ${total}` : "No records"}</span>{pages > 1 && <div className="flex items-center gap-2"><Button variant="outline" className="h-10" disabled={filters.page <= 1} nativeButton={false} render={<Link href={reviewHref(filters, { page: filters.page - 1, item: "" })} />}>Previous</Button><span className="text-xs text-muted-foreground">Page {filters.page} of {pages}</span><Button variant="outline" className="h-10" disabled={filters.page >= pages} nativeButton={false} render={<Link href={reviewHref(filters, { page: filters.page + 1, item: "" })} />}>Next</Button></div>}</div>
  </CardContent></Card>;
}

function RecordCard({ record, href }: { record: AdminReviewRecord; href: string }) {
  return <Link href={href} scroll={false} className="grid min-w-0 gap-2 rounded-lg border p-3 outline-offset-4 focus-visible:outline-2 focus-visible:outline-ring">
    <div className="flex flex-wrap items-center justify-between gap-2"><span className="inline-flex items-center gap-1.5 rounded-md bg-muted px-2 py-1 text-xs font-semibold text-muted-foreground">{record.kind === "attendance" ? <Clock3 aria-hidden="true" className="size-3.5" /> : <FileText aria-hidden="true" className="size-3.5" />}{formatSchoolDate(record.date, { dateStyle: "medium" })}</span><StatusBadge status={record.status} /></div>
    <span className="font-semibold">{record.studentName}{record.studentDeleted ? " · Deactivated" : ""}</span><span className="text-xs text-muted-foreground">{record.className} · {record.workshopName}</span>
    <span className="line-clamp-2 text-sm text-muted-foreground">{record.kind === "attendance" ? `Checked in ${record.checkInAt ? formatSchoolTimestamp(record.checkInAt) : "—"}` : record.body}</span>
  </Link>;
}

function ReviewDetail({ record, attachments }: { record: AdminReviewRecord; attachments: AdminAttendanceReportsData["attachments"] }) {
  return <div className="grid min-w-0 gap-4">
    <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="mb-1 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">{record.kind === "attendance" ? "Attendance" : "Report"} · {formatSchoolDate(record.date, { dateStyle: "medium" })}</p><h2 className="break-words text-lg font-semibold">{record.studentName}{record.studentDeleted ? " · Deactivated" : ""}</h2><p className="text-xs text-muted-foreground">{record.className} · {record.workshopName}</p></div><StatusBadge status={record.status} /></div>
    {record.kind === "attendance" ? <div className="flex items-start gap-3 rounded-md bg-primary/[0.07] p-4"><Clock3 aria-hidden="true" className="mt-0.5 size-5 shrink-0" /><div><p className="font-semibold">Checked in at {record.checkInAt ? formatSchoolTimestamp(record.checkInAt) : "—"}</p><p className="text-sm text-muted-foreground">Attendance submitted for review</p></div></div> : <>
      <section className="grid gap-2"><h3 className="text-sm font-semibold">Daily report</h3><p className="min-w-0 rounded-md border p-4 whitespace-pre-wrap break-words leading-7">{record.body}</p></section>
      <section className="grid gap-2"><h3 className="text-sm font-semibold">Attachments</h3>{attachments.length ? <ReportAttachmentList attachments={attachments} /> : <p className="text-sm text-muted-foreground">No attachments for this report.</p>}</section>
    </>}
    {record.reviewerName && <p className="text-sm"><strong>Reviewed by:</strong> {record.reviewerName}{record.reviewedAt && <span className="mt-1 block text-xs text-muted-foreground">{formatSchoolTimestamp(record.reviewedAt)}</span>}</p>}
    {record.reviewNote && <div className="rounded-md border bg-muted p-3"><p className="font-semibold">Reviewer note</p><p className="mt-1 whitespace-pre-wrap break-words text-sm">{record.reviewNote}</p></div>}
    <OverrideStatus record={record} />
  </div>;
}

function OverrideStatus({ record }: { record: AdminReviewRecord }) {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState(record.status);
  const [reason, setReason] = useState("");
  const [pending, startTransition] = useTransition();
  const reasonId = useId();
  const statusId = useId();
  const router = useRouter();
  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!reason.trim()) return;
    startTransition(async () => {
      try {
        const result = await overrideAdminReview(record.key, status, reason);
        if (result.ok) { toast.success(result.message); setOpen(false); setReason(""); router.refresh(); }
        else toast.error(result.message);
      } catch { toast.error("Could not confirm the override. Refresh before trying again."); }
    });
  };
  return <>
    <Button className="h-11 w-full" onClick={() => setOpen(true)}>Override status</Button>
    <Dialog open={open} onOpenChange={(value) => { if (!pending) setOpen(value); }}>
      <DialogContent>
        <DialogHeader><DialogTitle>Override {record.kind} status</DialogTitle><DialogDescription>Choose the corrected status and record why the change is needed.</DialogDescription></DialogHeader>
        <form className="grid gap-4" onSubmit={submit}>
          <div className="grid gap-2"><Label htmlFor={statusId}>Status</Label><Select value={status} onValueChange={(value) => { if (value === "pending" || value === "approved" || value === "rejected") setStatus(value); }} itemToStringLabel={(value) => value === "pending" ? "Pending" : value === "approved" ? "Approved" : "Rejected"}><SelectTrigger id={statusId} aria-label="Status" className="h-10 w-full"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="pending">Pending</SelectItem><SelectItem value="approved">Approved</SelectItem><SelectItem value="rejected">Rejected</SelectItem></SelectContent></Select></div>
          <div className="grid gap-2"><Label htmlFor={reasonId}>Reason for override</Label><Textarea id={reasonId} value={reason} onChange={(event) => setReason(event.currentTarget.value)} required /></div>
          <DialogFooter><Button className="h-11" type="button" variant="outline" disabled={pending} onClick={() => setOpen(false)}>Cancel</Button><Button className="h-11" type="submit" disabled={pending || !reason.trim()}>{pending ? "Saving…" : "Save override"}</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  </>;
}
