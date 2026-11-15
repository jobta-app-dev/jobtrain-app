import Link from "next/link";
import { Activity, ArrowUpRight, Building2, ClipboardCheck, GraduationCap, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatSchoolTimestamp } from "@/lib/dates";
import { AttendanceChart } from "@/components/admin/attendance-chart";

type DashboardData = Awaited<ReturnType<typeof import("@/lib/admin-dashboard-data").getAdminDashboardData>>;

export function AdminDashboard({ data }: { data: DashboardData }) {
  return <>
    <header><h1 className="text-xl font-semibold tracking-display md:text-[26px] lg:text-[30px]">Dashboard</h1><p className="mt-1 text-sm text-muted-foreground">School-wide job training overview.</p></header>
    <Card className="border-primary/15 bg-primary/[0.035] py-0"><CardContent className="flex flex-wrap items-center justify-between gap-3 py-3"><div className="flex items-center gap-3"><ShieldCheck aria-hidden="true" className="size-5 shrink-0" /><p className="text-sm">Teacher registrations waiting for review: <strong>{data.pendingTeachers}</strong></p></div><Button className="h-10" variant="outline" nativeButton={false} render={<Link href="/admin/approvals" />}>Review approvals<ArrowUpRight aria-hidden="true" /></Button></CardContent></Card>
    <section aria-label="School metrics" className="grid grid-cols-2 gap-2 md:gap-3 lg:grid-cols-4">
      <Metric icon={<GraduationCap aria-hidden="true" />} label="Total students" value={data.studentCount} hint="Active student accounts" />
      <Metric icon={<Building2 aria-hidden="true" />} label="Workshops" value={data.workshopCount} hint="School placements" />
      <Metric icon={<Activity aria-hidden="true" />} label="Today's attendance" value={`${data.attendanceRate}%`} hint={`${data.attendedToday} of ${data.studentCount} active students`} />
      <Metric icon={<ClipboardCheck aria-hidden="true" />} label="Pending reviews" value={data.pendingReviews} hint="Attendance and reports" />
    </section>
    <div className="grid gap-4 lg:grid-cols-2">
      <AttendanceChart data={data.attendance} />
      <Card><CardHeader><CardTitle className="text-base">Recent activity</CardTitle></CardHeader><CardContent>
        {data.recent.length ? <ul className="grid gap-2">{data.recent.map((activity) => <li className="flex gap-3 rounded-md border p-3" key={activity.id}><span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-muted"><Activity className="size-4" /></span><div className="min-w-0 flex-1"><p className="text-sm font-semibold">{activity.action.replaceAll(".", " ").replaceAll("_", " ")}</p><p className="truncate text-xs text-muted-foreground">{activity.actorName} · {activity.target_type}{activity.target_id ? ` · ${activity.target_id.slice(0, 8)}` : ""}</p><time className="mt-1 block text-xs text-muted-foreground" dateTime={activity.created_at}>{formatSchoolTimestamp(activity.created_at)}</time></div></li>)}</ul> : <p className="py-8 text-center text-sm text-muted-foreground">No activity recorded yet.</p>}
      </CardContent></Card>
    </div>
  </>;
}

function Metric({ icon, label, value, hint }: { icon: React.ReactNode; label: string; value: string | number; hint: string }) {
  return <Card><CardContent className="grid gap-3 py-4"><div className="flex items-center justify-between gap-2"><p className="text-sm font-medium text-muted-foreground">{label}</p><span className="text-muted-foreground">{icon}</span></div><p className="text-3xl font-semibold tabular-nums">{value}</p><p className="text-xs text-muted-foreground">{hint}</p></CardContent></Card>;
}
