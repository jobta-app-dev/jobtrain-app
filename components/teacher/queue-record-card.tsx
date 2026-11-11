import { Clock3, FileText } from "lucide-react";
import { StatusBadge } from "@/components/student/status-badge";
import { formatSchoolDate, formatSchoolTimestamp } from "@/lib/dates";
import type { QueueRecord } from "@/lib/reviewer-data";

export function QueueRecordCard({ record }: { record: QueueRecord }) {
  const Icon = record.kind === "attendance" ? Clock3 : FileText;
  const initials = record.studentName.split(/\s+/).slice(0, 2).map((name) => name[0]).join("").toUpperCase();
  return <div className="grid min-w-0 gap-2.5">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <span className="inline-flex items-center gap-1.5 rounded-md bg-muted px-2 py-1 text-xs font-semibold text-muted-foreground"><Icon className="size-3.5" aria-hidden="true" />{record.kind === "attendance" ? "Attendance" : "Report"} · {formatSchoolDate(record.date, { dateStyle: "medium" })}</span>
      <StatusBadge status={record.status} />
    </div>
    <div className="flex min-w-0 items-center gap-2.5">
      <span aria-hidden="true" className="grid size-[42px] shrink-0 place-items-center rounded-full bg-primary/[0.07] text-xs font-bold">{initials}</span>
      <span className="min-w-0 flex-1"><span className="block text-sm font-semibold">{record.studentName}</span><span className="block text-xs text-muted-foreground">{record.className} · {record.workshopName}</span><span className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{record.kind === "attendance" ? `Checked in at ${record.checkInAt ? formatSchoolTimestamp(record.checkInAt) : "—"}` : record.body}</span></span>
    </div>
  </div>;
}
