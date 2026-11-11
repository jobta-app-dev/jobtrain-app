import { createClient } from "@/lib/supabase/server";

export async function getAdminApprovalsData() {
  const supabase = await createClient();
  const { data: teachers, error: teacherError } = await supabase
    .from("profiles")
    .select("id, name, email, created_at")
    .eq("role", "teacher")
    .eq("status", "pending")
    .eq("deleted", false)
    .order("created_at");
  if (teacherError) throw new Error("Could not load pending teacher registrations.");

  const teacherIds = (teachers ?? []).map((teacher) => teacher.id);
  if (!teacherIds.length) return [];

  const { data: requests, error: requestError } = await supabase
    .from("teacher_requested_classes")
    .select("teacher_id, class_id")
    .in("teacher_id", teacherIds)
    .order("created_at");
  if (requestError) throw new Error("Could not load requested classes.");

  const classIds = [...new Set((requests ?? []).map((request) => request.class_id))];
  const { data: classes, error: classError } = classIds.length
    ? await supabase.from("classes").select("id, name").in("id", classIds)
    : { data: [], error: null };
  if (classError) throw new Error("Could not load requested class names.");

  const classNames = new Map((classes ?? []).map((item) => [item.id, item.name]));
  const requestedClasses = new Map<string, string[]>();
  for (const request of requests ?? []) {
    const names = requestedClasses.get(request.teacher_id) ?? [];
    const name = classNames.get(request.class_id);
    if (name) names.push(name);
    requestedClasses.set(request.teacher_id, names);
  }
  return (teachers ?? []).map((teacher) => ({ ...teacher, classes: requestedClasses.get(teacher.id) ?? [] }));
}
