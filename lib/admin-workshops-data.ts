import { createClient } from "@/lib/supabase/server";

async function readRows<T>(load: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>, label: string) {
  const rows: T[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await load(from, from + 999);
    if (error) throw new Error(`Could not load ${label}.`);
    rows.push(...data ?? []);
    if (!data || data.length < 1000) return rows;
  }
}

export async function getAdminWorkshopsData() {
  const supabase = await createClient();
  const [workshops, mentors, students] = await Promise.all([
    readRows((from, to) => supabase.from("workshops").select("id, name, address, mentor_id").order("name").range(from, to), "workshops"),
    readRows((from, to) => supabase.from("profiles").select("id, name, status, deleted, workshop_id").eq("role", "mentor").order("name").range(from, to), "mentors"),
    readRows((from, to) => supabase.from("profiles").select("workshop_id").eq("role", "student").order("id").range(from, to), "student counts"),
  ]);
  const mentorsById = new Map(mentors.map((mentor) => [mentor.id, mentor]));
  const studentCounts = new Map<string, number>();
  for (const student of students) {
    if (student.workshop_id) studentCounts.set(student.workshop_id, (studentCounts.get(student.workshop_id) ?? 0) + 1);
  }
  return {
    workshops: workshops.map((workshop) => ({
      ...workshop,
      mentorName: workshop.mentor_id ? mentorsById.get(workshop.mentor_id)?.name ?? "Former mentor" : "No mentor",
      mentorInactive: workshop.mentor_id ? !mentorsById.has(workshop.mentor_id) || mentorsById.get(workshop.mentor_id)?.status !== "active" || Boolean(mentorsById.get(workshop.mentor_id)?.deleted) : false,
      studentCount: studentCounts.get(workshop.id) ?? 0,
    })),
    mentors: mentors.map(({ id, name, status, deleted, workshop_id }) => ({ id, name, status, deleted, workshopId: workshop_id })),
  };
}
