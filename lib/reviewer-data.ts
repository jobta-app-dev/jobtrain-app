import { cache } from "react";
import { getCurrentProfile, requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { withSignedUrls } from "@/lib/supabase/report-attachments";
import { schoolDate } from "@/lib/dates";
import { parseReviewKey, reviewKey, type QueueFilters, type ReviewKind } from "@/lib/reviews";
import type { Database } from "@/lib/database.types";

type QueueRow = Database["public"]["Views"]["review_queue"]["Row"];
export type QueueRecord = {
  id: string; key: string; kind: ReviewKind; studentId: string; studentName: string;
  className: string; workshopName: string; date: string; status: string; createdAt: string;
  body: string; checkInAt: string | null; reviewedBy: string | null; reviewedAt: string | null; reviewNote: string | null;
};

export type ReviewerRole = "teacher" | "mentor";
export const getReviewerContext = cache(async (role: ReviewerRole = "teacher") => ({ profile: await requireRole(role), supabase: await createClient() }));
export const getReviewActor = cache(async () => {
  const profile = await getCurrentProfile();
  if (!profile || profile.deleted || profile.status !== "active" || (profile.role !== "teacher" && profile.role !== "mentor")) throw new Error("An active reviewer account is required.");
  return { profile, supabase: await createClient() };
});

async function readRows<T>(load: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>, label: string) {
  const rows: T[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await load(from, from + 999);
    if (error) throw new Error(`Could not load ${label}.`);
    rows.push(...data ?? []);
    if (!data || data.length < 1000) return rows;
  }
}

export const getReviewerRoster = cache(async (role: ReviewerRole = "teacher") => {
  const { supabase, profile } = await getReviewerContext(role);
  const [profiles, assignments, allClasses, majors, workshops, totals, staffResult] = await Promise.all([
    readRows((from, to) => supabase.from("profiles").select("id, name, email, status, class_id, workshop_id").eq("role", "student").eq("deleted", false).order("id").range(from, to), "assigned students"),
    role === "teacher" ? readRows((from, to) => supabase.from("class_teachers").select("class_id").eq("teacher_id", profile.id).order("id").range(from, to), "class assignments") : [],
    readRows((from, to) => supabase.from("classes").select("id, name, major_id").order("id").range(from, to), "classes"),
    readRows((from, to) => supabase.from("majors").select("id, name").order("id").range(from, to), "majors"),
    readRows((from, to) => supabase.from("workshops").select("id, name, mentor_id").order("id").range(from, to), "workshops"),
    readRows((from, to) => supabase.from("student_review_totals").select("*").order("student_id").range(from, to), "student progress"),
    supabase.rpc("get_reviewer_staff_names"),
  ]);
  if (staffResult.error) throw new Error("Could not load assigned staff names.");
  const staff = new Map((staffResult.data ?? []).map((person) => [person.id, person.name]));
  const majorNames = new Map(majors.map((major) => [major.id, major.name]));
  const classMap = new Map(allClasses.map((item) => [item.id, item]));
  const workshopMap = new Map(workshops.map((item) => [item.id, item]));
  const statistics = new Map(totals.map((item) => [item.student_id, item]));
  const students = profiles.map((student) => {
    const group = student.class_id ? classMap.get(student.class_id) : null;
    const workshop = student.workshop_id ? workshopMap.get(student.workshop_id) : null;
    const total = statistics.get(student.id);
    return { ...student, className: group?.name ?? "Not assigned", majorId: group?.major_id ?? "", majorName: group ? majorNames.get(group.major_id) ?? "Not assigned" : "Not assigned",
      workshopName: workshop?.name ?? "Not assigned", mentorName: workshop?.mentor_id ? staff.get(workshop.mentor_id) ?? "Assigned mentor" : "Not assigned",
      attendanceTotal: total?.attendance_total ?? 0, attendanceApproved: total?.attendance_approved ?? 0,
      reportTotal: total?.report_total ?? 0, reportApproved: total?.report_approved ?? 0, lastActivity: total?.last_activity ?? null };
  });
  const assignedIds = new Set(role === "teacher" ? assignments.map((item) => item.class_id) : profiles.map((item) => item.class_id));
  return { students, staff,
    classes: allClasses.filter((item) => assignedIds.has(item.id)).map((item) => ({ ...item, majorName: majorNames.get(item.major_id) ?? "Not assigned", studentCount: students.filter((student) => student.class_id === item.id).length })),
    majors: majors.filter((major) => allClasses.some((item) => assignedIds.has(item.id) && item.major_id === major.id)),
    workshops: workshops.filter((workshop) => students.some((student) => student.workshop_id === workshop.id)) };
});

export type ReviewerStudent = Awaited<ReturnType<typeof getReviewerRoster>>["students"][number];

function toQueueRecord(row: QueueRow, students: ReviewerStudent[]): QueueRecord {
  if (!row.id || !row.student_id || !row.date || !row.created_at || !row.status || (row.kind !== "attendance" && row.kind !== "report")) throw new Error("A review record could not be loaded.");
  const student = students.find((person) => person.id === row.student_id);
  return { id: row.id, key: reviewKey(row.kind, row.id), kind: row.kind, studentId: row.student_id, date: row.date, status: row.status, createdAt: row.created_at,
    studentName: student?.name ?? "Student", className: student?.className ?? "Not assigned", workshopName: student?.workshopName ?? "Not assigned",
    body: row.body ?? "", checkInAt: row.check_in_at, reviewedBy: row.reviewed_by, reviewedAt: row.reviewed_at, reviewNote: row.review_note };
}

export async function getTeacherDashboard() {
  const [{ supabase }, roster] = await Promise.all([getReviewerContext(), getReviewerRoster()]);
  const [attendance, reports, today, recent] = await Promise.all([
    supabase.from("review_queue").select("id", { count: "exact", head: true }).eq("kind", "attendance").eq("status", "pending"),
    supabase.from("review_queue").select("id", { count: "exact", head: true }).eq("kind", "report").eq("status", "pending"),
    supabase.from("review_queue").select("id", { count: "exact", head: true }).eq("kind", "attendance").eq("date", schoolDate()),
    supabase.from("review_queue").select("*").order("created_at", { ascending: false }).order("id").limit(5),
  ]);
  if ([attendance, reports, today, recent].some((result) => result.error)) throw new Error("Could not load dashboard records.");
  return { pendingAttendance: attendance.count ?? 0, pendingReports: reports.count ?? 0, checkedInToday: today.count ?? 0, studentCount: roster.students.length,
    recent: (recent.data ?? []).map((row) => toQueueRecord(row, roster.students)) };
}

export async function getReviewQueue(filters: QueueFilters, role: ReviewerRole = "teacher") {
  if (role === "mentor") filters = { ...filters, date: "" };
  const [{ supabase }, roster] = await Promise.all([getReviewerContext(role), getReviewerRoster(role)]);
  const matchingIds = roster.students.filter((student) => student.name.toLowerCase().includes(filters.q.toLowerCase())).map((student) => student.id);
  const buildQuery = () => {
    let query = supabase.from("review_queue").select("*", { count: "exact" });
    if (filters.type !== "all") query = query.eq("kind", filters.type);
    if (filters.status !== "all") query = query.eq("status", filters.status);
    if (filters.date) query = query.eq("date", filters.date);
    if (filters.q) query = query.in("student_id", matchingIds);
    return query;
  };
  const pageSize = 25;
  let page = filters.page;
  const loadPage = (number: number) => buildQuery().order("date", { ascending: false }).order("created_at", { ascending: false }).order("kind").order("id").range((number - 1) * pageSize, number * pageSize - 1);
  let result = filters.q && matchingIds.length === 0 ? { data: [], count: 0, error: null } : await loadPage(page);
  if (result.error?.code === "PGRST103") {
    page = 1;
    result = await loadPage(page);
  }
  if (result.error) throw new Error("Could not load the review queue.");
  const total = result.count ?? 0;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (page > pages) {
    page = pages;
    result = total ? await loadPage(page) : { data: [], count: 0, error: null };
    if (result.error) throw new Error("Could not load the review queue.");
  }
  const records = (result.data ?? []).map((row) => toQueueRecord(row, roster.students));
  let selected = records.find((record) => record.key === filters.item) ?? null;
  const requested = parseReviewKey(filters.item);
  if (!selected && requested && !(filters.q && !matchingIds.length)) {
    const { data, error } = await buildQuery().eq("kind", requested.kind).eq("id", requested.id).maybeSingle();
    if (error) throw new Error("Could not load the selected review.");
    if (data) selected = toQueueRecord(data, roster.students);
  }
  selected ??= records[0] ?? null;
  const attachmentsResult = selected?.kind === "report" ? await supabase.from("report_attachments").select("*").eq("report_id", selected.id).order("created_at") : { data: [], error: null };
  if (attachmentsResult.error) throw new Error("Could not load report attachments.");
  const attachments = await withSignedUrls(supabase, attachmentsResult.data ?? []);
  return { records, selected, attachments, reviewerName: selected?.reviewedBy ? roster.staff.get(selected.reviewedBy) ?? "Assigned staff" : "Not reviewed yet", total, pages, filters: { ...filters, page } };
}

export async function getStudentReports(studentId: string, role: ReviewerRole = "teacher") {
  const { supabase } = await getReviewerContext(role);
  const { data, error } = await supabase.from("review_queue").select("*").eq("student_id", studentId).eq("kind", "report").order("date", { ascending: false }).limit(5);
  if (error) throw new Error("Could not load recent student reports.");
  return data ?? [];
}
