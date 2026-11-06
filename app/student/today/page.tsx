import { Building2, CalendarDays, Check, LockKeyhole } from "lucide-react";
import { CheckInForm } from "@/components/student/check-in-form";
import { ReportAttachmentList } from "@/components/student/report-attachment-list";
import { ReportEditor } from "@/components/student/report-editor";
import { StatusBadge } from "@/components/student/status-badge";
import { StudentNav } from "@/components/student/student-nav";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { formatSchoolDate, formatSchoolTimestamp, schoolDate } from "@/lib/dates";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { withSignedUrls } from "@/lib/supabase/report-attachments";

export const instant = false;

export default async function StudentTodayPage() {
  const profile = await requireRole("student");
  const supabase = await createClient();
  const today = schoolDate();
  const [{ data: period, error: periodError }, { data: attendance, error: attendanceError }, { data: report, error: reportError }, { data: classRoom }, { data: workshop }] = await Promise.all([
    supabase.from("training_periods").select("*").eq("is_active", true).maybeSingle(),
    supabase.from("attendance").select("*").eq("student_id", profile.id).eq("date", today).maybeSingle(),
    supabase.from("reports").select("*").eq("student_id", profile.id).eq("date", today).maybeSingle(),
    profile.class_id ? supabase.from("classes").select("id, name").eq("id", profile.class_id).maybeSingle() : Promise.resolve({ data: null }),
    profile.workshop_id ? supabase.from("workshops").select("name").eq("id", profile.workshop_id).maybeSingle() : Promise.resolve({ data: null }),
  ]);

  const { data: attachmentRows } = report
    ? await supabase.from("report_attachments").select("*").eq("report_id", report.id).order("created_at")
    : { data: [] };
  const attachments = report ? await withSignedUrls(supabase, attachmentRows ?? []) : [];
  const periodOpen = Boolean(period && today >= period.start_date && today <= period.end_date);
  const dayMs = 86_400_000;
  const periodDays = period
    ? Math.floor((Date.parse(`${period.end_date}T00:00:00Z`) - Date.parse(`${period.start_date}T00:00:00Z`)) / dayMs) + 1
    : 0;
  const dayInPeriod = period
    ? Math.max(0, Math.min(periodDays, Math.floor((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${period.start_date}T00:00:00Z`)) / dayMs) + 1))
    : 0;
  const progress = periodDays ? Math.round((dayInPeriod / periodDays) * 100) : 0;
  const attendanceStatus = attendance?.status ?? "not checked in";

  return (
    <>
      <StudentNav current="today" name={profile.name} />
      <main className="min-h-svh w-full px-3 pb-24 md:px-6 lg:ml-[248px] lg:w-[calc(100%-248px)] lg:pt-6 lg:pb-9">
        <div className="mx-auto grid w-full max-w-[1440px] content-start gap-4">
          <header className="flex flex-col gap-2 md:flex-row md:items-start md:justify-between">
            <div>
              <h1 className="text-xl font-semibold leading-tight tracking-display md:text-[26px] lg:text-[30px]">Hi, {profile.name.trim().split(/\s+/)[0]}</h1>
              <p className="mt-1 text-sm text-muted-foreground">{formatSchoolDate(today)}</p>
            </div>
            <div className="flex max-w-full items-center gap-2 self-start rounded-full border px-2.5 py-[5px] text-xs text-muted-foreground">
              <CalendarDays aria-hidden="true" className="size-4 shrink-0" />
              <span className="min-w-0 truncate font-medium">{period?.name ?? "No active period"}</span>
              {period && <span className="shrink-0 text-muted-foreground">· {periodOpen ? `Day ${dayInPeriod}/${periodDays}` : today < period.start_date ? "Not started" : "Period ended"}</span>}
            </div>
          </header>

          {periodError && <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">Could not load the training period.</p>}
          {(attendanceError || reportError) && <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">Could not load today&apos;s records. Refresh the page to try again.</p>}

          <Card className="gap-2 border border-border shadow-none ring-0 md:[--card-spacing:--spacing(3)]">
            <CardHeader className="flex flex-row items-center justify-between gap-3 space-y-0">
              <CardTitle className="text-base font-semibold">Your placement</CardTitle>
              <span className="inline-flex max-w-[70%] items-center gap-1.5 rounded-full border bg-background px-2 py-1 text-xs font-semibold text-muted-foreground">
                <Building2 aria-hidden="true" className="size-3.5 shrink-0" />
                <span className="truncate">{workshop?.name ?? "No workshop assigned"}</span>
              </span>
            </CardHeader>
            <CardContent className="grid gap-4 md:grid-cols-[minmax(140px,0.5fr)_minmax(240px,1.5fr)] md:items-center">
              <div>
                <p className="text-sm text-muted-foreground">Class <strong className="ml-1 text-foreground">{classRoom?.name ?? "Not assigned"}</strong></p>
              </div>
              <div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">Training progress</span>
                  <span className="font-semibold">{progress}%</span>
                </div>
                <div
                  aria-label="Training progress"
                  aria-valuemax={100}
                  aria-valuemin={0}
                  aria-valuenow={progress}
                  className="mt-2 h-2 overflow-hidden rounded-full bg-muted"
                  role="progressbar"
                >
                  <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${progress}%` }} />
                </div>
                <p className="mt-2 text-xs text-muted-foreground">{period ? `Ends ${formatSchoolDate(period.end_date, { dateStyle: "medium" })}` : "No training period is active"}</p>
              </div>
            </CardContent>
          </Card>

          <div className="grid gap-3 md:grid-cols-2">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between gap-3">
                  <CardTitle className="text-lg font-semibold">Step 1 · Attendance</CardTitle>
                  <StatusBadge status={attendanceStatus} />
                </div>
                <CardDescription>{workshop ? `Record your arrival at ${workshop.name} for today.` : "Record your attendance after a workshop is assigned."}</CardDescription>
              </CardHeader>
              <CardContent className="grid gap-3">
                {attendance ? (
                  <div className="flex items-start gap-3 rounded-md bg-success/10 p-3 text-sm">
                    <Check aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-success" />
                    <div>
                      <p className="font-medium">Checked in at {formatSchoolTimestamp(attendance.check_in_at)}</p>
                      <p className="text-muted-foreground">Your attendance is {attendance.status}.</p>
                      {attendance.review_note && <p className="mt-2">{attendance.review_note}</p>}
                    </div>
                  </div>
                ) : !periodOpen ? (
                  <div className="flex items-start gap-3 rounded-md bg-muted p-3 text-sm">
                    <LockKeyhole aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                    <p>Attendance is disabled until an active training period begins.</p>
                  </div>
                ) : !profile.workshop_id ? (
                  <div className="flex items-start gap-3 rounded-md bg-muted p-3 text-sm">
                    <LockKeyhole aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                    <p>Ask an administrator to assign your workshop before checking in.</p>
                  </div>
                ) : <CheckInForm />}
              </CardContent>
            </Card>

            <Card className={!attendance ? "bg-muted/20" : undefined}>
              <CardHeader>
                <div className="flex items-center justify-between gap-3">
                  <CardTitle className="text-lg font-semibold">Step 2 · Daily report</CardTitle>
                  {!attendance ? <LockKeyhole aria-label="Check in required" className="size-5 text-muted-foreground" /> : <StatusBadge status={report?.status ?? "not submitted"} />}
                </div>

              </CardHeader>
              <CardContent className="grid gap-4">
                {!attendance ? (
                  <div className="grid gap-3">
                    <div className="flex items-start gap-3 rounded-md bg-muted p-3 text-sm">
                      <LockKeyhole aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                      <div>
                        <p className="font-medium">Check in first to write your report</p>
                        <p className="text-muted-foreground">Your daily report unlocks after attendance is submitted.</p>
                      </div>
                    </div>
                    <div className="grid gap-2">
                      <Label htmlFor="locked-report">What did you work on today?</Label>
                      <Textarea className="min-h-24 bg-muted/50" disabled id="locked-report" placeholder="Describe your work" />
                    </div>
                    <Button className="h-11 w-full" disabled size="lg">Send report</Button>
                  </div>
                ) : !profile.workshop_id && !report ? (
                  <p className="rounded-md bg-muted px-3 py-3 text-sm">A workshop assignment is required before you can submit a report.</p>
                ) : report && report.status === "approved" ? (
                  <div className="grid gap-3">
                    <p className="whitespace-pre-wrap text-sm">{report.body}</p>
                    {report.review_note && <p className="rounded-md bg-muted p-3 text-sm">{report.review_note}</p>}
                    <ReportAttachmentList attachments={attachments} />
                  </div>
                ) : report ? (
                  <div className="grid gap-4">
                    {report.review_note && <p className="rounded-md bg-destructive/10 p-3 text-sm"><span className="font-medium">Reviewer note: </span>{report.review_note}</p>}
                    <ReportEditor key={report.id} reportId={report.id} body={report.body} attachments={attachments} resubmitting={report.status === "rejected"} />
                  </div>
                ) : !periodOpen ? (
                  <p className="rounded-md bg-muted px-3 py-3 text-sm">Reports are available during the active training period after check-in.</p>
                ) : <ReportEditor attachments={[]} />}
              </CardContent>
            </Card>
          </div>
        </div>
      </main>
    </>
  );
}
