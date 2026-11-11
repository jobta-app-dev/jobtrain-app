import { randomBytes } from "node:crypto";
import { getAdminRequest } from "@/lib/admin-request";
import { createAdminClient } from "@/lib/supabase/admin";
import { adminUserRoles, type AdminUserRole } from "@/lib/admin-users-data";

type NewUser = { name?: unknown; email?: unknown; password?: unknown; role?: unknown; classId?: unknown; workshopId?: unknown };

export async function POST(request: Request) {
  const gate = await getAdminRequest(request);
  if ("response" in gate) return gate.response;

  let body: NewUser;
  try { body = await request.json(); }
  catch { return Response.json({ error: "Invalid request." }, { status: 400 }); }

  const name = typeof body.name === "string" ? body.name.trim() : "";
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  const role = body.role;
  const userRole = role as AdminUserRole;
  const classId = typeof body.classId === "string" && body.classId ? body.classId : null;
  const workshopId = typeof body.workshopId === "string" && body.workshopId ? body.workshopId : null;
  if (!name || name.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254
      || password.length < 8 || password.length > 72 || !adminUserRoles.includes(role as typeof adminUserRoles[number])) {
    return Response.json({ error: "Check the name, email, role, and temporary password (8–72 characters)." }, { status: 400 });
  }
  if ((role === "student" && !classId) || (role === "mentor" && !workshopId)) {
    return Response.json({ error: role === "student" ? "Choose a class for the student." : "Choose a workshop for the mentor." }, { status: 400 });
  }

  if (role === "student" && classId) {
    const { data, error } = await gate.supabase.from("classes").select("id").eq("id", classId).maybeSingle();
    if (error || !data) return Response.json({ error: "Choose an available class." }, { status: 400 });
  }
  if (role === "student" && workshopId) {
    const { data, error } = await gate.supabase.from("workshops").select("id").eq("id", workshopId).maybeSingle();
    if (error || !data) return Response.json({ error: "Choose an available workshop." }, { status: 400 });
  }
  if (role === "mentor" && workshopId) {
    const { data, error } = await gate.supabase.from("workshops").select("id").eq("id", workshopId).is("mentor_id", null).maybeSingle();
    if (error || !data) return Response.json({ error: "Choose a workshop without an assigned mentor." }, { status: 400 });
  }
  const service = createAdminClient();
  const token = randomBytes(32).toString("base64url");
  const { error: prepareError } = await service.rpc("prepare_admin_user_provisioning", {
    p_email: email,
    p_token: token,
    p_role: userRole,
    p_class_id: classId,
    p_workshop_id: workshopId,
  });
  if (prepareError) return Response.json({ error: "Could not prepare this account. Check its role and placement, then try again." }, { status: 409 });

  const { data, error } = await service.auth.admin.createUser({
    email, password, email_confirm: true,
    user_metadata: { name, jobtrain_provision_token: token },
  });
  if (error || !data.user) {
    const { error: cancelError } = await service.rpc("cancel_admin_user_provisioning", { p_email: email, p_token: token });
    return Response.json({ error: cancelError
      ? "Could not create this account; its one-time provisioning marker will expire within five minutes."
      : "Could not create this account. Check that the email is not already in use." }, { status: cancelError ? 500 : 400 });
  }

  const { error: authRoleError } = await service.auth.admin.updateUserById(data.user.id, {
    app_metadata: { ...data.user.app_metadata, jobtrain_role: userRole },
    user_metadata: { name, jobtrain_provision_token: null },
  });
  if (authRoleError) {
    const { error: deleteError } = await service.auth.admin.deleteUser(data.user.id);
    if (deleteError) {
      if (role === "mentor") {
        const { error: detachError } = await service.from("workshops").update({ mentor_id: null }).eq("mentor_id", data.user.id);
        if (detachError) console.error("Could not detach failed mentor provisioning", data.user.id);
      }
      const { data: blockedProfile, error: deactivateError } = await service.from("profiles")
        .update({ deleted: true }).eq("id", data.user.id).select("id").maybeSingle();
      if (deactivateError || !blockedProfile) {
        const { error: banError } = await service.auth.admin.updateUserById(data.user.id, { ban_duration: "876000h" });
        if (banError) console.error("Could not block failed account provisioning", data.user.id);
        return Response.json({ error: "The account role could not be set or safely blocked. Contact an administrator before this account is used." }, { status: 500 });
      }
      return Response.json({ error: "The account role could not be set and its Auth account could not be deleted; app access was blocked. Remove this deactivated account before retrying." }, { status: 500 });
    }
    return Response.json({ error: "Could not assign this account role; the incomplete account was removed." }, { status: 500 });
  }

  const { error: auditError } = await service.from("audit_logs").insert({
    actor_id: gate.actorId, action: "admin.create_user", target_type: "profiles", target_id: data.user.id,
    after: { name, email, role: userRole },
  });
  if (auditError) return Response.json({ error: "The account was created, but its audit entry could not be saved. Refresh before retrying." }, { status: 500 });
  return Response.json({ ok: true }, { status: 201 });
}
