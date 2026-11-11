import { createClient } from "@/lib/supabase/server";
import { schoolDate } from "@/lib/dates";

type AttendanceDate = { id: string; student_id: string; date: string };

export type AttendancePoint = { date: string; count: number; rate: number };

export function shiftSchoolDate(date: string, days: number) {
  const shifted = new Date(`${date}T12:00:00Z`);
  shifted.setUTCDate(shifted.getUTCDate() + days);
  return shifted.toISOString().slice(0, 10);
}

export function buildAttendanceSeries(today: string, rows: AttendanceDate[], studentIds: ReadonlySet<string>): AttendancePoint[] {
  const counts = new Map<string, number>();
  for (const row of rows) {
    if (studentIds.has(row.student_id)) counts.set(row.date, (counts.get(row.date) ?? 0) + 1);
  }
  return Array.from({ length: 14 }, (_, index) => {
    const date = shiftSchoolDate(today, index - 13);
    const count = counts.get(date) ?? 0;
    return { date, count, rate: studentIds.size ? Math.min(100, Math.round(count / studentIds.size * 100)) : 0 };
  });
}

async function getActiveStudentIds(supabase: Awaited<ReturnType<typeof createClient>>) {
  const ids = new Set<string>();
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase.from("profiles").select("id").eq("role", "student").eq("status", "active").eq("deleted", false).order("id").range(from, from + 999);
    if (error) throw new Error("Could not load active students.");
    for (const student of data ?? []) ids.add(student.id);
    if (!data || data.length < 1000) return ids;
  }
}

async function getAttendanceDates(supabase: Awaited<ReturnType<typeof createClient>>, fromDate: string, toDate: string) {
  const rows: AttendanceDate[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase.from("attendance").select("id, student_id, date").gte("date", fromDate).lte("date", toDate).order("id").range(from, from + 999);
    if (error) throw new Error("Could not load attendance history.");
    rows.push(...data ?? []);
    if (!data || data.length < 1000) return rows;
  }
}

export async function getAdminDashboardData() {
  const supabase = await createClient();
  const today = schoolDate();
  const fromDate = shiftSchoolDate(today, -13);
  const [studentIds, workshops, pendingTeachers, pendingReviews, activityResult, attendanceRows] = await Promise.all([
    getActiveStudentIds(supabase),
    supabase.from("workshops").select("id", { count: "exact", head: true }),
    supabase.from("profiles").select("id", { count: "exact", head: true }).eq("role", "teacher").eq("status", "pending").eq("deleted", false),
    supabase.from("review_queue").select("id", { count: "exact", head: true }).eq("status", "pending"),
    supabase.from("audit_logs").select("id, actor_id, action, target_type, target_id, created_at").order("created_at", { ascending: false }).order("id").limit(5),
    getAttendanceDates(supabase, fromDate, today),
  ]);
  if ([workshops, pendingTeachers, pendingReviews, activityResult].some((result) => result.error)) throw new Error("Could not load the admin dashboard.");
  const activities = activityResult.data ?? [];
  const actorIds = [...new Set(activities.map((activity) => activity.actor_id).filter((id): id is string => Boolean(id)))];
  const actorsResult = actorIds.length ? await supabase.from("profiles").select("id, name").in("id", actorIds) : { data: [], error: null };
  if (actorsResult.error) throw new Error("Could not load recent activity names.");
  const actorNames = new Map((actorsResult.data ?? []).map((actor) => [actor.id, actor.name]));
  const studentCount = studentIds.size;
  const attendance = buildAttendanceSeries(today, attendanceRows, studentIds);
  const attendedToday = attendance.at(-1)?.count ?? 0;
  return {
    today,
    studentCount,
    workshopCount: workshops.count ?? 0,
    pendingTeachers: pendingTeachers.count ?? 0,
    pendingReviews: pendingReviews.count ?? 0,
    attendedToday,
    attendanceRate: studentCount ? Math.min(100, Math.round(attendedToday / studentCount * 100)) : 0,
    attendance,
    recent: activities.map((activity) => ({ ...activity, actorName: activity.actor_id ? actorNames.get(activity.actor_id) ?? "Former user" : "System" })),
  };
}
