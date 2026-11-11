import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";

const required = (name) => {
  const value = process.env[name];
  if (!value) throw new Error(`Missing ${name} in .env.local`);
  return value;
};
const url = required("NEXT_PUBLIC_SUPABASE_URL");
if (new URL(url).hostname !== "voejjwmjkbznurnyhcwd.supabase.co") throw new Error("Review verification is restricted to Job Train App - Dev");
const key = required("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
const password = required("JOBTRAIN_SEED_PASSWORD");
const auth = { persistSession: false, autoRefreshToken: false };
const pass = (message) => console.log(`PASS ${message}`);
const unwrap = async (request, label) => {
  const { data, error } = await request;
  if (error) throw new Error(`${label}: ${error.message}`);
  return data;
};
const signIn = async (email) => {
  const client = createClient(url, key, { auth });
  const { error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw new Error(`Sign-in failed for ${email}: ${error.message}`);
  return client;
};
const expectAdminOnly = async (client, method, args, label) => {
  const { error } = await client.rpc(method, args);
  assert.ok(error?.message.includes("Admin access required"), `${label} should require an admin`);
  pass(label);
};

let admin;
let attendanceId;
let reportId;
try {
  const [adminClient, teacher, student, mentor] = await Promise.all([
    signIn("admin@mail.com"), signIn("teacher1@mail.com"), signIn("student1@mail.com"), signIn("mentor2@mail.com"),
  ]);
  admin = adminClient;
  const { data: { user }, error: userError } = await admin.auth.getUser();
  if (userError || !user) throw new Error("Could not read the seeded admin identity");
  const { data: { user: studentUser }, error: studentUserError } = await student.auth.getUser();
  if (studentUserError || !studentUser) throw new Error("Could not read the seeded student identity");
  const [studentProfile, activePeriod] = await Promise.all([
    unwrap(admin.from("profiles").select("id, name, class_id, workshop_id").eq("id", studentUser.id).single(), "load seeded student"),
    unwrap(admin.from("training_periods").select("id").eq("is_active", true).single(), "load active period"),
  ]);

  let date;
  let availableDate = false;
  for (let offset = 0; offset < 366; offset++) {
    date = new Date(Date.UTC(2090, 0, 1 + offset)).toISOString().slice(0, 10);
    const { data, error } = await admin.from("attendance").select("id").eq("student_id", studentProfile.id).eq("date", date).maybeSingle();
    if (error) throw error;
    if (!data) { availableDate = true; break; }
  }
  if (!availableDate || !date) throw new Error("Could not choose a verification date");
  const attendance = await unwrap(admin.from("attendance").insert({ student_id: studentProfile.id, period_id: activePeriod.id, date }).select("id").single(), "create attendance fixture");
  attendanceId = attendance.id;
  const report = await unwrap(admin.from("reports").insert({ student_id: studentProfile.id, period_id: activePeriod.id, date, body: "Admin review verification report" }).select("id").single(), "create report fixture");
  reportId = report.id;
  pass("admin can create temporary attendance and report fixtures");

  const reviewFilters = {
    p_kind: "attendance", p_status: null, p_date: date,
    p_student_name: studentProfile.name, p_class_id: studentProfile.class_id,
    p_workshop_id: studentProfile.workshop_id,
  };

  for (const [role, client] of [["teacher", teacher], ["student", student], ["mentor", mentor]]) {
    await expectAdminOnly(client, "filter_admin_review_queue", reviewFilters, `${role} cannot query admin reviews`);
    await expectAdminOnly(client, "override_attendance_status", { p_attendance_id: attendanceId, p_status: "approved", p_reason: "verification" }, `${role} cannot override attendance`);
    await expectAdminOnly(client, "override_report_status", { p_report_id: reportId, p_status: "approved", p_reason: "verification" }, `${role} cannot override reports`);
    const { data, error } = await client.from("audit_logs").select("id").eq("target_id", attendanceId);
    if (error) throw error;
    assert.deepEqual(data, [], `${role} must not read audit entries`);
    pass(`${role} cannot read audit entries`);
  }

  const invalidReason = await admin.rpc("override_attendance_status", { p_attendance_id: attendanceId, p_status: "approved", p_reason: "   " });
  assert.ok(invalidReason.error?.message.includes("override reason"), "blank override reason should be rejected");
  pass("blank override reasons are rejected");

  await unwrap(admin.rpc("override_attendance_status", { p_attendance_id: attendanceId, p_status: "approved", p_reason: "Attendance correction verification" }), "override attendance");
  await unwrap(admin.rpc("override_report_status", { p_report_id: reportId, p_status: "rejected", p_reason: "Report correction verification" }), "override report");
  const [attendanceAfter, reportAfter] = await Promise.all([
    unwrap(admin.from("attendance").select("status, reviewed_by, review_note").eq("id", attendanceId).single(), "read overridden attendance"),
    unwrap(admin.from("reports").select("status, reviewed_by, review_note").eq("id", reportId).single(), "read overridden report"),
  ]);
  assert.equal(attendanceAfter.status, "approved");
  assert.equal(attendanceAfter.reviewed_by, user.id);
  assert.equal(attendanceAfter.review_note, "Attendance correction verification");
  assert.equal(reportAfter.status, "rejected");
  assert.equal(reportAfter.reviewed_by, user.id);
  assert.equal(reportAfter.review_note, "Report correction verification");
  pass("admin overrides update status, actor, and reason for both record types");

  const audit = await unwrap(admin.from("audit_logs").select("action, actor_id, before, after").eq("target_id", attendanceId).eq("target_type", "attendance").eq("action", "admin.override_attendance").single(), "read attendance override audit");
  assert.equal(audit.actor_id, user.id);
  assert.equal(audit.before.status, "pending");
  assert.equal(audit.after.status, "approved");
  assert.equal(audit.after.reason, "Attendance correction verification");
  pass("admin override is logged with actor and before/after details");

  const visible = await unwrap(admin.from("review_queue").select("kind, id, status").in("id", [attendanceId, reportId]), "read both review fixture rows");
  assert.deepEqual(new Set(visible.map((row) => `${row.kind}:${row.id}:${row.status}`)), new Set([`attendance:${attendanceId}:approved`, `report:${reportId}:rejected`]));
  pass("admin review table can read both record types through the RLS-backed view");

  const filtered = await unwrap(admin.rpc("filter_admin_review_queue", { ...reviewFilters, p_status: "approved" }, { count: "exact" })
    .select("kind, id, status")
    .range(0, 24), "filter admin review page");
  assert.deepEqual(filtered.map((row) => `${row.kind}:${row.id}:${row.status}`), [`attendance:${attendanceId}:approved`]);
  pass("admin filters by student, date, placement, status, and paginates in the database");
} finally {
  if (admin && reportId) {
    const { error } = await admin.from("reports").delete().eq("id", reportId);
    if (error) throw new Error(`Could not clean up report fixture: ${error.message}`);
  }
  if (admin && attendanceId) {
    const { error } = await admin.from("attendance").delete().eq("id", attendanceId);
    if (error) throw new Error(`Could not clean up attendance fixture: ${error.message}`);
  }
}
