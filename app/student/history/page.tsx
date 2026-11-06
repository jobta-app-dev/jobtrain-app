import { CalendarDays } from "lucide-react";
import { HistoryRecordList, type HistoryRecord } from "@/components/student/history-record-list";
import { StudentNav } from "@/components/student/student-nav";
import { HistoryStatusFilter } from "@/components/student/history-status-filter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export const instant = false;

export default async function StudentHistoryPage({ searchParams }: PageProps<"/student/history">) {
  const profile = await requireRole("student");
  const params = await searchParams;
  const requestedStatus = params.status;
  const status = requestedStatus === "pending" || requestedStatus === "approved" || requestedStatus === "rejected" ? requestedStatus : "all";
  const supabase = await createClient();
  const [{ data: attendanceRows, error: attendanceError }, { data: reportRows, error: reportError }] = await Promise.all([
    supabase.from("attendance").select("id, date, status").eq("student_id", profile.id).order("date", { ascending: false }),
    supabase.from("reports").select("id, date, body, status").eq("student_id", profile.id).order("date", { ascending: false }),
  ]);
  const reportsByDate = new Map((reportRows ?? []).map((report) => [report.date, report]));
  const attendanceByDate = new Map((attendanceRows ?? []).map((row) => [row.date, row]));
  const dates = [...new Set([...(attendanceRows ?? []).map((row) => row.date), ...(reportRows ?? []).map((row) => row.date)])].sort().reverse();
  const records: HistoryRecord[] = dates.map((date) => ({
    date,
    attendanceStatus: attendanceByDate.get(date)?.status,
    reportStatus: reportsByDate.get(date)?.status,
    body: reportsByDate.get(date)?.body,
  }));
  const visibleRecords = status === "all" ? records : records.filter((record) => record.reportStatus === status);

  return (
    <>
      <StudentNav current="history" name={profile.name} />
      <main className="min-h-svh w-full px-3 pb-24 md:px-6 lg:ml-[248px] lg:w-[calc(100%-248px)] lg:pt-6 lg:pb-9">
        <div className="mx-auto grid w-full max-w-[1440px] content-start gap-5">
          <header>
            <h1 className="text-xl font-semibold leading-tight tracking-display md:text-[26px] lg:text-[30px]">History</h1>
            <p className="mt-1 text-sm text-muted-foreground">Review your attendance and daily reports.</p>
          </header>

          <div className="grid gap-4 md:grid-cols-[minmax(280px,0.9fr)_minmax(0,1.4fr)]">
            <Card>
              <CardHeader className="gap-3">
                <CardTitle className="text-lg font-semibold">Daily records</CardTitle>
                <HistoryStatusFilter status={status} />
              </CardHeader>
              <CardContent className="grid gap-3">
                {(attendanceError || reportError) && <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">Could not load your history. Refresh the page to try again.</p>}
                {!attendanceError && !reportError && <HistoryRecordList records={visibleRecords} status={status} />}
              </CardContent>
            </Card>

            <Card className="hidden min-h-64 md:flex">
              <CardContent className="flex flex-1 items-center justify-center text-center">
                <div className="grid max-w-sm justify-items-center gap-2 py-8">
                  <CalendarDays aria-hidden="true" className="size-8 text-muted-foreground" strokeWidth={1.6} />
                  <CardTitle className="text-base font-semibold">Select a daily record</CardTitle>
                  <p className="text-sm text-muted-foreground">Choose a day to view attendance, report, attachments, and reviewer feedback.</p>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </main>
    </>
  );
}
