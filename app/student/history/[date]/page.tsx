import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { HistoryStatusFilter } from "@/components/student/history-status-filter";
import { ReportAttachmentList } from "@/components/student/report-attachment-list";
import { notFound } from "next/navigation";
import { HistoryRecordList, type HistoryRecord } from "@/components/student/history-record-list";
import { ReportEditor } from "@/components/student/report-editor";
import { StatusBadge } from "@/components/student/status-badge";
import { StudentNav } from "@/components/student/student-nav";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatSchoolDate, formatSchoolTimestamp } from "@/lib/dates";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { withSignedUrls } from "@/lib/supabase/report-attachments";

export const instant = false;

export default async function StudentHistoryDayPage({ params, searchParams }: PageProps<"/student/history/[date]">) {
  const profile = await requireRole("student");
  const { date } = await params;
  const requestedStatus = (await searchParams).status;
  const status = requestedStatus === "pending" || requestedStatus === "approved" || requestedStatus === "rejected" ? requestedStatus : "all";
  const historyHref = status === "all" ? "/student/history" : `/student/history?status=${status}`;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) notFound();

  const supabase = await createClient();
  const [
    { data: attendance, error: attendanceError },
    { data: report, error: reportError },
    { data: attendanceRows },
    { data: reportRows },
  ] = await Promise.all([
    supabase.from("attendance").select("*").eq("student_id", profile.id).eq("date", date).maybeSingle(),
    supabase.from("reports").select("*").eq("student_id", profile.id).eq("date", date).maybeSingle(),
    supabase.from("attendance").select("id, date, status").eq("student_id", profile.id).order("date", { ascending: false }),
    supabase.from("reports").select("id, date, body, status").eq("student_id", profile.id).order("date", { ascending: false }),
  ]);
  if (attendanceError || reportError) {
    return (
      <>
        <StudentNav current="history" name={profile.name} />
        <main className="min-h-svh w-full px-3 pb-24 md:px-6 lg:ml-[248px] lg:w-[calc(100%-248px)] lg:pt-6 lg:pb-9">
          <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">Could not load this day. Refresh the page to try again.</p>
        </main>
      </>
    );
  }
  if (!attendance && !report) notFound();

  const periodId = attendance?.period_id ?? report?.period_id;
  const [{ data: period }, { data: staffRows }, { data: attachmentRows }] = await Promise.all([
    periodId ? supabase.from("training_periods").select("name").eq("id", periodId).maybeSingle() : Promise.resolve({ data: null }),
    supabase.rpc("get_my_student_staff"),
    report ? supabase.from("report_attachments").select("*").eq("report_id", report.id).order("created_at") : Promise.resolve({ data: [] }),
  ]);
  const names = new Map((staffRows ?? []).map((person) => [person.id, person.name]));
  const attachments = await withSignedUrls(supabase, attachmentRows ?? []);
  const reportsByDate = new Map((reportRows ?? []).map((item) => [item.date, item]));
  const attendanceByDate = new Map((attendanceRows ?? []).map((item) => [item.date, item]));
  const dates = [...new Set([...(attendanceRows ?? []).map((item) => item.date), ...(reportRows ?? []).map((item) => item.date)])].sort().reverse();
  const historyRecords: HistoryRecord[] = dates.map((recordDate) => ({
    date: recordDate,
    attendanceStatus: attendanceByDate.get(recordDate)?.status,
    reportStatus: reportsByDate.get(recordDate)?.status,
    body: reportsByDate.get(recordDate)?.body,
  }));

  const visibleRecords = status === "all" ? historyRecords : historyRecords.filter((item) => item.reportStatus === status);
  return (
    <>
      <StudentNav current="history" name={profile.name} />
      <main className="min-h-svh w-full px-3 pb-24 md:px-6 lg:ml-[248px] lg:w-[calc(100%-248px)] lg:pt-6 lg:pb-9">
        <div className="mx-auto grid w-full max-w-[1440px] content-start gap-4">
          <header>
            <h1 className="text-xl font-semibold leading-tight tracking-display md:text-[26px] lg:text-[30px]">History</h1>
            <p className="mt-1 text-sm text-muted-foreground">Review your attendance and daily reports.</p>
          </header>
          <Button className="h-11 justify-self-start px-0 text-muted-foreground md:hidden" render={<Link href={historyHref} />} nativeButton={false} variant="link"><ChevronLeft aria-hidden="true" />Daily records</Button>
          <div className="grid items-start gap-3 md:grid-cols-[minmax(280px,0.9fr)_minmax(0,1.4fr)]">
            <Card className="hidden md:flex">
              <CardHeader className="gap-3"><CardTitle className="text-lg font-semibold">Daily records</CardTitle><HistoryStatusFilter status={status} /></CardHeader>
              <CardContent><HistoryRecordList records={visibleRecords} selectedDate={date} status={status} /></CardContent>
            </Card>
            <Card>
              <CardHeader>
                <div className="flex items-start justify-between gap-3">
                  <CardTitle className="text-lg font-semibold">{formatSchoolDate(date)}</CardTitle>
                  <StatusBadge status={report?.status ?? "not submitted"} />
                </div>
                {period && <p className="mt-1 text-xs text-muted-foreground">{period.name}</p>}
              </CardHeader>
              <CardContent className="grid gap-4 text-sm">
                <section className="grid gap-2 border-b pb-4">
                  <div className="flex items-center gap-2 text-muted-foreground">Attendance <StatusBadge status={attendance?.status ?? "not recorded"} /></div>
                  {attendance ? <p className="text-xs text-muted-foreground">Checked in at {formatSchoolTimestamp(attendance.check_in_at)}</p> : <p>No attendance record was created for this day.</p>}
                  {attendance?.reviewed_by && <p className="text-xs text-muted-foreground">Attendance reviewed by {names.get(attendance.reviewed_by) ?? "assigned staff"}{attendance.reviewed_at ? ` · ${formatSchoolTimestamp(attendance.reviewed_at)}` : ""}</p>}
                  {attendance?.review_note && <p className="rounded-md bg-muted p-3">{attendance.review_note}</p>}
                </section>
                <section className="grid gap-2 border-b pb-4">
                  <h2 className="text-xs font-semibold text-muted-foreground">Daily report</h2>
                  {report?.status === "rejected" ? <ReportEditor key={report.id} reportId={report.id} body={report.body} attachments={attachments} label="Edit your report" resubmitting /> : <p className="whitespace-pre-wrap leading-7">{report?.body ?? "No daily report was submitted for this day."}</p>}
                </section>
                {report?.status !== "rejected" && <section className="grid gap-2 border-b pb-4">
                  <h2 className="text-xs font-semibold text-muted-foreground">Attachments</h2>
                  {attachments.length ? <ReportAttachmentList attachments={attachments} /> : <p className="text-muted-foreground">No attachments for this record.</p>}
                </section>}
                <section className="grid gap-3">
                  <p><strong>Reviewer:</strong> {report?.reviewed_by ? names.get(report.reviewed_by) ?? "assigned staff" : "Not reviewed yet"}{report?.reviewed_at && <span className="mt-1 block text-xs text-muted-foreground">{formatSchoolTimestamp(report.reviewed_at)}</span>}</p>
                  {report?.review_note ? <div className={`rounded-md border p-3 ${report.status === "rejected" ? "border-destructive/30 bg-destructive/10 text-destructive" : "bg-muted"}`}><p className="font-semibold">Reviewer note</p><p className="mt-1">{report.review_note}</p></div> : <p className="text-muted-foreground">No review note yet.</p>}
                </section>
              </CardContent>
            </Card>
          </div>
        </div>
      </main>
    </>
  );
}
