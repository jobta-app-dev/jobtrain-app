import { createClient } from "@/lib/supabase/server";

export const adminUserRoles = ["student", "teacher", "mentor", "admin"] as const;
export const adminUserStatuses = ["active", "pending", "rejected", "deactivated"] as const;
export type AdminUserRole = typeof adminUserRoles[number];
export type AdminUserStatus = typeof adminUserStatuses[number];

export function sanitizeUserSearch(value: string) {
  return value.replace(/[^a-zA-Z0-9@._+\-\s]/g, "").trim().slice(0, 80);
}

export function normalizeUserFilters(filters: { q?: string; role?: string; status?: string; page?: string }) {
  const q = sanitizeUserSearch(filters.q ?? "");
  const role = adminUserRoles.includes(filters.role as AdminUserRole) ? filters.role as AdminUserRole : "all";
  const status = adminUserStatuses.includes(filters.status as AdminUserStatus) ? filters.status as AdminUserStatus : "all";
  const page = Math.max(1, Math.min(10000, Number.parseInt(filters.page ?? "1", 10) || 1));
  const pageSize = 50;
  return { q, role, status, page, pageSize, from: (page - 1) * pageSize, to: page * pageSize - 1 };
}

export async function getAdminUsersData(filters: { q?: string; role?: string; status?: string; page?: string }) {
  const { q, role, status, page, pageSize, from, to } = normalizeUserFilters(filters);
  const supabase = await createClient();
  let query = supabase.from("profiles").select("id, name, email, role, status, deleted, class_id, workshop_id, created_at", { count: "exact" });

  if (q) query = query.or(`name.ilike.%${q}%,email.ilike.%${q}%`);
  if (role !== "all") query = query.eq("role", role);
  if (status === "deactivated") query = query.eq("deleted", true);
  else if (status !== "all") query = query.eq("status", status).eq("deleted", false);

  const { data: profiles, count, error } = await query.order("name").order("id").range(from, to);
  if (error) throw new Error("Could not load users.");
  const rows = profiles ?? [];
  const teacherIds = rows.filter((profile) => profile.role === "teacher").map((profile) => profile.id);
  const classIds = [...new Set([...rows.map((profile) => profile.class_id).filter((id): id is string => Boolean(id))])];
  const [requestedClasses, teacherAssignments] = await Promise.all([
    classIds.length ? supabase.from("classes").select("id, name").in("id", classIds) : Promise.resolve({ data: [], error: null }),
    teacherIds.length ? supabase.from("class_teachers").select("teacher_id, class_id").in("teacher_id", teacherIds) : Promise.resolve({ data: [], error: null }),
  ]);
  if (requestedClasses.error || teacherAssignments.error) throw new Error("Could not load user placements.");

  const assignedClassIds = [...new Set([...(requestedClasses.data ?? []).map((item) => item.id), ...(teacherAssignments.data ?? []).map((item) => item.class_id)])];
  const workshopIds = [...new Set(rows.map((profile) => profile.workshop_id).filter((id): id is string => Boolean(id)))];
  const [classes, workshops] = await Promise.all([
    assignedClassIds.length ? supabase.from("classes").select("id, name").in("id", assignedClassIds) : Promise.resolve({ data: [], error: null }),
    workshopIds.length ? supabase.from("workshops").select("id, name").in("id", workshopIds) : Promise.resolve({ data: [], error: null }),
  ]);
  if (classes.error || workshops.error) throw new Error("Could not load user placement names.");

  const classNames = new Map((classes.data ?? []).map((item) => [item.id, item.name]));
  const workshopNames = new Map((workshops.data ?? []).map((item) => [item.id, item.name]));
  const assignedNames = new Map<string, string[]>();
  for (const assignment of teacherAssignments.data ?? []) {
    const name = classNames.get(assignment.class_id);
    if (name) assignedNames.set(assignment.teacher_id, [...(assignedNames.get(assignment.teacher_id) ?? []), name]);
  }
  const { data: classOptions, error: classOptionsError } = await supabase.from("classes").select("id, name").order("name").limit(500);
  const { data: workshopOptions, error: workshopOptionsError } = await supabase.from("workshops").select("id, name").order("name").limit(500);
  if (classOptionsError || workshopOptionsError) throw new Error("Could not load user form options.");

  return {
    q, role, status, page, pageSize, total: count ?? 0,
    rows: rows.map((profile) => ({
      ...profile,
      placement: profile.role === "student"
        ? [classNames.get(profile.class_id ?? ""), workshopNames.get(profile.workshop_id ?? "")].filter(Boolean).join(" · ") || "Unassigned"
        : profile.role === "teacher"
          ? assignedNames.get(profile.id)?.join(", ") || "No classes assigned"
          : profile.role === "mentor"
            ? workshopNames.get(profile.workshop_id ?? "") || "No workshop assigned"
            : "—",
      classes: assignedNames.get(profile.id) ?? [],
    })),
    classOptions: classOptions ?? [],
    workshopOptions: workshopOptions ?? [],
  };
}
