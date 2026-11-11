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

export async function getAdminClassesData() {
  const supabase = await createClient();
  const [majors, classes, teachers, assignments, students] = await Promise.all([
    readRows((from, to) => supabase.from("majors").select("id, name").order("name").range(from, to), "majors"),
    readRows((from, to) => supabase.from("classes").select("id, name, major_id").order("name").range(from, to), "classes"),
    readRows((from, to) => supabase.from("profiles").select("id, name, status, deleted").eq("role", "teacher").order("name").range(from, to), "teachers"),
    readRows((from, to) => supabase.from("class_teachers").select("class_id, teacher_id").order("id").range(from, to), "class assignments"),
    readRows((from, to) => supabase.from("profiles").select("class_id").eq("role", "student").order("id").range(from, to), "student counts"),
  ]);
  const majorNames = new Map(majors.map((major) => [major.id, major.name]));
  const teacherNames = new Map(teachers.map((teacher) => [teacher.id, teacher.name]));
  const teacherIdsByClass = new Map<string, string[]>();
  for (const assignment of assignments) {
    teacherIdsByClass.set(assignment.class_id, [...(teacherIdsByClass.get(assignment.class_id) ?? []), assignment.teacher_id]);
  }
  const studentCounts = new Map<string, number>();
  for (const student of students) {
    if (student.class_id) studentCounts.set(student.class_id, (studentCounts.get(student.class_id) ?? 0) + 1);
  }
  const classRows = classes.map((item) => {
    const teacherIds = teacherIdsByClass.get(item.id) ?? [];
    return { ...item, majorName: majorNames.get(item.major_id) ?? "Unknown major", teacherIds,
      teacherNames: teacherIds.map((id) => teacherNames.get(id) ?? "Former teacher").join(", ") || "—",
      studentCount: studentCounts.get(item.id) ?? 0 };
  });
  return {
    majors: majors.map((major) => ({ ...major, classes: classes.filter((item) => item.major_id === major.id).map(({ name }) => name), classCount: classes.filter((item) => item.major_id === major.id).length })),
    classes: classRows,
    teachers: teachers.filter((teacher) => teacher.status === "active" && !teacher.deleted).map(({ id, name }) => ({ id, name })),
  };
}
