import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const required = (name) => {
  const value = process.env[name];
  if (!value) throw new Error(`Missing ${name} in .env.local`);
  return value;
};
const url = required("NEXT_PUBLIC_SUPABASE_URL");
if (new URL(url).hostname !== "voejjwmjkbznurnyhcwd.supabase.co") throw new Error("Workshop verification is restricted to Job Train App - Dev");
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
  else assert.ok(!Array.isArray(data) || data.length === 0, `${label} unexpectedly returned changed rows`);
  pass(label);
};
const expectNoRows = async (request, label) => {
  const { data, error } = await request;
  if (error) throw new Error(`${label}: ${error.message}`);
  assert.deepEqual(data, [], `${label} should affect no rows`);
  pass(label);
};

let fixtureId;
let mentorId;
let originalMentorWorkshopId;
let originalMentorDeleted;
try {
  const [admin, teacher, student, mentor] = await Promise.all([
    signIn("admin@mail.com"), signIn("teacher1@mail.com"), signIn("student1@mail.com"), signIn("mentor2@mail.com"),
  ]);
  const [mentorProfile, seededWorkshop] = await Promise.all([
    unwrap(service.from("profiles").select("id, workshop_id, status, deleted").eq("email", "mentor2@mail.com").single(), "load unassigned mentor"),
    unwrap(service.from("workshops").select("id").eq("name", "Development Workshop").single(), "load seeded workshop"),
  ]);
  assert.equal(mentorProfile.status, "active");
  assert.equal(mentorProfile.deleted, false);
  assert.equal(mentorProfile.workshop_id, null, "mentor2 must start unassigned");
  mentorId = mentorProfile.id;
  originalMentorWorkshopId = mentorProfile.workshop_id;
  originalMentorDeleted = mentorProfile.deleted;
  const { count, error: countError } = await admin.from("profiles").select("id", { count: "exact", head: true }).eq("role", "student").eq("workshop_id", seededWorkshop.id);
  if (countError) throw countError;
  assert.ok(count > 0, "seeded workshop must contain students for the deletion guard check");

  const blockedDelete = await admin.from("workshops").delete().eq("id", seededWorkshop.id).select("id");
  assert.equal(blockedDelete.error?.code, "23503", "a workshop with students must be blocked by the profile foreign key");
  const stillExists = await unwrap(admin.from("workshops").select("id").eq("id", seededWorkshop.id).single(), "confirm seeded workshop remains");
  assert.equal(stillExists.id, seededWorkshop.id);
  pass("admin cannot delete a workshop that still has students");

  const name = `Workshop verification ${randomUUID()}`;
  const created = await unwrap(admin.from("workshops").insert({ name, address: "Temporary verification address" }).select("id, mentor_id").single(), "admin creates an unassigned workshop");
  fixtureId = created.id;
  assert.equal(created.mentor_id, null, "mentor assignment is optional");
  pass("admin can create a workshop without a mentor");

  for (const [role, client] of [["teacher", teacher], ["student", student], ["mentor", mentor]]) {
    await unwrap(client.from("workshops").select("id").eq("id", fixtureId).single(), `${role} reads workshop`);
    await expectDenied(client.from("workshops").insert({ name: `${name} ${role}`, address: "Denied" }).select("id"), `${role} cannot create workshops`);
    await expectNoRows(client.from("workshops").update({ address: "Denied" }).eq("id", fixtureId).select("id"), `${role} cannot update workshops`);
    await expectNoRows(client.from("workshops").delete().eq("id", fixtureId).select("id"), `${role} cannot delete workshops`);
  }

  const updated = await unwrap(admin.from("workshops").update({ address: "Updated verification address", mentor_id: mentorId }).eq("id", fixtureId).select("id, mentor_id").single(), "admin assigns a mentor");
  assert.equal(updated.mentor_id, mentorId);
  const assigned = await unwrap(admin.from("profiles").select("workshop_id").eq("id", mentorId).single(), "verify mentor assignment sync");
  assert.equal(assigned.workshop_id, fixtureId);
  pass("admin can edit workshop details and assignment syncs to the mentor profile");

  await unwrap(admin.from("profiles").update({ deleted: true }).eq("id", mentorId), "mark assigned mentor inactive for test");
  const inactiveEdit = await unwrap(admin.from("workshops").update({ address: "Updated while mentor inactive" }).eq("id", fixtureId).select("mentor_id").single(), "edit workshop details without changing inactive mentor");
  assert.equal(inactiveEdit.mentor_id, mentorId);
  pass("workshop details can be edited while preserving an inactive mentor assignment");
  await unwrap(admin.from("profiles").update({ deleted: originalMentorDeleted }).eq("id", mentorId), "restore mentor active state");

  await unwrap(admin.from("workshops").delete().eq("id", fixtureId).select("id").single(), "admin deletes empty workshop");
  const { data: { user: adminUser } } = await admin.auth.getUser();
  const audits = await unwrap(admin.from("audit_logs").select("action, actor_id, target_id, target_type, created_at, before, after").eq("target_type", "workshops").eq("target_id", fixtureId), "read workshop audit history after deletion");
  for (const operation of ["insert", "update", "delete"]) {
    const row = audits.find((row) => row.action === `workshops.${operation}`);
    assert.ok(row && row.actor_id === adminUser.id && !Number.isNaN(Date.parse(row.created_at)));
    if (operation !== "insert") assert.ok(row.before?.name === name);
    if (operation !== "delete") assert.ok(row.after?.name === name);
  }
  assert.ok(audits.some((row) => row.before?.address === "Temporary verification address" && row.after?.address === "Updated verification address"));
  pass("workshop create/edit/delete audits retain actor, timestamp, target, and before/after values");
  fixtureId = undefined;
  const detached = await unwrap(admin.from("profiles").select("workshop_id").eq("id", mentorId).single(), "verify mentor detaches on workshop delete");
  assert.equal(detached.workshop_id, null);
  pass("deleting an empty workshop clears its mentor assignment");
} finally {
  if (fixtureId) {
    const { error } = await service.from("workshops").delete().eq("id", fixtureId);
    if (error) throw new Error(`Could not clean up verification workshop: ${error.message}`);
  }
  if (mentorId && originalMentorWorkshopId !== undefined && originalMentorDeleted !== undefined) {
    const { error } = await service.from("profiles").update({ workshop_id: originalMentorWorkshopId, deleted: originalMentorDeleted }).eq("id", mentorId);
    if (error) throw new Error(`Could not restore mentor placement: ${error.message}`);
  }
}
