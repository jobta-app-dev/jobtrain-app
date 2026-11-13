import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";

const required = (name) => {
  const value = process.env[name];
  if (!value) throw new Error(`Missing ${name} in .env.local`);
  return value;
};
const url = required("NEXT_PUBLIC_SUPABASE_URL");
if (new URL(url).hostname !== "voejjwmjkbznurnyhcwd.supabase.co") throw new Error("Admin API verification is restricted to Job Train App - Dev");
const publishableKey = required("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
const serviceRoleKey = required("SUPABASE_SERVICE_ROLE_KEY");
const password = required("JOBTRAIN_SEED_PASSWORD");
const appUrl = process.env.JOBTRAIN_APP_URL ?? "http://localhost:3011";
const appOrigin = new URL(appUrl).origin;
const service = createClient(url, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });
const pass = (message) => console.log(`PASS ${message}`);
const cookieJar = () => new Map();

function serverClient(jar) {
  return createServerClient(url, publishableKey, {
    cookies: {
      getAll: () => [...jar].map(([name, value]) => ({ name, value })),
      setAll: (cookies) => cookies.forEach(({ name, value, options }) => {
        if (options?.maxAge === 0) jar.delete(name);
        else jar.set(name, value);
      }),
    },
  });
}

function saveResponseCookies(response, jar) {
  for (const header of response.headers.getSetCookie()) {
    const [pair, ...attributes] = header.split(";");
    const splitAt = pair.indexOf("=");
    if (splitAt < 1) continue;
    const name = pair.slice(0, splitAt);
    if (attributes.some((attribute) => /^\s*max-age=0\s*$/i.test(attribute))) jar.delete(name);
    else jar.set(name, pair.slice(splitAt + 1));
  }
}

async function appRequest(path, jar, { method = "GET", body, redirect = "manual" } = {}) {
  const headers = { cookie: [...jar].map(([name, value]) => `${name}=${value}`).join("; ") };
  if (method !== "GET") headers.origin = appOrigin;
  if (body !== undefined) headers["content-type"] = "application/json";
  const response = await fetch(new URL(path, appUrl), { method, headers, body: body === undefined ? undefined : JSON.stringify(body), redirect });
  saveResponseCookies(response, jar);
  return response;
}

async function requireStatus(response, expected, label) {
  if (response.status !== expected) throw new Error(`${label}: HTTP ${response.status} ${await response.text()}`);
}

const adminCookies = cookieJar();
const adminSession = serverClient(adminCookies);
const { error: signInError } = await adminSession.auth.signInWithPassword({ email: "admin@mail.com", password });
if (signInError) throw new Error(`Could not sign in as the seeded admin: ${signInError.message}`);
const { data: { user: adminActor }, error: actorError } = await adminSession.auth.getUser();
if (actorError || !adminActor) throw new Error("Could not verify admin actor");
const { error: markerPrivilegeError } = await adminSession.rpc("prepare_admin_user_provisioning", {
  p_email: "must-not-provision@mail.com", p_token: "x".repeat(43), p_role: "admin", p_class_id: null, p_workshop_id: null,
});
assert.ok(markerPrivilegeError, "a signed-in admin must not call the service-only provisioning RPC");
pass("provisioning marker RPC is restricted to the service role");

let createdId;
let createdEmail;
const extraAccountEmails = [];
const extraAccountIds = [];
let temporaryWorkshopId;
let studentPassword = `route-test-${randomUUID()}-Password1`;
try {
  const page = await appRequest("/admin/users", adminCookies);
  assert.equal(page.status, 200, "signed-in admin should see the user directory");
  assert.match(await page.text(), /Users/);
  pass("admin can open the protected Users screen");

  const { data: classRow, error: classError } = await service.from("classes").select("id").order("name").limit(1).single();
  if (classError) throw classError;
  const email = `admin-route-${randomUUID()}@mail.com`;
  createdEmail = email;
  const createResponse = await appRequest("/api/admin/users", adminCookies, { method: "POST", body: {
    name: "Admin Route Test", email, password: studentPassword, role: "student", classId: classRow.id,
  } });
  await requireStatus(createResponse, 201, "create user");
  const { data: createdProfile, error: createdError } = await service.from("profiles").select("id, name, email, role, class_id, deleted").eq("email", email).single();
  if (createdError) throw createdError;
  createdId = createdProfile.id;
  assert.equal(createdProfile.role, "student");
  assert.equal(createdProfile.class_id, classRow.id);
  const { data: createdAuthUser, error: createdAuthError } = await service.auth.admin.getUserById(createdId);
  if (createdAuthError) throw createdAuthError;
  assert.equal(Boolean(createdAuthUser.user.user_metadata?.jobtrain_provision_token), false, "provisioning token is not stored in Auth metadata");
  assert.equal(createdAuthUser.user.app_metadata?.jobtrain_role, "student");
  pass("admin-created student is provisioned with its selected class");

  const searchPage = await appRequest(`/admin/users?q=${encodeURIComponent(email)}`, adminCookies);
  assert.equal(searchPage.status, 200);
  assert.match(await searchPage.text(), new RegExp(email.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  pass("user directory searches by email");

  for (const role of ["teacher", "admin"]) {
    const extraEmail = `admin-route-${role}-${randomUUID()}@mail.com`;
    extraAccountEmails.push(extraEmail);
    const response = await appRequest("/api/admin/users", adminCookies, { method: "POST", body: {
      name: `Admin Route ${role}`, email: extraEmail, password: studentPassword, role,
    } });
    await requireStatus(response, 201, `create ${role}`);
    const { data: profile, error } = await service.from("profiles").select("id, role, status").eq("email", extraEmail).single();
    if (error) throw error;
    extraAccountIds.push(profile.id);
    assert.equal(profile.role, role);
    assert.equal(profile.status, "active");
    const { data: authUser, error: authUserError } = await service.auth.admin.getUserById(profile.id);
    if (authUserError) throw authUserError;
    assert.equal(Boolean(authUser.user.user_metadata?.jobtrain_provision_token), false, "provisioning token is not stored in Auth metadata");
    assert.equal(authUser.user.app_metadata?.jobtrain_role, role);
    pass(`admin-created ${role} account receives its server-set role`);
  }

  const { data: workshop, error: workshopError } = await service.from("workshops").insert({
    name: `Admin Route ${randomUUID()}`, address: "Temporary API verification workshop",
  }).select("id").single();
  if (workshopError) throw workshopError;
  temporaryWorkshopId = workshop.id;
  const mentorEmail = `admin-route-mentor-${randomUUID()}@mail.com`;
  extraAccountEmails.push(mentorEmail);
  const mentorResponse = await appRequest("/api/admin/users", adminCookies, { method: "POST", body: {
    name: "Admin Route Mentor", email: mentorEmail, password: studentPassword, role: "mentor", workshopId: workshop.id,
  } });
  await requireStatus(mentorResponse, 201, "create mentor");
  const { data: mentorProfile, error: mentorError } = await service.from("profiles").select("id, role, status, workshop_id").eq("email", mentorEmail).single();
  if (mentorError) throw mentorError;
  extraAccountIds.push(mentorProfile.id);
  assert.equal(mentorProfile.role, "mentor");
  assert.equal(mentorProfile.status, "active");
  assert.equal(mentorProfile.workshop_id, workshop.id);
  const { data: mentorAuthUser, error: mentorAuthError } = await service.auth.admin.getUserById(mentorProfile.id);
  if (mentorAuthError) throw mentorAuthError;
  assert.equal(Boolean(mentorAuthUser.user.user_metadata?.jobtrain_provision_token), false, "provisioning token is not stored in Auth metadata");
  assert.equal(mentorAuthUser.user.app_metadata?.jobtrain_role, "mentor");
  pass("admin-created mentor is assigned to the selected workshop");

  const studentCookies = cookieJar();
  const studentSession = serverClient(studentCookies);
  const { error: studentSignInError } = await studentSession.auth.signInWithPassword({ email, password: studentPassword });
  if (studentSignInError) throw new Error(`Could not sign in as the new student: ${studentSignInError.message}`);
  const denied = await appRequest("/api/admin/users", studentCookies, { method: "POST", body: {} });
  assert.equal(denied.status, 403);
  const studentAdminPage = await appRequest("/admin/users", studentCookies);
  if ([301, 302, 303, 307, 308].includes(studentAdminPage.status)) {
    assert.notEqual(new URL(studentAdminPage.headers.get("location"), appUrl).pathname, "/admin/users");
  } else {
    assert.equal(studentAdminPage.status, 200);
    assert.doesNotMatch(await studentAdminPage.text(), /Search name or email|Add user|Manage student, teacher/);
  }
  const deniedReset = await appRequest(`/api/admin/users/${createdId}/reset-link`, studentCookies, { method: "POST", body: {} });
  assert.equal(deniedReset.status, 403);
  pass("student is blocked from the privileged user API, reset-link route, and admin screen");

  const editResponse = await appRequest(`/api/admin/users/${createdId}`, adminCookies, { method: "PATCH", body: {
    name: "Admin Route Test Updated", email: `admin-route-edited-${randomUUID()}@mail.com`, classId: classRow.id, workshopId: "",
  } });
  await requireStatus(editResponse, 200, "edit user");
  const { data: editedProfile, error: editedError } = await service.from("profiles").select("name, email, class_id").eq("id", createdId).single();
  if (editedError) throw editedError;
  assert.equal(editedProfile.name, "Admin Route Test Updated");
  assert.match(editedProfile.email, /^admin-route-edited-/);
  assert.equal(editedProfile.class_id, classRow.id);
  pass("admin can update a user profile and Auth email");

  const resetResponse = await appRequest(`/api/admin/users/${createdId}/reset-link`, adminCookies, { method: "POST", body: {} });
  await requireStatus(resetResponse, 200, "generate reset link");
  const { link } = await resetResponse.json();
  const resetUrl = new URL(link);
  const tokenHash = resetUrl.searchParams.get("token_hash");
  assert.equal(resetUrl.origin, appOrigin);
  assert.equal(resetUrl.pathname, "/auth/confirm");
  assert.ok(tokenHash);
  const { data: resetAudit, error: resetAuditError } = await service.from("audit_logs").select("after").eq("target_id", createdId).eq("action", "admin.generate_password_reset_link").order("created_at", { ascending: false }).limit(1).single();
  if (resetAuditError) throw resetAuditError;
  assert.equal(resetAudit.after.generated, true);
  assert.equal(JSON.stringify(resetAudit.after).includes(tokenHash), false);
  pass("reset link is generated for the app, while its token is omitted from audit data");

  const invalidPage = await appRequest("/reset-password?error=invalid", adminCookies);
  const invalidPageHtml = await invalidPage.text();
  assert.match(invalidPageHtml, /Reset link unavailable/);
  assert.doesNotMatch(invalidPageHtml, /name="password"/);
  pass("an invalid reset link cannot open a password form in another signed-in session");

  const resetCookies = cookieJar();
  const confirmResponse = await appRequest(`${resetUrl.pathname}${resetUrl.search}`, resetCookies);
  assert.equal(confirmResponse.status, 307);
  assert.match(confirmResponse.headers.get("location") ?? "", /\/reset-password$/);
  const resetSession = serverClient(resetCookies);
  const { data: { user: resetUser }, error: resetUserError } = await resetSession.auth.getUser();
  if (resetUserError) throw resetUserError;
  assert.equal(resetUser?.id, createdId);
  const { error: passwordUpdateError } = await resetSession.auth.updateUser({ password: `new-${studentPassword}` });
  if (passwordUpdateError) throw passwordUpdateError;
  const replayResponse = await appRequest(`${resetUrl.pathname}${resetUrl.search}`, cookieJar());
  assert.match(replayResponse.headers.get("location") ?? "", /reset-password\?error=invalid/);
  pass("recovery token signs the student in once, accepts a new password, and rejects replay");

  const deactivateResponse = await appRequest(`/api/admin/users/${createdId}`, adminCookies, { method: "PATCH", body: { deleted: true } });
  assert.equal(deactivateResponse.status, 200);
  const { data: userAudits, error: userAuditError } = await adminSession.from("audit_logs").select("action, actor_id, target_type, target_id, created_at, before, after").eq("target_id", createdId);
  if (userAuditError) throw userAuditError;
  for (const action of ["admin.create_user", "admin.update_user", "admin.deactivate_user"]) {
    const row = userAudits.find((row) => row.action === action);
    assert.ok(row && row.actor_id === adminActor.id && row.target_type === "profiles" && !Number.isNaN(Date.parse(row.created_at)));
    if (action === "admin.create_user") assert.equal(row.after.email, email);
    if (action === "admin.update_user") {
      assert.equal(row.before.name, createdProfile.name);
      assert.equal(row.after.name, editedProfile.name);
      assert.equal(row.before.email, email);
      assert.equal(row.after.email, editedProfile.email);
    }
    if (action === "admin.deactivate_user") {
      assert.equal(row.before.deleted, false);
      assert.equal(row.after.deleted, true);
    }
  }
  pass("production create/edit/deactivate routes audit the admin actor, target, timestamp, and before/after values");
  const afterDeactivate = serverClient(cookieJar());
  const { error: deactivatedSignInError } = await afterDeactivate.auth.signInWithPassword({ email: editedProfile.email, password: `new-${studentPassword}` });
  if (deactivatedSignInError) throw deactivatedSignInError;
  const { data: visibleProfile, error: visibilityError } = await afterDeactivate.from("profiles").select("id").eq("id", createdId).maybeSingle();
  if (visibilityError) throw visibilityError;
  assert.equal(visibleProfile, null);
  const { data: deletedProfile, error: deletedError } = await service.from("profiles").select("deleted").eq("id", createdId).single();
  if (deletedError) throw deletedError;
  assert.equal(deletedProfile.deleted, true);
  pass("deactivation preserves the Auth account but blocks its profile through RLS");
  const deactivatedPage = await appRequest(`/admin/users?q=${encodeURIComponent(editedProfile.email)}&status=deactivated`, adminCookies);
  assert.equal(deactivatedPage.status, 200);
  assert.match(await deactivatedPage.text(), /Deactivated/);
  pass("deactivated users remain findable by the status filter");
} finally {
  if (!createdId && createdEmail) {
    const { data: profiles } = await service.from("profiles").select("id").eq("email", createdEmail).limit(1);
    createdId = profiles?.[0]?.id;
  }
  if (createdId) {
    const { error } = await service.auth.admin.deleteUser(createdId);
    if (error) throw new Error(`Could not clean up admin route test account: ${error.message}`);
  }
  for (const email of extraAccountEmails) {
    const { data: profiles } = await service.from("profiles").select("id").eq("email", email).limit(1);
    const id = profiles?.[0]?.id;
    if (id) extraAccountIds.push(id);
  }
  for (const id of new Set(extraAccountIds)) {
    const { error } = await service.auth.admin.deleteUser(id);
    if (error) throw new Error(`Could not clean up role test account: ${error.message}`);
  }
  if (temporaryWorkshopId) {
    const { error } = await service.from("workshops").delete().eq("id", temporaryWorkshopId);
    if (error) throw new Error(`Could not clean up temporary workshop: ${error.message}`);
  }
}

console.log("Admin route checks passed. Temporary Auth account was removed; audit entries were retained.");
