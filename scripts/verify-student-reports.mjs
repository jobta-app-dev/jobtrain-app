import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";

// Exercise the real actions/helpers without credentials or a running Next server.
function load(path, dependencies) {
  const source = ts.transpileModule(readFileSync(path, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const exports = {};
  new Function("require", "exports", source)((name) => {
    assert.ok(name in dependencies, `Unexpected dependency: ${name}`);
    return dependencies[name];
  }, exports);
  return exports;
}

const profile = { id: "student", role: "student", status: "active", deleted: false };
const report = { id: "report", date: "2026-11-07", period_id: "period", status: "pending" };
let saveResult = { data: null, error: null };
let updates = 0;
let statusFiltered = false;
function query(result) {
  const q = {
    select: () => q, eq: () => q,
    in: (field, values) => { statusFiltered = field === "status" && values.includes("pending") && values.includes("rejected"); return q; },
    maybeSingle: async () => result,
    then: (resolve, reject) => Promise.resolve(result).then(resolve, reject),
  };
  return q;
}
const actions = load("app/student/actions.ts", {
  "next/cache": { revalidatePath() {} },
  "@/lib/dates": { schoolDate: () => report.date },
  "@/lib/supabase/server": { createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: { id: profile.id } } }) },
    from: (table) => ({
      select: () => query({ data: table === "profiles" ? profile : table === "reports" ? report : [], error: null }),
      update: () => { updates++; return query(saveResult); },
    }),
  }) },
});
const data = new FormData();
data.set("body", "Student edits");
data.set("report_id", report.id);
const lostRace = await actions.submitReportAction({}, data);
assert.equal(lostRace.ok, false);
assert.match(lostRace.message, /already been reviewed/);
assert.equal(lostRace.reportId, undefined);
assert.equal(statusFiltered, true);
saveResult = { data: { id: report.id }, error: null };
assert.equal((await actions.submitReportAction({}, data)).reportId, report.id);
const before = updates;
data.set("body", "x".repeat(501));
assert.equal((await actions.submitReportAction({}, data)).ok, false);
assert.equal(updates, before);
assert.equal((await actions.registerReportAttachmentsAction("report", [{ storage_path: "reports/other/report/x", file_name: "x.pdf", mime_type: "application/pdf" }])).ok, false);
console.log("PASS concurrent review cannot produce a false save; normal save and validation still work");

let uploaded = [];
let registered = [];
let removed = [];
let failAt = -1;
const uploader = load("lib/supabase/upload-report-attachments.ts", {
  "@/lib/supabase/client": { createClient: () => ({
    auth: { getUser: async () => ({ data: { user: { id: profile.id } } }) },
    storage: { from: () => ({
      upload: async (path, file) => { uploaded.push({ path, file }); return { error: uploaded.length === failAt ? new Error("Upload failed") : null }; },
      remove: async (paths) => { removed = [...paths]; return { error: null }; },
    }) },
  }) },
  "@/app/student/actions": { registerReportAttachmentsAction: async (_id, metadata) => { registered = metadata; return { ok: true, message: "Saved" }; } },
});
const files = Array.from({ length: 3 }, (_, i) => new File([new Uint8Array(5 * 1024 * 1024)], `${i}.pdf`, { type: "application/pdf" }));
assert.equal(uploader.validateReportFiles(files, 0), "");
assert.match(uploader.validateReportFiles(files, 1), /3 attachments/);
assert.match(uploader.validateReportFiles([new File([new Uint8Array(5 * 1024 * 1024 + 1)], "large.pdf", { type: "application/pdf" })], 0), /5 MB/);
assert.match(uploader.validateReportFiles([new File(["text"], "x.txt", { type: "text/plain" })], 0), /JPG, PNG, or PDF/);
assert.equal((await uploader.uploadReportAttachments(report.id, files)).ok, true);
assert.equal(uploaded.length, 3);
assert.ok(uploaded.every(({ file }) => file.size === 5 * 1024 * 1024));
assert.ok(registered.every((item) => Object.values(item).every((value) => typeof value === "string")));
assert.ok(JSON.stringify(registered).length < 2048);
uploaded = []; registered = []; failAt = 2;
assert.equal((await uploader.uploadReportAttachments(report.id, files)).ok, false);
assert.equal(registered.length, 0);
assert.equal(removed.length, 2);
console.log("PASS files go directly to storage; Server Actions receive small metadata only; failed uploads clean up");

const nameUpdates = [];
const profileActions = load("app/profile/actions.ts", {
  "next/cache": { revalidatePath() {} },
  "next/navigation": { redirect() { throw new Error("Unexpected redirect"); } },
  "@/lib/supabase/server": { createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: { id: profile.id } } }), updateUser: () => assert.fail("Email must not be changed") },
    from: () => ({
      select: () => query({ data: profile, error: null }),
      update: (values) => {
        nameUpdates.push(values);
        const q = query({ data: { id: profile.id }, error: null });
        q.eq = (field, value) => { assert.equal(field, "id"); assert.equal(value, profile.id); return q; };
        return q;
      },
    }),
  }) },
});
const profileData = new FormData();
profileData.set("name", "Updated own name");
profileData.set("email", "forged@mail.com");
profileData.set("id", "another-user");
assert.equal((await profileActions.updateOwnProfile({}, profileData)).ok, true);
assert.deepEqual(nameUpdates, [{ name: "Updated own name" }]);
profile.deleted = true;
assert.equal((await profileActions.updateOwnProfile({}, profileData)).ok, false);
profile.deleted = false;
assert.equal(nameUpdates.length, 1);
console.log("PASS profile updates only the signed-in student's name; forged email/target fields and deleted accounts cannot change identity");

profile.role = "teacher";
assert.equal((await profileActions.updateOwnProfile({}, profileData)).ok, true);
profile.status = "pending";
assert.equal((await profileActions.updateOwnProfile({}, profileData)).ok, false);
profile.status = "rejected";
assert.equal((await profileActions.updateOwnProfile({}, profileData)).ok, false);
profile.status = "active";
profile.role = "mentor";
assert.equal((await profileActions.updateOwnProfile({}, profileData)).ok, true);
profile.role = "admin";
assert.equal((await profileActions.updateOwnProfile({}, profileData)).ok, true);
profile.role = "student";
assert.equal(nameUpdates.length, 4);
console.log("PASS active teacher, mentor, and admin can edit own names; pending/rejected teachers cannot");
