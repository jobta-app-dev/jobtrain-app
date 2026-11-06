import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/student/status-badge";
import { getTeacherRoster, getTeacherStudentReports } from "@/lib/teacher-data";
import { isUuid, parseQueueFilters, queueHref, reviewKey } from "@/lib/reviews";
import { formatSchoolDate } from "@/lib/dates";

export const instant = false;

export default async function TeacherStudentPage({ params }: PageProps<"/teacher/students/[id]">) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const roster = await getTeacherRoster();
  const student = roster.students.find((person) => person.id === id);
  if (!student) notFound();
  const reports = await getTeacherStudentReports(id);
  return <>
    <Button className="justify-self-start" variant="ghost" nativeButton={false} render={<Link href="/teacher/students" />}><ArrowLeft aria-hidden="true" />My Students</Button>
    <header><h1 className="text-xl font-semibold tracking-display md:text-[26px] lg:text-[30px]">{student.name}</h1><p className="mt-1 text-sm text-muted-foreground">Student detail · Read-only</p></header>
    <Card><CardHeader><div className="flex items-center justify-between gap-3"><CardTitle className="text-lg">Placement details</CardTitle><StatusBadge status={student.status} /></div><CardDescription>Contact admin to change this student’s placement.</CardDescription></CardHeader><CardContent><dl className="grid gap-4 sm:grid-cols-2">{[["Email", student.email], ["Major", student.majorName], ["Class", student.className], ["Workshop", student.workshopName], ["Mentor", student.mentorName]].map(([label, value]) => <div key={label}><dt className="text-xs font-semibold text-muted-foreground">{label}</dt><dd className="mt-1 break-words text-sm">{value}</dd></div>)}</dl></CardContent></Card>
    <div className="grid grid-cols-2 gap-3">{[["Attendance", student.attendanceApproved, student.attendanceTotal], ["Reports", student.reportApproved, student.reportTotal]].map(([label, approved, total]) => <Card key={label}><CardContent><p className="text-sm font-semibold">{label}</p><p className="mt-2 text-2xl font-bold">{total}</p><p className="mt-1 text-xs text-muted-foreground">{approved} approved / {total} total</p></CardContent></Card>)}</div>
    <Card><CardHeader><CardTitle className="text-lg">Recent reports</CardTitle><CardDescription>Up to five most recent submissions.</CardDescription></CardHeader><CardContent className="grid gap-2">{reports.map((report) => <Link className="grid gap-2 rounded-md border p-3 outline-offset-4 hover:bg-muted/50 focus-visible:outline-2" key={report.id} href={queueHref(parseQueueFilters({ status: "all", type: "report" }), { item: reviewKey("report", report.id!) })}><div className="flex items-center justify-between gap-2"><span className="text-sm font-semibold">{formatSchoolDate(report.date!, { dateStyle: "medium" })}</span><StatusBadge status={report.status!} /></div><p className="line-clamp-2 whitespace-pre-wrap text-sm text-muted-foreground">{report.body || "Attachment-only report"}</p></Link>)}{!reports.length && <p className="py-5 text-center text-sm text-muted-foreground">No reports submitted yet.</p>}</CardContent></Card>
  </>;
}
