import { getAdminRequest } from "@/lib/admin-request";
import { createAdminClient } from "@/lib/supabase/admin";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const gate = await getAdminRequest(request);
  if ("response" in gate) return gate.response;
  const { id } = await context.params;
  const targetId = id.toLowerCase();
  if (!uuid.test(id) || targetId === gate.actorId.toLowerCase()) return Response.json({ error: "This account cannot be edited here." }, { status: 400 });

  let body: { deleted?: unknown; name?: unknown; email?: unknown; classId?: unknown; workshopId?: unknown };
  try { body = await request.json(); }
  catch { return Response.json({ error: "Invalid request." }, { status: 400 }); }

  const service = createAdminClient();
  const { data: profile, error: profileError } = await service.from("profiles")
    .select("id, name, email, role, deleted, class_id, workshop_id").eq("id", targetId).maybeSingle();
  if (profileError || !profile) return Response.json({ error: "User not found." }, { status: 404 });

  if (typeof body.deleted === "boolean" && Object.keys(body).length === 1) {
    const { error } = await service.from("profiles").update({ deleted: body.deleted }).eq("id", targetId);
    if (error) return Response.json({ error: "Could not update this account." }, { status: 400 });
    const { error: auditError } = await service.from("audit_logs").insert({
      actor_id: gate.actorId, action: body.deleted ? "admin.deactivate_user" : "admin.reactivate_user", target_type: "profiles", target_id: targetId,
      before: { deleted: profile.deleted }, after: { deleted: body.deleted },
    });
    if (auditError) return Response.json({ error: "Account status changed, but the audit entry could not be saved. Refresh before retrying." }, { status: 500 });
    return Response.json({ ok: true });
  }

  const name = typeof body.name === "string" ? body.name.trim() : "";
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!name || name.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    return Response.json({ error: "Enter a valid name and email." }, { status: 400 });
  }
  const classId = typeof body.classId === "string" && body.classId ? body.classId : null;
  const workshopId = typeof body.workshopId === "string" && body.workshopId ? body.workshopId : null;
  if (profile.role === "student" && !classId) return Response.json({ error: "Choose a class for the student." }, { status: 400 });
  if (profile.role !== "student" && (body.classId || body.workshopId)) return Response.json({ error: "Only student placement can be changed here." }, { status: 400 });
  if (profile.role === "student" && classId) {
    const { data } = await gate.supabase.from("classes").select("id").eq("id", classId).maybeSingle();
    if (!data) return Response.json({ error: "Choose an available class." }, { status: 400 });
  }
  if (profile.role === "student" && workshopId) {
    const { data } = await gate.supabase.from("workshops").select("id").eq("id", workshopId).maybeSingle();
    if (!data) return Response.json({ error: "Choose an available workshop." }, { status: 400 });
  }

  const emailChanged = email !== profile.email;
  if (emailChanged) {
    const { error } = await service.auth.admin.updateUserById(targetId, { email, email_confirm: true });
    if (error) return Response.json({ error: "Could not update this email. It may already be in use." }, { status: 400 });
  }
  const update = profile.role === "student" ? { name, class_id: classId, workshop_id: workshopId } : { name };
  const { error: updateError } = await service.from("profiles").update(update).eq("id", targetId);
  if (updateError) {
    if (emailChanged) await service.auth.admin.updateUserById(targetId, { email: profile.email, email_confirm: true });
    return Response.json({ error: "Could not save this user. Try again." }, { status: 400 });
  }
  const { error: auditError } = await service.from("audit_logs").insert({
    actor_id: gate.actorId, action: "admin.update_user", target_type: "profiles", target_id: targetId,
    before: { name: profile.name, email: profile.email, class_id: profile.class_id, workshop_id: profile.workshop_id },
    after: { name, email, class_id: profile.role === "student" ? classId : profile.class_id, workshop_id: profile.role === "student" ? workshopId : profile.workshop_id },
  });
  if (auditError) return Response.json({ error: "Changes were saved, but the audit entry could not be saved. Refresh before retrying." }, { status: 500 });
  return Response.json({ ok: true });
}
