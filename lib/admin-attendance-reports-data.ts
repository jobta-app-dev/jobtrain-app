import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { withSignedUrls } from "@/lib/supabase/report-attachments";
import { isUuid, parseReviewKey, reviewKey } from "@/lib/reviews";
import type { Database } from "@/lib/database.types";

type ReviewRow = Database["public"]["Views"]["review_queue"]["Row"];
type ReviewKind = "attendance" | "report";
type ReviewStatus = "pending" | "approved" | "rejected";
export type AdminReviewFilters = {
  kind: ReviewKind;
  status: ReviewStatus | "all";
  q: string;
  date: string;
  classId: string;
  workshopId: string;
  page: number;
  item: string;
};
export type AdminReviewRecord = {
  id: string;
  key: string;
  kind: ReviewKind;
  date: string;
  status: ReviewStatus;
  studentName: string;
  studentDeleted: boolean;
  className: string;
  workshopName: string;
  body: string;
  checkInAt: string | null;
  reviewedAt: string | null;
  reviewNote: string | null;
  reviewerName: string | null;
};
export type AdminAttendanceReportsData = {
  records: AdminReviewRecord[];
  selected: AdminReviewRecord | null;
  attachments: Awaited<ReturnType<typeof withSignedUrls>>;
  total: number;
  pages: number;
  filters: AdminReviewFilters;
  classes: { id: string; name: string }[];
  workshops: { id: string; name: string }[];
};

const pageSize = 25;

export function parseAdminReviewFilters(params: Record<string, string | string[] | undefined>): AdminReviewFilters {
  const value = (key: string) => typeof params[key] === "string" ? params[key] as string : "";
  const kind = value("kind");
  const status = value("status");
  const date = value("date");
  const validDate = /^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(Date.parse(`${date}T00:00:00Z`)) && new Date(`${date}T00:00:00Z`).toISOString().slice(0, 10) === date;
  const page = Number(value("page") || 1);
  const item = parseReviewKey(value("item")) ? value("item") : "";
  return {
    kind: kind === "report" ? "report" : "attendance",
    status: status === "pending" || status === "approved" || status === "rejected" ? status : "all",
    q: value("q").trim().slice(0, 100),
    date: validDate ? date : "",
    classId: isUuid(value("class")) ? value("class") : "",
    workshopId: isUuid(value("workshop")) ? value("workshop") : "",
    page: Number.isSafeInteger(page) && page > 0 ? Math.min(page, 10000) : 1,
    item,
  };
}

function toRecord(
  row: ReviewRow,
  people: Map<string, { name: string; class_id: string | null; workshop_id: string | null; deleted: boolean }>,
  classes: Map<string, string>,
  workshops: Map<string, string>,
): AdminReviewRecord | null {
  if (!row.id || !row.date || !row.student_id || (row.kind !== "attendance" && row.kind !== "report") || (row.status !== "pending" && row.status !== "approved" && row.status !== "rejected")) return null;
  const student = people.get(row.student_id);
  const reviewer = row.reviewed_by ? people.get(row.reviewed_by) : null;
  return {
    id: row.id,
    key: reviewKey(row.kind, row.id),
    kind: row.kind,
    date: row.date,
    status: row.status,
    studentName: student?.name ?? "Student",
    studentDeleted: student?.deleted ?? false,
    className: student?.class_id ? classes.get(student.class_id) ?? "Not assigned" : "Not assigned",
    workshopName: student?.workshop_id ? workshops.get(student.workshop_id) ?? "Not assigned" : "Not assigned",
    body: row.body ?? "",
    checkInAt: row.check_in_at,
    reviewedAt: row.reviewed_at,
    reviewNote: row.review_note,
    reviewerName: reviewer?.name ?? null,
  };
}

export async function getAdminAttendanceReportsData(filters: AdminReviewFilters): Promise<AdminAttendanceReportsData> {
  await requireRole("admin");
  const supabase = await createClient();
  const [classResult, workshopResult] = await Promise.all([
    supabase.from("classes").select("id, name").order("name"),
    supabase.from("workshops").select("id, name").order("name"),
  ]);
  if (classResult.error || workshopResult.error) throw new Error("Could not load filter options.");
  const classes = classResult.data ?? [];
  const workshops = workshopResult.data ?? [];
  const loadPage = (page: number) => {
    return supabase.rpc("filter_admin_review_queue", {
      p_kind: filters.kind,
      p_status: filters.status === "all" ? null : filters.status,
      p_date: filters.date || null,
      p_student_name: filters.q || null,
      p_class_id: filters.classId || null,
      p_workshop_id: filters.workshopId || null,
    }, { count: "exact" }).select("*").range((page - 1) * pageSize, page * pageSize - 1);
  };

  let page = filters.page;
  let result = await loadPage(page);
  if (result.error?.code === "PGRST103") {
    page = 1;
    result = await loadPage(page);
  }
  if (result.error) throw new Error("Could not load attendance and reports.");
  const total = result.count ?? 0;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (page > pages) {
    page = pages;
    result = await loadPage(page);
    if (result.error) throw new Error("Could not load attendance and reports.");
  }

  const rows = result.data ?? [];
  const requested = parseReviewKey(filters.item);
  let selectedRow = rows.find((row) => row.kind && row.id && reviewKey(row.kind as ReviewKind, row.id) === filters.item) ?? null;
  if (!selectedRow && requested) {
    const { data, error } = await supabase.from("review_queue").select("*").eq("kind", requested.kind).eq("id", requested.id).maybeSingle();
    if (error) throw new Error("Could not load the selected record.");
    selectedRow = data;
  }
  const personIds = [...new Set([...rows, ...(selectedRow ? [selectedRow] : [])].flatMap((row) => [row.student_id, row.reviewed_by]).filter((id): id is string => Boolean(id)))];
  const [peopleResult, attachmentsResult] = await Promise.all([
    personIds.length ? supabase.from("profiles").select("id, name, class_id, workshop_id, deleted").in("id", personIds) : Promise.resolve({ data: [], error: null }),
    selectedRow?.kind === "report" ? supabase.from("report_attachments").select("*").eq("report_id", selectedRow.id ?? "").order("created_at") : Promise.resolve({ data: [], error: null }),
  ]);
  if (peopleResult.error || attachmentsResult.error) throw new Error("Could not load record details.");
  const people = new Map((peopleResult.data ?? []).map((person) => [person.id, person]));
  const classNames = new Map(classes.map((item) => [item.id, item.name]));
  const workshopNames = new Map(workshops.map((item) => [item.id, item.name]));
  const records = rows.map((row) => toRecord(row, people, classNames, workshopNames)).filter((record): record is AdminReviewRecord => record !== null);
  const selected = selectedRow ? toRecord(selectedRow, people, classNames, workshopNames) : null;
  const attachments = await withSignedUrls(supabase, attachmentsResult.data ?? []);
  return { records, selected, attachments, total, pages, filters: { ...filters, page }, classes, workshops };
}
