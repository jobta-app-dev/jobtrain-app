import Link from "next/link";
import { formatSchoolDate } from "@/lib/dates";
import { StatusBadge } from "@/components/student/status-badge";

export type HistoryRecord = {
  date: string;
  attendanceStatus?: string | null;
  reportStatus?: string | null;
  body?: string | null;
};

export function HistoryRecordList({ records, selectedDate, status = "all" }: { records: HistoryRecord[]; selectedDate?: string; status?: string }) {
  if (!records.length) {
    return <p className="rounded-md bg-muted/60 px-3 py-4 text-sm text-muted-foreground">No daily records match this filter.</p>;
  }

  return (
    <div className="grid gap-2">
      {records.map((record) => (
        <Link
          key={record.date}
          aria-current={record.date === selectedDate ? "page" : undefined}
          className={`flex items-center justify-between gap-2.5 rounded-md border p-3 transition-colors hover:bg-muted ${record.date === selectedDate ? "border-primary bg-primary/[0.04]" : ""}`}
          href={`/student/history/${record.date}${status === "all" ? "" : `?status=${status}`}`}
        >
          <span className="min-w-0">
            <span className="block font-semibold">{formatSchoolDate(record.date, { dateStyle: "medium" })}</span>
            <span className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{record.body ?? "No report submitted"}</span>
          </span>
          <StatusBadge status={record.reportStatus ?? "not submitted"} />
        </Link>
      ))}
    </div>
  );
}
