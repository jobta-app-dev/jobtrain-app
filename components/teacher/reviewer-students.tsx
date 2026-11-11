import Link from "next/link";
import { StudentFilters, type StudentFilterValues } from "@/components/teacher/filters";
import { StatusBadge } from "@/components/student/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getReviewerRoster, type ReviewerStudent, type ReviewerRole } from "@/lib/reviewer-data";
import { formatSchoolTimestamp } from "@/lib/dates";

export async function ReviewerStudentsPage({ searchParams, role }: { searchParams: Record<string, string | string[] | undefined>; role: ReviewerRole }) {
  const [params, roster] = await Promise.all([searchParams, getReviewerRoster(role)]);
  const text = (key: string) => typeof params[key] === "string" ? (params[key] as string).trim().slice(0, 100) : "";
  const filters: StudentFilterValues = { q: text("q"), major: text("major") || "all", class: text("class") || "all", workshop: text("workshop") || "all" };
  const students = roster.students.filter((student) => student.name.toLowerCase().includes(filters.q.toLowerCase()) && (filters.major === "all" || student.majorId === filters.major) && (filters.class === "all" || student.class_id === filters.class) && (filters.workshop === "all" || student.workshop_id === filters.workshop)).sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
  const pages = Math.max(1, Math.ceil(students.length / 25));
  const page = Math.min(pages, Math.max(1, Math.floor(Number(text("page")) || 1)));
  const visible = students.slice((page - 1) * 25, page * 25);
  const href = (next: number) => { const query = new URLSearchParams(filters); query.set("page", String(next)); return `/${role}/students?${query}`; };
  return <>
    <header><h1 className="text-xl font-semibold tracking-display md:text-[26px] lg:text-[30px]">My Students</h1><p className="mt-1 text-sm text-muted-foreground">{role === "teacher" ? "Review progress across your assigned classes." : "Review progress for students at your workshop."}</p></header>
    <StudentFilters key={JSON.stringify(filters)} role={role} filters={filters} classes={roster.classes} majors={roster.majors} workshops={roster.workshops} />
    <p className="text-sm text-muted-foreground">{students.length} {students.length === 1 ? "student" : "students"}</p>
    {!!visible.length && <>
      <Card className="hidden overflow-hidden lg:block"><Table><TableHeader><TableRow>{["Name", "Major / Class", "Workshop", "Attendance approved / total", "Reports approved / total", "Last activity", "Status"].map((label) => <TableHead key={label}>{label}</TableHead>)}</TableRow></TableHeader><TableBody>{visible.map((student) => <TableRow key={student.id}><TableCell><Link className="font-semibold underline-offset-4 hover:underline" href={`/${role}/students/${student.id}`}>{student.name}</Link></TableCell><TableCell><p>{student.majorName}</p><p className="text-xs text-muted-foreground">{student.className}</p></TableCell><TableCell>{student.workshopName}</TableCell><TableCell><p className="mb-2 tabular-nums">{student.attendanceApproved} / {student.attendanceTotal}</p><Progress aria-label={`${student.name}: attendance approved`} value={student.attendanceTotal ? student.attendanceApproved / student.attendanceTotal * 100 : 0} /></TableCell><TableCell>{student.reportApproved} / {student.reportTotal}</TableCell><TableCell>{lastActivity(student)}</TableCell><TableCell><StatusBadge status={student.status} /></TableCell></TableRow>)}</TableBody></Table></Card>
      <div className="grid gap-3 lg:hidden">{visible.map((student) => <Link className="rounded-lg outline-offset-4 focus-visible:outline-2" key={student.id} href={`/${role}/students/${student.id}`}><Card><CardContent className="grid gap-3"><div className="flex items-start justify-between gap-2"><div className="min-w-0"><p className="break-words font-semibold">{student.name}</p><p className="mt-1 text-xs text-muted-foreground">{student.majorName} · {student.className} · {student.workshopName}</p></div><StatusBadge status={student.status} /></div><div className="border-t pt-3 text-xs"><p>Attendance approved {student.attendanceApproved} / {student.attendanceTotal} · Reports {student.reportApproved} / {student.reportTotal}</p><p className="mt-1 text-muted-foreground">Last activity: {lastActivity(student)}</p></div></CardContent></Card></Link>)}</div>
    </>}
    {!students.length && <Card><CardContent className="py-8 text-center"><p className="font-semibold">No students found</p><p className="mt-1 text-sm text-muted-foreground">Change your search or filters. Class assignments are managed by admin.</p></CardContent></Card>}
    {pages > 1 && <nav aria-label="Student pages" className="flex items-center justify-between gap-2"><Button variant="outline" disabled={page <= 1} nativeButton={false} render={<Link href={href(page - 1)} />}>Previous</Button><p className="text-sm">Page {page} of {pages}</p><Button variant="outline" disabled={page >= pages} nativeButton={false} render={<Link href={href(page + 1)} />}>Next</Button></nav>}
  </>;
}

function lastActivity(student: ReviewerStudent) { return student.lastActivity ? formatSchoolTimestamp(student.lastActivity) : "No activity"; }
