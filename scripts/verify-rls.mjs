import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const required = (name) => {
  const value = process.env[name];
  if (!value) throw new Error(`Missing ${name} in .env.local`);
  return value;
};

const url = required("NEXT_PUBLIC_SUPABASE_URL");
if (new URL(url).hostname !== "voejjwmjkbznurnyhcwd.supabase.co") {
  throw new Error("RLS verification is restricted to Job Train App - Dev");
}

const publishableKey = required("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
const serviceRoleKey = required("SUPABASE_SERVICE_ROLE_KEY");
const password = required("JOBTRAIN_SEED_PASSWORD");
const authOptions = { auth: { persistSession: false, autoRefreshToken: false } };
const service = createClient(url, serviceRoleKey, authOptions);

const unwrap = async (request, label) => {
  const { data, error } = await request;
  if (error) throw new Error(`${label}: ${error.message}`);
  return data;
};

const pass = (message) => console.log(`PASS ${message}`);
const check = (condition, message) => {
  if (!condition) throw new Error(`FAIL ${message}`);
  pass(message);
};

const expectNoRows = async (request, label) => {
  const { data, error } = await request;
  if (error) throw new Error(`FAIL ${label}: query failed instead of returning no rows: ${error.message}`);
  if (!Array.isArray(data) || data.length !== 0) throw new Error(`FAIL ${label}: expected no visible rows`);
  pass(label);
};

const expectRlsDenied = async (request, label) => {
  const { data, error } = await request;
  if (error && (error.code !== "42501" || !/row-level security/i.test(error.message))) {
    throw new Error(`FAIL ${label}: unexpected error instead of an RLS denial: ${error.message}`);
  }
  if (!error && (!Array.isArray(data) || data.length > 0)) {
    throw new Error(`FAIL ${label}: request unexpectedly changed or returned a row`);
  }
  pass(label);
};

const expectFunctionError = async (request, label, expectedMessage) => {
  const { error } = await request;
  if (!error || !error.message.includes(expectedMessage)) {
    throw new Error(`FAIL ${label}: expected '${expectedMessage}', received '${error?.message ?? "success"}'`);
  }
  pass(label);
};

const expectStorageDenied = (error, label) => {
  const status = Number(error?.status ?? error?.statusCode);
  if (error?.name !== "StorageApiError" || ![400, 403, 404].includes(status)) {
    throw new Error(`FAIL ${label}: unexpected storage error: ${error?.message ?? "request succeeded"}`);
  }
  pass(label);
};

const assertStudentIds = (rows, expected, label) => {
  const actual = rows.map((row) => row.student_id).sort();
  const wanted = [...expected].sort();
  check(JSON.stringify(actual) === JSON.stringify(wanted), label);
};

const emails = [
  "admin@mail.com",
  "teacher1@mail.com",
  "teacher2@mail.com",
  "student1@mail.com",
  "student2@mail.com",
  "mentor1@mail.com",
  "mentor2@mail.com",
];

const signIn = async (email) => {
  const client = createClient(url, publishableKey, authOptions);
  const { error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw new Error(`Sign-in failed for ${email}: ${error.message}`);
  return client;
};

const state = {
  originalAdminName: null,
  adminId: null,
  adminNameChanged: false,
  originalTeacher2: null,
  originalStudent2: null,
  teacherStatusChanged: false,
  studentDeletedChanged: false,
  attendanceIds: [],
  reportIds: [],
  studentIds: [],
  fixtureDate: null,
  fixtureStartedAt: null,
  reportMarker: null,
  attachmentPath: null,
  attachmentPaths: [],
  requestId: null,
  requestTeacherId: null,
  requestClassId: null,
  temporaryAssignment: false,
  temporaryClassId: null,
  temporaryClassName: null,
  temporaryClassMajorId: null,
  inviteCodeId: null,
  inviteCode: null,
  inviteCodeAuditId: null,
  startedAt: null,
};

const restore = async () => {
  const failures = [];
  const attempt = async (label, request) => {
    try {
      const { error } = await request;
      if (error) failures.push(`${label}: ${error.message}`);
    } catch (error) {
      failures.push(`${label}: ${error.message}`);
    }
  };

  if (state.attachmentPath) {
    await attempt("remove storage fixture", service.storage.from("report-attachments").remove(state.attachmentPaths));
  }
  if (state.attachmentPath) {
    await attempt(
      "remove attachment metadata",
      service.from("report_attachments").delete().in("storage_path", state.attachmentPaths),
    );
  }
  const reportIds = new Set(state.reportIds);
  if (state.studentIds.length && state.fixtureDate && state.reportMarker) {
    try {
      const { data, error } = await service.from("reports").select("id").in("student_id", state.studentIds)
        .eq("date", state.fixtureDate).eq("body", state.reportMarker);
      if (error) throw error;
      for (const row of data) reportIds.add(row.id);
    } catch (error) {
      failures.push(`find report fixtures for cleanup: ${error.message}`);
    }
  }
  if (reportIds.size) {
    await attempt("remove report fixtures", service.from("reports").delete().in("id", [...reportIds]));
  }
  const attendanceIds = new Set(state.attendanceIds);
  if (state.studentIds.length && state.fixtureDate && state.fixtureStartedAt) {
    try {
      const { data, error } = await service.from("attendance").select("id").in("student_id", state.studentIds)
        .eq("date", state.fixtureDate).gte("created_at", state.fixtureStartedAt);
      if (error) throw error;
      for (const row of data) attendanceIds.add(row.id);
    } catch (error) {
      failures.push(`find attendance fixtures for cleanup: ${error.message}`);
    }
  }
  if (attendanceIds.size) {
    await attempt("remove attendance fixtures", service.from("attendance").delete().in("id", [...attendanceIds]));
  }
  if (state.requestId) {
    await attempt("remove teacher request fixture", service.from("teacher_requested_classes").delete().eq("id", state.requestId));
  }
  if (state.requestTeacherId && state.requestClassId) {
    await attempt("remove teacher request fixture", service.from("teacher_requested_classes").delete().eq("teacher_id", state.requestTeacherId).eq("class_id", state.requestClassId));
  }
  if (state.temporaryAssignment) {
    await attempt(
      "remove temporary teacher assignment",
      service.from("class_teachers").delete().eq("class_id", state.classAId).eq("teacher_id", state.teacher2Id),
    );
  }
  if (state.temporaryClassId) {
    await attempt("remove class fixture", service.from("classes").delete().eq("id", state.temporaryClassId));
  }
  if (state.temporaryClassName && state.temporaryClassMajorId) {
    await attempt("remove class fixture", service.from("classes").delete().eq("name", state.temporaryClassName).eq("major_id", state.temporaryClassMajorId));
  }
  if (state.inviteCode) {
    await attempt("remove invite fixture", service.from("invite_codes").delete().eq("code", state.inviteCode));
  } else if (state.inviteCodeId) {
    await attempt("remove invite fixture", service.from("invite_codes").delete().eq("id", state.inviteCodeId));
  }
  if (state.teacherStatusChanged && state.originalTeacher2) {
    try {
      const { data, error } = await service.from("profiles").select("status").eq("id", state.originalTeacher2.id).single();
      if (error) throw error;
      if (data.status !== state.originalTeacher2.status) {
        await attempt("restore teacher2 status", service.from("profiles").update({ status: state.originalTeacher2.status }).eq("id", state.originalTeacher2.id));
      }
    } catch (error) {
      failures.push(`restore teacher2 status: ${error.message}`);
    }
  }
  if (state.studentDeletedChanged && state.originalStudent2) {
    try {
      const { data, error } = await service.from("profiles").select("deleted").eq("id", state.originalStudent2.id).single();
      if (error) throw error;
      if (data.deleted !== state.originalStudent2.deleted) {
        await attempt("restore student2 deleted flag", service.from("profiles").update({ deleted: state.originalStudent2.deleted }).eq("id", state.originalStudent2.id));
      }
    } catch (error) {
      failures.push(`restore student2 deleted flag: ${error.message}`);
    }
  }
  if (state.adminNameChanged && state.adminId && state.originalAdminName) {
    try {
      const { data, error } = await service.from("profiles").select("name").eq("id", state.adminId).single();
      if (error) throw error;
      if (data.name !== state.originalAdminName) {
        await attempt("restore admin name", service.from("profiles").update({ name: state.originalAdminName }).eq("id", state.adminId));
      }
    } catch (error) {
      failures.push(`restore admin name: ${error.message}`);
    }
  }
  if (state.originalTeacher2 && state.teacherStatusChanged) {
    const { data, error } = await service.from("profiles").select("status").eq("id", state.originalTeacher2.id).single();
    if (error || data.status !== state.originalTeacher2.status) failures.push("teacher2 status was not restored");
  }
  if (state.originalStudent2 && state.studentDeletedChanged) {
    const { data, error } = await service.from("profiles").select("deleted").eq("id", state.originalStudent2.id).single();
    if (error || data.deleted !== state.originalStudent2.deleted) failures.push("student2 deleted flag was not restored");
  }
  if (state.originalAdminName && state.adminNameChanged) {
    const { data, error } = await service.from("profiles").select("name").eq("id", state.adminId).single();
    if (error || data.name !== state.originalAdminName) failures.push("admin name was not restored");
  }
  if (failures.length) throw new Error(`Fixture cleanup failed:\n${failures.join("\n")}`);
};

const run = async () => {
  state.startedAt = new Date().toISOString();
  const admin = await signIn("admin@mail.com");
  const [teacher1, teacher2, student1, student2, mentor1, mentor2] = await Promise.all(
    emails.slice(1).map(signIn),
  );
  const profileRows = await unwrap(
    admin.from("profiles").select("id, name, email, role, status, deleted, class_id, workshop_id").in("email", emails),
    "load seeded profiles",
  );
  const profiles = new Map(profileRows.map((profile) => [profile.email, profile]));
  check(profiles.size === emails.length, "all seven seeded profiles exist");
  const account = Object.fromEntries(emails.map((email) => [email.split("@")[0], profiles.get(email)]));
  for (const [name, role] of [["admin", "admin"], ["teacher1", "teacher"], ["teacher2", "teacher"], ["student1", "student"], ["student2", "student"], ["mentor1", "mentor"], ["mentor2", "mentor"]]) {
    check(account[name]?.role === role && account[name].status === "active" && !account[name].deleted, `${name} is an active ${role}`);
  }
  check(Boolean(account.admin?.name), "admin profile has a display name");
  state.adminId = account.admin.id;
  state.originalAdminName = account.admin.name;
  state.adminNameChanged = true;
  const changedAdminName = `${account.admin.name} RLS ${randomUUID().slice(0, 8)}`;
  const updatedAdmin = await unwrap(
    admin.from("profiles").update({ name: changedAdminName }).eq("id", account.admin.id).select("name").single(),
    "admin edits own name",
  );
  check(updatedAdmin.name === changedAdminName, "admin can update own profile name through RLS");
  state.originalTeacher2 = account.teacher2;
  state.originalStudent2 = account.student2;
  state.teacher2Id = account.teacher2.id;
  state.student2Id = account.student2.id;

  const classA = await unwrap(admin.from("classes").select("id, major_id").eq("name", "Development Class A").single(), "load class A");
  const classB = await unwrap(admin.from("classes").select("id").eq("name", "Development Class B").single(), "load class B");
  state.classAId = classA.id;
  const workshop = await unwrap(admin.from("workshops").select("id, mentor_id").eq("name", "Development Workshop").single(), "load workshop");
  const period = await unwrap(admin.from("training_periods").select("id, start_date, end_date").eq("is_active", true).single(), "load active period");
  check(account.student1.class_id === classA.id, "student1 has the expected class assignment");
  check(account.student2.class_id === classB.id && account.student1.workshop_id === workshop.id, "test students have separate classes and the seeded workshop");
  check(workshop.mentor_id === account.mentor1.id && account.mentor2.workshop_id === null, "assigned and unassigned mentors are available");
  const initialAssignments = await unwrap(admin.from("class_teachers").select("class_id, teacher_id").in("teacher_id", [account.teacher1.id, account.teacher2.id]), "load teacher assignments");
  check(initialAssignments.some((row) => row.class_id === classA.id && row.teacher_id === account.teacher1.id)
    && initialAssignments.some((row) => row.class_id === classB.id && row.teacher_id === account.teacher2.id), "seeded teachers have separate class assignments");
  check(!initialAssignments.some((row) => row.class_id === classA.id && row.teacher_id === account.teacher2.id), "teacher2 has no pre-existing class A assignment");
  const initialRequests = await unwrap(admin.from("teacher_requested_classes").select("id").eq("teacher_id", account.teacher2.id).eq("class_id", classA.id), "check for existing teacher request");
  check(initialRequests.length === 0, "teacher2 has no pre-existing class A request");
  const todayParts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit", day: "2-digit" })
      .formatToParts(new Date()).filter((part) => part.type !== "literal").map((part) => [part.type, part.value]),
  );
  const localDate = `${todayParts.year}-${todayParts.month}-${todayParts.day}`;
  check(period.start_date <= localDate && localDate <= period.end_date, "active period includes today's school date");

  const studentIds = [account.student1.id, account.student2.id];
  const existingAttendance = await unwrap(admin.from("attendance").select("id").in("student_id", studentIds).eq("date", localDate), "check for existing attendance fixtures");
  const existingReports = await unwrap(admin.from("reports").select("id").in("student_id", studentIds).eq("date", localDate), "check for existing report fixtures");
  check(existingAttendance.length === 0 && existingReports.length === 0, "today has no seeded-user records to overwrite");
  state.studentIds = studentIds;
  state.fixtureDate = localDate;
  state.fixtureStartedAt = new Date().toISOString();
  state.reportMarker = `RLS verification fixture ${randomUUID()}`;

  for (const [email, client] of [["student1@mail.com", student1], ["student2@mail.com", student2]]) {
    const checkIn = await unwrap(client.rpc("check_in_today"), `${email} check in`);
    for (const row of Array.isArray(checkIn) ? checkIn : [checkIn]) {
      if (row?.id) state.attendanceIds.push(row.id);
    }
  }
  const attendances = await unwrap(
    admin.from("attendance").select("id, student_id, status, check_in_at").in("student_id", studentIds).eq("date", localDate),
    "load check-in fixtures",
  );
  check(attendances.length === 2 && attendances.every((row) => row.status === "pending"), "students can create their own attendance through check-in");
  state.attendanceIds = [...new Set([...state.attendanceIds, ...attendances.map((row) => row.id)])];
  const attendanceByStudent = new Map(attendances.map((row) => [row.student_id, row]));

  const reports = [];
  for (const [profile, client] of [[account.student1, student1], [account.student2, student2]]) {
    const report = await unwrap(
      client.from("reports").insert({ student_id: profile.id, period_id: period.id, date: localDate, body: state.reportMarker })
        .select("id, student_id, status").single(),
      `${profile.email} creates own report`,
    );
    reports.push(report);
    state.reportIds.push(report.id);
  }
  const [report1, report2] = reports;

  for (const [label, client, ids] of [["student", student1, [account.student1.id]], ["teacher1", teacher1, [account.student1.id]], ["teacher2", teacher2, [account.student2.id]], ["mentor", mentor1, studentIds], ["unassigned mentor", mentor2, []], ["admin", admin, studentIds]]) {
    const queue = await unwrap(client.from("review_queue").select("id, student_id, kind").in("id", [...state.attendanceIds, ...state.reportIds]), `${label} queue view`);
    assertStudentIds(queue, ids.flatMap((id) => [id, id]), `${label} queue view preserves attendance/report RLS`);
    const totals = await unwrap(client.from("student_review_totals").select("*").in("student_id", studentIds), `${label} totals view`);
    assertStudentIds(totals, ids, `${label} totals preserve student scope`);
    check(totals.every((row) => row.attendance_total >= 1 && row.report_total >= 1), `${label} totals include both record types`);
  }
  const staffNames = await unwrap(teacher1.rpc("get_reviewer_staff_names"), "teacher staff names");
  check(staffNames.some((person) => person.id === account.teacher1.id) && staffNames.some((person) => person.id === account.mentor1.id) && !staffNames.some((person) => person.id === account.teacher2.id), "teacher staff lookup includes assigned staff only");
  await expectNoRows(mentor2.rpc("get_reviewer_staff_names"), "unassigned mentor cannot enumerate staff");
  await expectNoRows(student1.rpc("get_reviewer_staff_names"), "reviewer staff lookup blocks student role");


  for (const field of ["id", "student_id", "period_id", "created_at", "date"]) {
    const value = field === "date" ? "2099-01-01" : field === "created_at" ? "2099-01-01T00:00:00Z" : randomUUID();
    await expectFunctionError(
      student1.from("reports").update({ [field]: value }).eq("id", report1.id).select("id"),
      `student cannot rewrite report ${field}`, "Only admins can change protected record fields",
    );
  }
  for (const [label, client, actor] of [["teacher", teacher1, account.teacher1], ["mentor", mentor1, account.mentor1]]) {
    const decision = { status: "approved", reviewed_by: actor.id, reviewed_at: new Date().toISOString() };
    await expectFunctionError(
      client.from("reports").update({ ...decision, body: "Reviewer rewrites student work" }).eq("id", report1.id).select("id"),
      `${label} cannot rewrite report text while approving`, "Only admins can change protected record fields",
    );
    await expectFunctionError(
      client.from("attendance").update({ ...decision, check_in_at: "2099-01-01T00:00:00Z" }).eq("id", attendanceByStudent.get(account.student1.id).id).select("id"),
      `${label} cannot rewrite check-in time while approving`, "Only admins can change protected record fields",
    );
  }

  const student1OwnRows = await unwrap(student1.from("reports").select("id, student_id"), "student1 reads reports");
  assertStudentIds(student1OwnRows, [account.student1.id], "student1 reads only own reports");
  const { error: profileGuardError } = await student1.from("profiles").update({ role: "admin" }).eq("id", account.student1.id);
  check(profileGuardError?.message.includes("Only admins can change protected profile fields"), "student cannot change protected profile fields");
  await expectRlsDenied(student1.from("reports").update({ body: "unauthorized" }).eq("id", report2.id).select("id"), "student1 cannot edit student2 report");
  await expectRlsDenied(student2.from("reports").update({ status: "approved", reviewed_by: account.student2.id, reviewed_at: new Date().toISOString() }).eq("id", report2.id).select("id"), "student cannot set reviewer status");
  const student1Attendance = await unwrap(student1.from("attendance").select("id, student_id"), "student1 reads attendance");
  assertStudentIds(student1Attendance, [account.student1.id], "student1 reads only own attendance");

  const teacher1Reports = await unwrap(teacher1.from("reports").select("id, student_id").in("student_id", studentIds), "teacher1 reads assigned reports");
  const teacher2Reports = await unwrap(teacher2.from("reports").select("id, student_id").in("student_id", studentIds), "teacher2 reads assigned reports");
  assertStudentIds(teacher1Reports, [account.student1.id], "teacher1 sees only class A student reports");
  assertStudentIds(teacher2Reports, [account.student2.id], "teacher2 sees only class B student reports");
  const teacher1Attendance = await unwrap(teacher1.from("attendance").select("id, student_id").in("student_id", studentIds), "teacher1 reads assigned attendance");
  const teacher2Attendance = await unwrap(teacher2.from("attendance").select("id, student_id").in("student_id", studentIds), "teacher2 reads assigned attendance");
  assertStudentIds(teacher1Attendance, [account.student1.id], "teacher1 sees only class A attendance");
  assertStudentIds(teacher2Attendance, [account.student2.id], "teacher2 sees only class B attendance");
  const mentor1Reports = await unwrap(mentor1.from("reports").select("id, student_id").in("student_id", studentIds), "mentor1 reads workshop reports");
  assertStudentIds(mentor1Reports, studentIds, "assigned mentor sees both workshop students");
  const mentor1Attendance = await unwrap(mentor1.from("attendance").select("id, student_id").in("student_id", studentIds), "mentor1 reads workshop attendance");
  assertStudentIds(mentor1Attendance, studentIds, "assigned mentor sees both students' attendance");
  await expectNoRows(mentor2.from("attendance").select("id, student_id").in("student_id", studentIds), "unassigned mentor sees no attendance");
  await expectNoRows(mentor2.from("reports").select("id, student_id").in("student_id", studentIds), "unassigned mentor sees no reports");
  await expectNoRows(teacher2.from("reports").select("id").eq("id", report1.id), "teacher2 cannot read another class report");
  await expectNoRows(student1.from("reports").select("id").eq("id", report2.id), "student1 cannot read student2 report");

  const teacher1StudentProfiles = await unwrap(teacher1.from("profiles").select("id").in("id", studentIds), "teacher1 reads assigned student profiles");
  check(teacher1StudentProfiles.length === 1 && teacher1StudentProfiles[0].id === account.student1.id, "teacher1 sees only class A student profile");
  const teacher2StudentProfiles = await unwrap(teacher2.from("profiles").select("id").in("id", studentIds), "teacher2 reads assigned student profiles");
  check(teacher2StudentProfiles.length === 1 && teacher2StudentProfiles[0].id === account.student2.id, "teacher2 sees only class B student profile");
  const mentor1StudentProfiles = await unwrap(mentor1.from("profiles").select("id").in("id", studentIds), "mentor1 reads workshop student profiles");
  check(mentor1StudentProfiles.length === 2, "assigned mentor sees workshop student profiles");
  const mentor2Profiles = await unwrap(mentor2.from("profiles").select("id").in("id", studentIds), "unassigned mentor reads student profiles");
  check(mentor2Profiles.length === 0, "unassigned mentor sees no student profiles");

  const attachmentPath = `reports/${account.student1.id}/${report1.id}/rls-${randomUUID()}.pdf`;
  state.attachmentPath = attachmentPath;
  state.attachmentPaths.push(attachmentPath);
  const invalidPath = `reports/${account.student1.id}/${report1.id}/rls-invalid-${randomUUID()}`;
  state.attachmentPaths.push(invalidPath);
  const { error: sizeError } = await student1.storage.from("report-attachments").upload(invalidPath,
    new Blob([new Uint8Array(5 * 1024 * 1024 + 1)], { type: "application/pdf" }), { contentType: "application/pdf" });
  check(sizeError?.name === "StorageApiError" && /exceed|maximum|too large/i.test(sizeError.message), "storage rejects files larger than 5 MiB independently of the UI");
  const { error: typeError } = await student1.storage.from("report-attachments").upload(invalidPath,
    new Blob(["invalid attachment"], { type: "text/plain" }), { contentType: "text/plain" });
  check(typeError?.name === "StorageApiError" && /mime|type|support/i.test(typeError.message), "storage rejects unsupported types independently of the UI");
  await unwrap(
    student1.storage.from("report-attachments").upload(attachmentPath, new Blob(["%PDF-1.4\n", new Uint8Array(5 * 1024 * 1024 - 9)], { type: "application/pdf" }), { contentType: "application/pdf" }),
    "student1 uploads own attachment",
  );
  const metadata = await unwrap(
    student1.from("report_attachments").insert({ report_id: report1.id, storage_path: attachmentPath, file_name: "rls.pdf", mime_type: "application/pdf" })
      .select("id").single(),
    "student1 creates own attachment metadata",
  );
  for (let index = 1; index < 3; index++) {
    const path = `reports/${account.student1.id}/${report1.id}/rls-${randomUUID()}.pdf`;
    state.attachmentPaths.push(path);
    await unwrap(student1.storage.from("report-attachments").upload(path,
      new Blob(["%PDF-1.4\n", new Uint8Array(5 * 1024 * 1024 - 9)], { type: "application/pdf" }),
      { contentType: "application/pdf" }), "student uploads another 5 MiB attachment directly to storage");
    await unwrap(student1.from("report_attachments").insert({ report_id: report1.id, storage_path: path, file_name: `rls-${index}.pdf`, mime_type: "application/pdf" }), "register extra attachment");
  }
  pass("three 5 MiB attachments upload without passing through Next.js");
  const fourthPath = `reports/${account.student1.id}/${report1.id}/rls-${randomUUID()}.pdf`;
  state.attachmentPaths.push(fourthPath);
  const { error: fourthError } = await student1.storage.from("report-attachments").upload(fourthPath,
    new Blob(["%PDF-1.4\n"], { type: "application/pdf" }), { contentType: "application/pdf" });
  expectStorageDenied(fourthError, "storage rejects a fourth attachment");
  for (const [label, client] of [["owner student", student1], ["assigned teacher", teacher1], ["assigned mentor", mentor1], ["admin", admin]]) {
    const { data, error } = await client.storage.from("report-attachments").download(attachmentPath);
    if (error || !data) throw new Error(`${label} cannot download authorized attachment: ${error?.message ?? "empty file"}`);
    pass(`${label} can read the attachment`);
  }
  for (const [label, client] of [["other student", student2], ["unassigned teacher", teacher2], ["unassigned mentor", mentor2]]) {
    const { data, error } = await client.storage.from("report-attachments").download(attachmentPath);
    if (data) throw new Error(`FAIL ${label} can read another user's attachment`);
    expectStorageDenied(error, `${label} cannot read the attachment`);
  }
  for (const [label, client] of [["owner student", student1], ["assigned teacher", teacher1], ["assigned mentor", mentor1], ["admin", admin]]) {
    const rows = await unwrap(client.from("report_attachments").select("id").eq("id", metadata.id), `${label} reads attachment metadata`);
    check(rows.length === 1, `${label} can read attachment metadata`);
  }
  await expectNoRows(student2.from("report_attachments").select("id").eq("id", metadata.id), "other student cannot read attachment metadata");
  await expectNoRows(teacher2.from("report_attachments").select("id").eq("id", metadata.id), "unassigned teacher cannot read attachment metadata");
  await unwrap(
    admin.from("report_attachments").update({ file_name: "rls-admin-updated.pdf" }).eq("id", metadata.id).select("id").single(),
    "admin updates attachment metadata",
  );
  await unwrap(
    admin.from("attendance").update({ check_in_at: new Date().toISOString() }).eq("id", attendanceByStudent.get(account.student1.id).id).select("id").single(),
    "admin updates attendance",
  );
  await unwrap(admin.from("reports").update({ body: "Admin update fixture" }).eq("id", report2.id).select("id").single(), "admin updates report");
  check((await unwrap(admin.from("reports").select("id").in("id", state.reportIds), "admin reads both reports")).length === 2, "admin sees both students' reports");

  await expectFunctionError(teacher2.rpc("review_report", { p_report_id: report1.id, p_status: "approved", p_note: null }), "unassigned teacher cannot review report", "Already reviewed or access denied");
  await expectFunctionError(teacher2.rpc("review_attendance", { p_attendance_id: attendanceByStudent.get(account.student1.id).id, p_status: "approved", p_note: null }), "unassigned teacher cannot review attendance", "Already reviewed or access denied");
  await expectFunctionError(teacher1.rpc("review_report", { p_report_id: report1.id, p_status: "rejected", p_note: "   " }), "rejection requires a note", "A rejection note is required");
  await unwrap(teacher1.rpc("review_report", { p_report_id: report1.id, p_status: "rejected", p_note: "RLS verification rejection" }), "assigned teacher rejects report");
  await expectFunctionError(mentor1.rpc("review_report", { p_report_id: report1.id, p_status: "approved", p_note: null }), "second review cannot overwrite report decision", "Already reviewed or access denied");
  await unwrap(
    student1.from("reports").update({ body: "Student resubmits fixture", status: "pending", reviewed_by: null, reviewed_at: null, review_note: null }).eq("id", report1.id).select("id").single(),
    "student can resubmit rejected report",
  );
  await expectFunctionError(mentor1.rpc("review_attendance", { p_attendance_id: attendanceByStudent.get(account.student2.id).id, p_status: "rejected", p_note: "" }), "attendance rejection requires a note", "A rejection note is required");
  await unwrap(mentor1.rpc("review_attendance", { p_attendance_id: attendanceByStudent.get(account.student2.id).id, p_status: "rejected", p_note: "RLS verification rejection" }), "assigned mentor rejects attendance");
  await expectFunctionError(teacher2.rpc("review_attendance", { p_attendance_id: attendanceByStudent.get(account.student2.id).id, p_status: "approved", p_note: null }), "second attendance review cannot overwrite decision", "Already reviewed or access denied");
  await unwrap(mentor1.rpc("review_report", { p_report_id: report2.id, p_status: "approved", p_note: null }), "assigned mentor approves report");

  state.inviteCode = await unwrap(admin.rpc("generate_teacher_invite_code"), "admin generates teacher invite code");
  check(typeof state.inviteCode === "string" && /^[A-Z0-9]{20}$/.test(state.inviteCode), "admin invite generation returns a 20-character code");
  await expectFunctionError(teacher1.rpc("generate_teacher_invite_code"), "teacher cannot generate an invite code", "Admin access required");
  const generatedInviteRows = await unwrap(admin.from("invite_codes").select("id").eq("code", state.inviteCode), "verify generated invite is stored");
  state.inviteCodeId = generatedInviteRows[0]?.id ?? null;
  check(generatedInviteRows.length === 1, "generated invite code is stored once");
  const inviteGenerationAudit = await unwrap(
    admin.from("audit_logs").select("after").eq("actor_id", account.admin.id).eq("action", "admin.generate_teacher_invite").gte("created_at", state.startedAt).order("created_at", { ascending: false }).limit(1),
    "check invite-generation audit data",
  );
  check(inviteGenerationAudit.length === 1 && !JSON.stringify(inviteGenerationAudit[0]).includes(state.inviteCode), "invite code itself is not stored in its audit entry");
  if (state.inviteCodeId) await unwrap(admin.from("invite_codes").delete().eq("id", state.inviteCodeId).select("id").single(), "remove generated invite fixture");
  state.inviteCode = null;
  state.inviteCodeId = null;

  const inviteCode = `RLS${randomUUID().replaceAll("-", "").slice(0, 16).toUpperCase()}`;
  state.inviteCode = inviteCode;
  const invite = await unwrap(admin.from("invite_codes").insert({ code: inviteCode, created_by: account.admin.id }).select("id").single(), "admin inserts invite code");
  state.inviteCodeId = invite.id;
  state.inviteCodeAuditId = invite.id;
  await unwrap(admin.from("invite_codes").delete().eq("id", invite.id).select("id").single(), "admin deletes invite code");
  state.inviteCodeId = null;

  state.temporaryClassName = `RLS Verification ${randomUUID().slice(0, 8)}`;
  state.temporaryClassMajorId = classA.major_id;
  const createdClassId = await unwrap(
    admin.rpc("save_class_with_teachers", { p_class_id: null, p_name: state.temporaryClassName, p_major_id: classA.major_id, p_teacher_ids: [account.teacher1.id] }),
    "admin creates class with teacher",
  );
  state.temporaryClassId = createdClassId;
  let classTeachers = await unwrap(admin.from("class_teachers").select("teacher_id").eq("class_id", createdClassId), "read saved class teachers");
  check(classTeachers.some((row) => row.teacher_id === account.teacher1.id), "class save assigns selected teacher");
  for (const teacherIds of [[], null]) {
    await expectFunctionError(
      admin.rpc("save_class_with_teachers", { p_class_id: createdClassId, p_name: state.temporaryClassName, p_major_id: classA.major_id, p_teacher_ids: teacherIds }),
      "class save rejects an empty or null teacher list", "Assign at least one teacher to the class",
    );
  }
  classTeachers = await unwrap(admin.from("class_teachers").select("teacher_id").eq("class_id", createdClassId), "verify assignment after invalid saves");
  check(classTeachers.length === 1 && classTeachers[0].teacher_id === account.teacher1.id, "invalid class save preserves its teacher");
  await unwrap(
    admin.rpc("save_class_with_teachers", { p_class_id: createdClassId, p_name: "RLS Verification Updated", p_major_id: classA.major_id, p_teacher_ids: [account.teacher2.id] }),
    "admin atomically updates class teachers",
  );
  classTeachers = await unwrap(admin.from("class_teachers").select("teacher_id").eq("class_id", createdClassId), "verify updated class teachers");
  check(classTeachers.length === 1 && classTeachers[0].teacher_id === account.teacher2.id, "class save replaces the prior teacher assignment");
  await expectFunctionError(
    teacher1.rpc("save_class_with_teachers", { p_class_id: createdClassId, p_name: "Unauthorized", p_major_id: classA.major_id, p_teacher_ids: [] }),
    "teacher cannot save class assignments",
    "Admin access required",
  );

  state.teacherStatusChanged = true;
  await unwrap(admin.from("profiles").update({ status: "pending" }).eq("id", account.teacher2.id), "set teacher2 pending for test");
  await expectNoRows(teacher2.from("classes").select("id"), "pending teacher cannot read classes");
  await expectNoRows(teacher2.from("profiles").select("id").eq("id", account.student1.id), "pending teacher cannot read other profiles");
  await expectNoRows(teacher2.from("reports").select("id"), "pending teacher cannot read reports");
  await expectNoRows(teacher2.from("attendance").select("id"), "pending teacher cannot read attendance");
  await expectNoRows(teacher2.from("review_queue").select("*"), "pending teacher cannot read review_queue");
  await expectNoRows(teacher2.from("student_review_totals").select("*"), "pending teacher cannot read student_review_totals");
  await expectNoRows(teacher2.rpc("get_reviewer_staff_names"), "pending teacher cannot enumerate staff");
  const ownPendingProfile = await unwrap(teacher2.from("profiles").select("id").eq("id", account.teacher2.id), "pending teacher reads own profile");
  check(ownPendingProfile.length === 1, "pending teacher can read own profile");
  await unwrap(admin.rpc("reject_teacher_registration", { p_teacher_id: account.teacher2.id }), "admin rejects pending teacher");
  await expectNoRows(teacher2.from("classes").select("id"), "rejected teacher cannot read classes");
  await expectNoRows(teacher2.from("reports").select("id"), "rejected teacher cannot read reports");
  await expectNoRows(teacher2.from("attendance").select("id"), "rejected teacher cannot read attendance");
  await expectNoRows(teacher2.from("review_queue").select("*"), "rejected teacher cannot read review_queue");
  await expectNoRows(teacher2.from("student_review_totals").select("*"), "rejected teacher cannot read student_review_totals");
  await expectNoRows(teacher2.rpc("get_reviewer_staff_names"), "rejected teacher cannot enumerate staff");
  const ownRejectedProfile = await unwrap(teacher2.from("profiles").select("id").eq("id", account.teacher2.id), "rejected teacher reads own profile");
  check(ownRejectedProfile.length === 1, "rejected teacher can read own profile");
  await expectFunctionError(admin.rpc("reject_teacher_registration", { p_teacher_id: account.teacher2.id }), "teacher rejection is pending-only", "Teacher request is no longer pending");

  await unwrap(admin.from("profiles").update({ status: "pending" }).eq("id", account.teacher2.id), "reset teacher2 to pending for approval test");
  state.requestTeacherId = account.teacher2.id;
  state.requestClassId = classA.id;
  const request = await unwrap(
    admin.from("teacher_requested_classes").insert({ teacher_id: account.teacher2.id, class_id: classA.id }).select("id").single(),
    "admin inserts requested class",
  );
  state.requestId = request.id;
  state.temporaryAssignment = true;
  await unwrap(admin.rpc("approve_teacher_registration", { p_teacher_id: account.teacher2.id }), "admin approves pending teacher");
  const approvedTeacher = await unwrap(admin.from("profiles").select("status").eq("id", account.teacher2.id).single(), "verify teacher approval status");
  check(approvedTeacher.status === "active", "teacher approval activates the profile");
  const approvedAssignment = await unwrap(admin.from("class_teachers").select("id").eq("class_id", classA.id).eq("teacher_id", account.teacher2.id), "verify approved class assignment");
  check(approvedAssignment.length === 1, "teacher approval assigns requested class atomically");
  await expectFunctionError(admin.rpc("approve_teacher_registration", { p_teacher_id: account.teacher2.id }), "teacher approval is pending-only", "Teacher request is no longer pending");

  state.studentDeletedChanged = true;
  await unwrap(admin.from("profiles").update({ deleted: true }).eq("id", account.student2.id), "deactivate student2 for test");
  await expectNoRows(student2.from("profiles").select("id").eq("id", account.student2.id), "deactivated student cannot read own profile");
  await expectNoRows(student2.from("reports").select("id"), "deactivated student cannot read reports");
  await expectNoRows(student2.from("attendance").select("id"), "deactivated student cannot read attendance");

  await expectNoRows(student2.from("review_queue").select("*"), "deactivated student cannot read review_queue");
  await expectNoRows(student2.from("student_review_totals").select("*"), "deactivated student cannot read student_review_totals");
  const auditIds = [...state.attendanceIds, ...state.reportIds, account.teacher2.id, account.student2.id, createdClassId, request.id, state.inviteCodeAuditId];
  const audit = await unwrap(admin.from("audit_logs").select("action, actor_id, target_id, target_type, created_at, before, after").in("target_id", auditIds).gte("created_at", state.startedAt), "verify audit records");
  const recentAudit = await unwrap(admin.from("audit_logs").select("action, target_type").gte("created_at", state.startedAt), "verify audit trigger events");
  check(audit.some((row) => row.target_id === report1.id && row.action === "reports.update" && row.actor_id === account.teacher1.id), "review decision is audited");
  check(audit.some((row) => row.target_id === account.teacher2.id && row.action === "profiles.update"), "teacher approval and status changes are audited");
  check(audit.some((row) => row.target_id === createdClassId && row.action === "classes.insert"), "class save is audited");
  check(audit.some((row) => row.target_id === request.id && row.action === "teacher_requested_classes.insert"), "teacher request changes are audited");
  check(audit.some((row) => row.target_id === state.inviteCodeAuditId && row.action === "invite_codes.insert"), "invite code changes are audited");
  check(recentAudit.some((row) => row.action === "class_teachers.insert"), "class teacher assignments are audited");
  check(audit.some((row) => row.target_id === report1.id && row.actor_id === account.teacher1.id && row.before?.status === "pending" && row.after?.status === "rejected" && row.after?.review_note === "RLS verification rejection"), "review audit preserves before/after status and rejection note");
  check(audit.some((row) => row.target_id === account.teacher2.id && row.actor_id === account.admin.id && row.before?.status === "pending" && row.after?.status === "active"), "teacher approval audit preserves actor and before/after state");
  check(audit.some((row) => row.target_id === account.student2.id && row.actor_id === account.admin.id && row.before?.deleted === false && row.after?.deleted === true), "user deactivation audit preserves before/after state");
  check(audit.some((row) => row.target_id === createdClassId && row.action === "classes.update" && row.actor_id === account.admin.id && row.before?.name === state.temporaryClassName && row.after?.name === "RLS Verification Updated"), "class edit audit preserves actor and changed name");
  check(audit.every((row) => row.target_type && row.target_id && !Number.isNaN(Date.parse(row.created_at))), "audits include target identity and valid timestamp");
  pass("RLS verification complete; cleanup will restore seeded profiles and remove fixtures");
};

let verificationError;
let cleanupError;
try {
  await run();
} catch (error) {
  verificationError = error;
} finally {
  try {
    await restore();
  } catch (error) {
    cleanupError = error;
  }
}

if (verificationError && cleanupError) throw new AggregateError([verificationError, cleanupError], "RLS verification and cleanup both failed");
if (verificationError) throw verificationError;
if (cleanupError) throw cleanupError;
console.log("All RLS checks passed. Temporary rows and profile states were restored; audit history was retained.");
