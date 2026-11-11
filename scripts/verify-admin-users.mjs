import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";

const source = ts.transpileModule(readFileSync("lib/admin-users-data.ts", "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
const exports = {};
new Function("require", "exports", source)((name) => {
  if (name === "@/lib/supabase/server") return { createClient: async () => ({}) };
  throw new Error(`Unexpected dependency: ${name}`);
}, exports);

assert.equal(exports.sanitizeUserSearch("  Sari Wulandari <sari@jobtrain.test>,%  "), "Sari Wulandari sari@jobtrain.test");
assert.deepEqual(exports.normalizeUserFilters({ q: "A%2B(1),x", role: "root", status: "deleted", page: "-5" }), {
  q: "A2B1x", role: "all", status: "all", page: 1, pageSize: 50, from: 0, to: 49,
});
assert.deepEqual(exports.normalizeUserFilters({ role: "teacher", status: "deactivated", page: "3" }), {
  q: "", role: "teacher", status: "deactivated", page: 3, pageSize: 50, from: 100, to: 149,
});
assert.equal(exports.normalizeUserFilters({ page: "999999" }).page, 10000);
assert.match(readFileSync("app/reset-password/page.tsx", "utf8"), /available=\{Boolean\(profile\) && !invalid\}/);

const adminId = "abcdefab-cdef-4abc-8def-abcdefabcdef";
const userId = "22222222-2222-4222-8222-222222222222";
let targetRole = "student";
const calls = { created: null, roleUpdate: null, metadataUpdate: null, updated: null, profileUpdate: null, workshopUpdate: null, audits: [], generated: 0, rpcs: [], deleted: [], createError: false, roleError: false, deleteError: false };
const query = (result, table = "") => {
  const builder = {
    select: () => builder, eq: () => builder, is: () => builder, order: () => builder, limit: () => builder,
    update: (value) => { calls.updated = value; if (table === "profiles") calls.profileUpdate = value; if (table === "workshops") calls.workshopUpdate = value; return builder; },
    insert: (value) => { calls.audits.push(value); return Promise.resolve({ error: null }); },
    maybeSingle: () => Promise.resolve(result),
    then: (resolve, reject) => Promise.resolve(result).then(resolve, reject),
  };
  return builder;
};
const gate = {
  actorId: adminId,
  supabase: { from: (table) => query(table === "profiles" ? { data: { id: userId, name: "Test", email: "test@example.test", role: targetRole, deleted: false, class_id: "class-1", workshop_id: null }, error: null } : { data: { id: "class-1" }, error: null }, table) },
};
const service = {
  rpc: async (name, args) => { calls.rpcs.push({ name, args }); return { error: null }; },
  auth: { admin: {
    createUser: async (value) => { calls.created = value; return calls.createError ? { data: { user: null }, error: new Error("duplicate") } : { data: { user: { id: userId, app_metadata: { provider: "email" } } }, error: null }; },
    deleteUser: async (id) => { calls.deleted.push(id); return { error: calls.deleteError ? new Error("temporary Auth failure") : null }; },
    generateLink: async () => { calls.generated++; return { data: { properties: { hashed_token: "do-not-audit-this-token" } }, error: null }; },
    updateUserById: async (_id, value) => { calls.roleUpdate = value.app_metadata; calls.metadataUpdate = value.user_metadata; return { error: calls.roleError ? new Error("temporary Auth failure") : null }; },
  } },
  from: (table) => query(table === "profiles" ? { data: { id: userId, name: "Test", email: "test@example.test", role: targetRole, deleted: false, class_id: "class-1", workshop_id: null }, error: null } : { data: null, error: null }, table),
};
const load = (path, dependencies) => {
  const text = ts.transpileModule(readFileSync(path, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const moduleExports = {};
  new Function("require", "exports", text)((name) => {
    if (name in dependencies) return dependencies[name];
    throw new Error(`Unexpected dependency: ${name}`);
  }, moduleExports);
  return moduleExports;
};

let adminAllowed = true;
let serviceClientCalls = 0;
const dependencies = {
  "@/lib/admin-request": { getAdminRequest: async () => adminAllowed ? gate : { response: Response.json({ error: "Admin access required." }, { status: 403 }) } },
  "@/lib/supabase/admin": { createAdminClient: () => { serviceClientCalls++; return service; } },
  "@/lib/admin-users-data": { adminUserRoles: ["student", "teacher", "mentor", "admin"] },
  "node:crypto": { randomBytes: () => ({ toString: () => "x".repeat(43) }) },
};
const usersRoute = load("app/api/admin/users/route.ts", dependencies);
adminAllowed = false;
const denied = await usersRoute.POST(new Request("https://app.example.test/api/admin/users", { method: "POST", headers: { origin: "https://app.example.test" }, body: "{}" }));
assert.equal(denied.status, 403);
assert.equal(serviceClientCalls, 0);
adminAllowed = true;
const createResponse = await usersRoute.POST(new Request("https://app.example.test/api/admin/users", {
  method: "POST", headers: { origin: "https://app.example.test", "content-type": "application/json" },
  body: JSON.stringify({ name: "New student", email: "new@example.test", password: "temporary-password", role: "student", classId: "class-1" }),
}));
assert.equal(createResponse.status, 201);
assert.equal(calls.created.email_confirm, true);
assert.deepEqual(calls.created.user_metadata, { name: "New student", jobtrain_provision_token: "x".repeat(43) });
assert.equal(calls.created.app_metadata, undefined);
assert.deepEqual(calls.rpcs.at(-1), { name: "prepare_admin_user_provisioning", args: {
  p_email: "new@example.test", p_token: "x".repeat(43), p_role: "student", p_class_id: "class-1", p_workshop_id: null,
} });
assert.equal(calls.roleUpdate.jobtrain_role, "student");
assert.deepEqual(calls.metadataUpdate, { name: "New student", jobtrain_provision_token: null });
assert.equal(calls.audits.at(-1).actor_id, adminId);

for (const role of ["teacher", "admin", "mentor"]) {
  const response = await usersRoute.POST(new Request("https://app.example.test/api/admin/users", {
    method: "POST", headers: { origin: "https://app.example.test", "content-type": "application/json" },
    body: JSON.stringify({ name: `New ${role}`, email: `${role}@example.test`, password: "temporary-password", role, workshopId: role === "mentor" ? "workshop-1" : "" }),
  }));
  assert.equal(response.status, 201);
  assert.equal(calls.created.app_metadata, undefined);
  assert.deepEqual(Object.keys(calls.created.user_metadata).sort(), ["jobtrain_provision_token", "name"]);
  assert.equal(calls.roleUpdate.jobtrain_role, role);
  assert.deepEqual(calls.metadataUpdate, { name: `New ${role}`, jobtrain_provision_token: null });
  assert.equal(calls.rpcs.at(-1).name, "prepare_admin_user_provisioning");
  assert.equal(calls.rpcs.at(-1).args.p_role, role);
  assert.equal(calls.rpcs.at(-1).args.p_class_id, null);
  assert.equal(calls.rpcs.at(-1).args.p_workshop_id, role === "mentor" ? "workshop-1" : null);
  assert.equal(calls.profileUpdate, null);
  assert.equal(calls.workshopUpdate, null);
}

calls.createError = true;
const createFailure = await usersRoute.POST(new Request("https://app.example.test/api/admin/users", {
  method: "POST", headers: { origin: "https://app.example.test", "content-type": "application/json" },
  body: JSON.stringify({ name: "Duplicate", email: "duplicate@example.test", password: "temporary-password", role: "admin" }),
}));
assert.equal(createFailure.status, 400);
assert.equal(calls.rpcs.at(-1).name, "cancel_admin_user_provisioning");
assert.equal(calls.rpcs.at(-1).args.p_email, "duplicate@example.test");
calls.createError = false;

calls.roleError = true;
const roleFailure = await usersRoute.POST(new Request("https://app.example.test/api/admin/users", {
  method: "POST", headers: { origin: "https://app.example.test", "content-type": "application/json" },
  body: JSON.stringify({ name: "Role failure", email: "role-failure@example.test", password: "temporary-password", role: "admin" }),
}));
assert.equal(roleFailure.status, 500);
assert.deepEqual(calls.deleted, [userId]);
calls.roleError = false;

calls.roleError = true;
calls.deleteError = true;
const cleanupFailure = await usersRoute.POST(new Request("https://app.example.test/api/admin/users", {
  method: "POST", headers: { origin: "https://app.example.test", "content-type": "application/json" },
  body: JSON.stringify({ name: "Cleanup failure", email: "cleanup-failure@example.test", password: "temporary-password", role: "admin" }),
}));
assert.equal(cleanupFailure.status, 500);
assert.match((await cleanupFailure.json()).error, /app access was blocked/);
assert.deepEqual(calls.profileUpdate, { deleted: true });
calls.roleError = false;
calls.deleteError = false;

const userRoute = load("app/api/admin/users/[id]/route.ts", dependencies);
const ownUserResponse = await userRoute.PATCH(new Request(`https://app.example.test/api/admin/users/${adminId.toUpperCase()}`, {
  method: "PATCH", headers: { origin: "https://app.example.test", "content-type": "application/json" }, body: JSON.stringify({ deleted: true }),
}), { params: Promise.resolve({ id: adminId.toUpperCase() }) });
assert.equal(ownUserResponse.status, 400);
const deactivateResponse = await userRoute.PATCH(new Request(`https://app.example.test/api/admin/users/${userId}`, {
  method: "PATCH", headers: { origin: "https://app.example.test", "content-type": "application/json" }, body: JSON.stringify({ deleted: true }),
}), { params: Promise.resolve({ id: userId }) });
assert.equal(deactivateResponse.status, 200);
assert.deepEqual(calls.updated, { deleted: true });
assert.equal(calls.audits.at(-1).action, "admin.deactivate_user");
targetRole = "mentor";
const mentorEditResponse = await userRoute.PATCH(new Request(`https://app.example.test/api/admin/users/${userId}`, {
  method: "PATCH", headers: { origin: "https://app.example.test", "content-type": "application/json" }, body: JSON.stringify({ name: "Mentor edit", email: "mentor@example.test" }),
}), { params: Promise.resolve({ id: userId }) });
assert.equal(mentorEditResponse.status, 200);

const resetRoute = load("app/api/admin/users/[id]/reset-link/route.ts", dependencies);
const resetResponse = await resetRoute.POST(new Request(`https://app.example.test/api/admin/users/${userId}/reset-link`, {
  method: "POST", headers: { origin: "https://app.example.test" },
}), { params: Promise.resolve({ id: userId }) });
const resetResult = await resetResponse.json();
assert.equal(resetResponse.status, 200);
assert.match(resetResult.link, /\/auth\/confirm\?token_hash=do-not-audit-this-token&type=recovery/);
assert.equal(calls.audits.at(-1).action, "admin.generate_password_reset_link");
assert.equal(JSON.stringify(calls.audits.at(-1)).includes("do-not-audit-this-token"), false);
console.log("PASS admin user search strips PostgREST filter syntax; role/status/page inputs normalize safely");
console.log("PASS privileged routes require an admin; account creation uses one-time server provisioning and fails closed on incomplete Auth updates");
console.log("PASS user edits soft-delete safely and reset links never enter audit data");
