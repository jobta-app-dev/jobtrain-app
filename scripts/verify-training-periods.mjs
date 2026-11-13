import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const required = (name) => {
  const value = process.env[name];
  if (!value) throw new Error(`Missing ${name} in .env.local`);
  return value;
};
const url = required("NEXT_PUBLIC_SUPABASE_URL");
if (new URL(url).hostname !== "voejjwmjkbznurnyhcwd.supabase.co") throw new Error("Training-period verification is restricted to Job Train App - Dev");
const publishableKey = required("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
const serviceRoleKey = required("SUPABASE_SERVICE_ROLE_KEY");
const password = required("JOBTRAIN_SEED_PASSWORD");
const auth = { persistSession: false, autoRefreshToken: false };
const service = createClient(url, serviceRoleKey, { auth });
const pass = (message) => console.log(`PASS ${message}`);
const unwrap = async (request, label) => {
  const { data, error } = await request;
  if (error) throw new Error(`${label}: ${error.message}`);
  return data;
};
const signIn = async (email) => {
  const client = createClient(url, publishableKey, { auth });
  const { error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw new Error(`Sign-in failed for ${email}: ${error.message}`);
  return client;
};
const expectDenied = async (request, label) => {
  const { data, error } = await request;
  if (error) assert.equal(error.code, "42501", `${label} should be denied by RLS`);
  else assert.deepEqual(data, [], `${label} should not change rows`);
  pass(label);
};
const expectNoRows = async (request, label) => {
  const { data, error } = await request;
  if (error) throw new Error(`${label}: ${error.message}`);
  assert.deepEqual(data, [], `${label} should affect no rows`);
  pass(label);
};
const expectFunctionError = async (request, expected, label) => {
  const { error } = await request;
  assert.ok(error?.message.includes(expected), `${label} should fail with '${expected}', got '${error?.message ?? "success"}'`);
  pass(label);
};

let admin;
let originalActiveId;
let fixtureId;
const recordFixtures = [];
try {
  const [adminClient, teacher, student, mentor] = await Promise.all([
    signIn("admin@mail.com"), signIn("teacher1@mail.com"), signIn("student1@mail.com"), signIn("mentor2@mail.com"),
  ]);
  admin = adminClient;
  const { data: userData, error: userError } = await admin.auth.getUser();
  if (userError || !userData.user) throw new Error("Could not read the seeded admin identity");
  const adminId = userData.user.id;
  const current = await unwrap(admin.from("training_periods").select("id, is_active").eq("is_active", true).single(), "load active training period");
  originalActiveId = current.id;
  const { count: initialActiveCount, error: activeCountError } = await admin.from("training_periods").select("id", { count: "exact", head: true }).eq("is_active", true);
  if (activeCountError) throw activeCountError;
  assert.equal(initialActiveCount, 1, "exactly one period must start active");

  const startDate = "2030-01-01";
  const endDate = "2030-12-31";
  const created = await unwrap(admin.from("training_periods").insert({
    name: `Period verification ${randomUUID()}`, start_date: startDate, end_date: endDate,
  }).select("id, is_active").single(), "admin creates an inactive period");
  fixtureId = created.id;
  assert.equal(created.is_active, false, "new periods must start inactive");
  pass("admin can create a period that is initially inactive");

  for (const [role, client] of [["teacher", teacher], ["student", student], ["mentor", mentor]]) {
    const visible = await unwrap(client.from("training_periods").select("id").eq("id", originalActiveId).single(), `${role} reads active period`);
    assert.equal(visible.id, originalActiveId);
    await expectDenied(client.from("training_periods").insert({ name: `${role} period`, start_date: startDate, end_date: endDate }).select("id"), `${role} cannot create periods`);
    await expectNoRows(client.from("training_periods").update({ is_active: false }).eq("id", originalActiveId).select("id"), `${role} cannot update periods`);
    await expectNoRows(client.from("training_periods").update({ name: "Denied" }).eq("id", fixtureId).select("id"), `${role} cannot rename periods`);
    await expectNoRows(client.from("training_periods").delete().eq("id", fixtureId).select("id"), `${role} cannot delete periods`);
    await expectFunctionError(client.rpc("set_active_training_period", { p_period_id: fixtureId }), "Admin access required", `${role} cannot activate periods`);
  }

  await expectFunctionError(admin.rpc("set_active_training_period", { p_period_id: "00000000-0000-4000-8000-000000000000" }), "Training period not found", "admin activation rejects a missing period");
  await unwrap(admin.rpc("set_active_training_period", { p_period_id: fixtureId }), "admin activates the new period");
  const activeRows = await unwrap(admin.from("training_periods").select("id").eq("is_active", true), "read active period after switch");
  assert.deepEqual(activeRows.map((row) => row.id), [fixtureId]);
  pass("activation switches periods atomically and leaves exactly one active");

  const activeDelete = await admin.from("training_periods").delete().eq("id", fixtureId);
  assert.match(activeDelete.error?.message ?? "", /Active periods cannot be deleted/);
  pass("database blocks deleting an active period");
  const auditRows = await unwrap(admin.from("audit_logs").select("action, target_type, target_id, actor_id").eq("target_type", "training_periods").eq("target_id", fixtureId), "read period audit entries");
  assert.ok(auditRows.some((row) => row.actor_id === adminId), "period create/activation should be audited with the admin actor");
  pass("period creation and activation are audited");

  await unwrap(admin.rpc("set_active_training_period", { p_period_id: originalActiveId }), "restore original active period");
  const restored = await unwrap(admin.from("training_periods").select("id").eq("is_active", true), "verify restored active period");
  assert.deepEqual(restored.map((row) => row.id), [originalActiveId]);
  pass("admin can switch back to the prior active period");
  const updated = await unwrap(admin.from("training_periods").update({ name: "Edited verification period", start_date: "2030-01-02" }).eq("id", fixtureId).select("name, start_date").single(), "edit unused period");
  assert.equal(updated.start_date, "2030-01-02");
  const studentProfile = await unwrap(admin.from("profiles").select("id").eq("email", "student1@mail.com").single(), "load fixture student");
  for (const table of ["attendance", "reports"]) {
    const record = await unwrap(admin.from(table).insert({ period_id: fixtureId, student_id: studentProfile.id, date: "2030-02-03", ...(table === "reports" ? { body: "Period protection test" } : {}) }).select("id").single(), "create period record");
    recordFixtures.push({ table, id: record.id });
    const change = await admin.from("training_periods").update({ end_date: "2031-01-01" }).eq("id", fixtureId);
    assert.match(change.error?.message ?? "", /Periods with attendance or reports/);
    const deletion = await admin.from("training_periods").delete().eq("id", fixtureId);
    assert.match(deletion.error?.message ?? "", /Periods with attendance or reports/);
    const renamed = await unwrap(admin.from("training_periods").update({ name: `Renamed with ${table}` }).eq("id", fixtureId).select("name").single(), "rename used period");
    assert.equal(renamed.name, `Renamed with ${table}`);
    await unwrap(admin.from(table).delete().eq("id", record.id).select("id").single(), "remove record fixture");
    recordFixtures.pop();
  }
  await unwrap(admin.from("training_periods").delete().eq("id", fixtureId).select("id").single(), "delete unused inactive period");
  fixtureId = null;
  pass("unused periods can be edited/deleted; attendance and reports lock dates/deletion while allowing rename");

} finally {
  if (admin && originalActiveId) {
    const { error } = await admin.rpc("set_active_training_period", { p_period_id: originalActiveId });
    if (error) {
      const { error: clearError } = await service.from("training_periods").update({ is_active: false }).eq("is_active", true);
      const { error: restoreError } = await service.from("training_periods").update({ is_active: true }).eq("id", originalActiveId);
      if (clearError || restoreError) throw new Error(`Could not restore active period: ${clearError?.message ?? restoreError?.message}`);
    }
  }
  for (const record of recordFixtures) {
    const { error } = await service.from(record.table).delete().eq("id", record.id);
    if (error) throw new Error(`Could not clean up period record: ${error.message}`);
  }
  if (fixtureId) {
    const { error } = await service.from("training_periods").delete().eq("id", fixtureId);
    if (error) throw new Error(`Could not clean up verification period: ${error.message}`);
  }
}
