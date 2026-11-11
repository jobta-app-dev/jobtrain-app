import Link from "next/link";
import { Eye, ListChecks } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { QueueRecordCard } from "@/components/teacher/queue-record-card";
import { ReviewActions } from "@/components/teacher/review-actions";
import { getReviewerContext, getTeacherDashboard } from "@/lib/reviewer-data";
import { queueHref, parseQueueFilters } from "@/lib/reviews";

export const instant = false;

export default async function TeacherDashboardPage() {
  const [{ profile }, data] = await Promise.all([getReviewerContext(), getTeacherDashboard()]);
  const stats = [["Pending attendance", data.pendingAttendance, "Across your assigned classes"], ["Pending reports", data.pendingReports, "Ready for review"], ["Checked in today", data.checkedInToday, "Your students’ attendance"], ["Assigned students", data.studentCount, "Across your classes"]] as const;
  return <>
    <header><h1 className="text-xl font-semibold leading-tight tracking-display md:text-[26px] lg:text-[30px]">Hi, {profile.name.split(/\s+/)[0]}</h1><p className="mt-1 text-muted-foreground">Here is what needs your attention today.</p></header>
    <div className="grid grid-cols-2 gap-2 md:gap-3 lg:grid-cols-4">{stats.map(([label, value, description]) => <Card key={label}><CardContent><p className="text-xs font-semibold text-muted-foreground">{label}</p><p className="mt-1 text-[27px] font-bold leading-tight tracking-display">{value}</p><p className="mt-1 text-xs text-muted-foreground">{description}</p></CardContent></Card>)}</div>
    <Card>
      <CardHeader><div className="flex flex-wrap items-center justify-between gap-3"><CardTitle className="text-lg font-semibold">Needs review</CardTitle><Button variant="outline" className="h-11 md:h-[34px]" nativeButton={false} render={<Link href="/teacher/queue" />}><Eye aria-hidden="true" />View review queue</Button></div></CardHeader>
      <CardContent className="grid gap-2">
        {data.recent.map((record) => <div className="grid gap-3 rounded-md border p-3" key={record.key}><Link className="min-w-0 rounded-md outline-offset-4 focus-visible:outline-2" href={queueHref(parseQueueFilters({ status: "all" }), { item: record.key })}><QueueRecordCard record={record} /></Link><ReviewActions record={record} /></div>)}
        {!data.recent.length && <div className="grid justify-items-center gap-2 py-8 text-center"><ListChecks className="size-8 text-muted-foreground" aria-hidden="true" /><p className="font-semibold">No submissions yet</p><p className="text-sm text-muted-foreground">Attendance and reports from your assigned students will appear here.</p></div>}
      </CardContent>
    </Card>
  </>;
}
