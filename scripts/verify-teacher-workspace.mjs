import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";

function load(path, dependencies = {}) {
  const source = ts.transpileModule(readFileSync(path, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  const exports = {};
  new Function("require", "exports", source)((name) => { assert.ok(name in dependencies, `Unexpected dependency: ${name}`); return dependencies[name]; }, exports);
  return exports;
}

const reviews = load("lib/reviews.ts");
const ids = Array.from({ length: 4 }, (_, index) => `00000000-0000-0000-0000-00000000000${index}`);
assert.equal(reviews.parseReviewKey(`report:${ids[0]}:`), null);
assert.equal(reviews.parseReviewKey(`report:${ids[0]}::extra`), null);
assert.equal(reviews.parseReviewKey("report:other"), null);
assert.equal(reviews.parseReviewKey(`other:${ids[0]}`), null);
assert.equal(reviews.parseQueueFilters({ date: "2026-02-30", page: "-1", status: "bad", type: ["report"], q: " a " }).date, "");
assert.deepEqual(reviews.parseQueueFilters({ date: "2026-02-28", page: "2", status: "all", type: "report", q: " a " }), { date: "2026-02-28", page: 2, status: "all", type: "report", q: "a", item: "" });
const filters = reviews.parseQueueFilters({ date: "2026-02-28", page: "2", status: "rejected", type: "report", q: "A & B", item: `report:${ids[0]}` });
const url = new URL(reviews.queueHref(filters, { item: "", page: 3 }), "http://localhost");
assert.equal(url.searchParams.get("q"), "A & B");
assert.equal(url.searchParams.get("date"), filters.date);
assert.equal(url.searchParams.get("status"), filters.status);
assert.equal(url.searchParams.get("page"), "3");
assert.equal(url.searchParams.has("item"), false);
const mentorUrl = new URL(reviews.queueHref(filters, {}, "mentor"), "http://localhost");
assert.equal(mentorUrl.pathname, "/mentor/queue");
assert.equal(mentorUrl.searchParams.has("date"), false);
console.log("PASS review keys, strict dates, filter defaults and pagination preserve search/status/date");

let writes = [];
let refreshes = 0;
const records = new Map();
const client = {
  from(table) {
    assert.equal(table, "review_queue");
    let id;
    const query = { select: () => query, eq: (key, value) => { if (key === "id") id = value; return query; }, maybeSingle: async () => ({ data: records.get(id) ?? null, error: null }) };
    return query;
  },
  async rpc(name, values) {
    if (name === "get_reviewer_staff_names") return { data: [{ id: "mentor", name: "Workshop Mentor" }], error: null };
    writes.push({ name, values });
    const id = values.p_report_id ?? values.p_attendance_id;
    const record = records.get(id);
    if (record?.race) { record.status = "approved"; record.reviewed_by = "mentor"; return { error: { message: "Already reviewed" } }; }
    if (record?.fail) return { error: { message: "Database unavailable" } };
    record.status = values.p_status;
    return { error: null };
  },
};
const actions = load("app/teacher/actions.ts", { "next/cache": { revalidatePath: () => refreshes++ }, "@/lib/reviewer-data": { getReviewActor: async () => ({ supabase: client }) }, "@/lib/reviews": reviews });
records.set(ids[0], { status: "pending", reviewed_by: null });
assert.equal((await actions.reviewRecordAction(`report:${ids[0]}`, "rejected", " ")).ok, false);
assert.equal(writes.length, 0);
assert.equal((await actions.reviewRecordAction(`report:${ids[0]}`, "rejected", " Add detail ")).ok, true);
assert.deepEqual(writes[0], { name: "review_report", values: { p_report_id: ids[0], p_status: "rejected", p_note: "Add detail" } });
assert.equal((await actions.reviewRecordAction(`report:${ids[0]}`, "approved")).conflict, true);
assert.equal(writes.length, 1);
assert.equal((await actions.reviewRecordAction(`report:${ids[1]}`, "approved")).ok, false);
assert.equal(writes.length, 1);
records.set(ids[1], { status: "pending", reviewed_by: null, race: true });
const race = await actions.reviewRecordAction(`attendance:${ids[1]}`, "approved");
assert.equal(race.conflict, true);
assert.match(race.message, /Already reviewed by Workshop Mentor/);
assert.equal(writes[1].name, "review_attendance");
records.set(ids[0], { status: "pending", reviewed_by: null });
records.set(ids[2], { status: "pending", reviewed_by: null, fail: true });
writes = [];
const bulk = await actions.bulkApproveAction([`report:${ids[0]}`, `report:${ids[0]}`, `attendance:${ids[1]}`, `report:${ids[2]}`, `report:${ids[3]}`]);
assert.deepEqual([bulk.approved, bulk.skipped, bulk.failed, bulk.ok], [1, 1, 2, false]);
assert.equal(writes.length, 2);
assert.match(bulk.message, /1 approved; 1 skipped/);
assert.equal((await actions.bulkApproveAction([])).ok, false);
assert.equal((await actions.bulkApproveAction(Array(101).fill(`report:${ids[0]}`))).ok, false);
assert.ok(refreshes > 0);
console.log("PASS rejection notes, assigned-item checks, competing decisions, bulk deduplication/skips/failures and refreshes");

const requestedRanges = [];
const queueConditions = [];
const dataClient = {
  rpc: async () => ({ data: [], error: null }),
  from(table) {
    const conditions = [];
    let from = 0, to = 999;
    const query = {
      select: () => query, order: () => query,
      eq: (key, value) => { conditions.push([key, value]); return query; },
      in: (key, values) => { conditions.push([key, values]); return query; },
      range: (start, end) => { from = start; to = end; return query; },
      then(resolve, reject) {
        let rows = table === "profiles" ? [{ id: "student", name: "Assigned Student", class_id: null, workshop_id: null }] : table === "review_queue" ? [{ id: ids[0], student_id: "student", kind: "attendance", date: "2026-11-07", created_at: "2026-11-07T01:00:00Z", status: "pending" }] : [];
        rows = rows.filter((row) => conditions.every(([key, value]) => Array.isArray(value) ? value.includes(row[key]) : ["role", "deleted"].includes(key) || row[key] === value));
        if (table === "review_queue") { requestedRanges.push([from, to]); queueConditions.push([...conditions]); }
        const result = from > rows.length ? { data: null, error: { code: "PGRST103" }, count: null } : { data: rows.slice(from, to + 1), error: null, count: rows.length };
        return Promise.resolve(result).then(resolve, reject);
      },
    };
    return query;
  },
};
let actorProfile = { id: "mentor", role: "mentor", status: "active", deleted: false };
const requestedRoles = [];
const teacherData = load("lib/reviewer-data.ts", {
  react: { cache: (fn) => fn }, "@/lib/auth": { requireRole: async (role) => { requestedRoles.push(role); return { id: role }; }, getCurrentProfile: async () => actorProfile },
  "@/lib/supabase/server": { createClient: async () => dataClient },
  "@/lib/supabase/report-attachments": { withSignedUrls: async (_client, rows) => rows },
  "@/lib/dates": { schoolDate: () => "2026-11-07" }, "@/lib/reviews": reviews,
});
const beyondLast = await teacherData.getReviewQueue(reviews.parseQueueFilters({ page: "9999" }));
assert.equal(beyondLast.filters.page, 1);
assert.equal(beyondLast.records.length, 1);
assert.deepEqual(requestedRanges, [[249950, 249974], [0, 24]]);
const noMatch = await teacherData.getReviewQueue(reviews.parseQueueFilters({ q: "Unknown student" }));
assert.equal(noMatch.total, 0);
assert.equal(noMatch.selected, null);
console.log("PASS out-of-range queue pages recover from PostgREST 416; unmatched student search stays empty");
const mentorQueue = await teacherData.getReviewQueue(reviews.parseQueueFilters({ date: "2026-11-07" }), "mentor");
assert.equal(mentorQueue.filters.date, "");
assert.equal(requestedRoles.at(-1), "mentor");
assert.equal(queueConditions.at(-1).some(([key]) => key === "date"), false);
assert.equal((await teacherData.getReviewActor()).profile.role, "mentor");
for (const invalid of [
  { id: "mentor", role: "mentor", status: "pending", deleted: false },
  { id: "mentor", role: "mentor", status: "active", deleted: true },
  { id: "student", role: "student", status: "active", deleted: false },
]) {
  actorProfile = invalid;
  await assert.rejects(teacherData.getReviewActor(), /active reviewer account is required/);
}
actorProfile = { id: "mentor", role: "mentor", status: "active", deleted: false };
console.log("PASS mentor queue ignores date filters and review actions require an active teacher or mentor");

// Run the real client handlers with delayed actions and a changing current route.
const element = (type, props) => ({ type, props });
const jsx = { jsx: element, jsxs: element, Fragment: "Fragment" };
const ui = Object.fromEntries([
  ["button", ["Button"]], ["checkbox", ["Checkbox"]],
  ["card", ["Card", "CardContent", "CardHeader", "CardTitle"]],
  ["dialog", ["Dialog", "DialogContent", "DialogHeader", "DialogTitle", "DialogDescription", "DialogFooter"]],
  ["label", ["Label"]], ["textarea", ["Textarea"]],
].map(([file, names]) => [`@/components/ui/${file}`, Object.fromEntries(names.map((name) => [name, name]))]));
function findElement(node, predicate) {
  if (!node || typeof node !== "object") return null;
  if (predicate(node)) return node;
  for (const child of [node.props?.children].flat(Infinity)) {
    const found = findElement(child, predicate);
    if (found) return found;
  }
  return null;
}
for (const role of ["teacher", "mentor"]) {
  const startingFilters = reviews.parseQueueFilters({ status: "all", item: `report:${ids[0]}` });
  const startingUrl = reviews.queueHref(startingFilters, {}, role);
  const destinations = [startingUrl, `/${role}/students`, `/${role}/queue?status=rejected&q=New+search&date=2026-11-06`, `/${role}/queue?status=all&page=2`, `/${role}/queue?status=all&item=report:${ids[1]}`];
  for (const kind of ["bulk", "single", "conflict"]) {
    for (const destination of destinations) {
    let currentRoute = startingUrl;
    let completeAction;
    let pendingHandler;
    let clientRefreshes = 0;
    const delayedAction = new Promise((resolve) => { completeAction = resolve; });
    const router = { replace: (href) => { currentRoute = href; }, refresh: () => clientRefreshes++ };
    const dependencies = {
      ...ui, "react/jsx-runtime": jsx,
      react: { useState: (initial) => [initial instanceof Set ? new Set([`report:${ids[0]}`]) : initial, () => {}], useId: () => "note", useTransition: () => [false, (callback) => { pendingHandler = callback(); }], useSyncExternalStore: () => true },
      "next/navigation": { useRouter: () => router }, "next/link": { default: "Link" },
      "lucide-react": {}, sonner: { toast: { success() {}, info() {}, error() {} } },
      "@/app/teacher/actions": { bulkApproveAction: () => delayedAction, reviewRecordAction: () => delayedAction },
      "@/lib/reviews": reviews, "@/lib/dates": { formatSchoolDate: (date) => date },
      "@/components/teacher/queue-record-card": { QueueRecordCard: "QueueRecordCard" },
      "@/components/student/report-attachment-list": { ReportAttachmentList: "ReportAttachmentList" },
      "@/components/student/status-badge": { StatusBadge: "StatusBadge" },
    };
    const { ReviewActions } = load("components/teacher/review-actions.tsx", dependencies);
    const { QueueWorkspace } = load("components/teacher/queue-workspace.tsx", { ...dependencies, "@/components/teacher/review-actions": { ReviewActions } });
    const record = { key: `report:${ids[0]}`, kind: "report", status: "pending", studentName: "Student", date: "2026-11-07" };
    const tree = QueueWorkspace({ records: [record], selected: record, attachments: [], reviewerName: "Staff", total: 1, pages: 1, filters: startingFilters, role });
    let button;
    if (kind === "bulk") button = findElement(tree, (node) => node.type === "Button" && typeof node.props.onClick === "function");
    else {
      const detail = findElement(tree, (node) => node.type?.name === "ReviewDetail");
      const action = findElement(detail.type(detail.props), (node) => node.type === ReviewActions);
      button = findElement(ReviewActions(action.props), (node) => node.type === "Button" && [node.props.children].flat().includes("Approve"));
    }
    assert.ok(button, `${kind} action is rendered`);
    button.props.onClick();
    currentRoute = destination;
    completeAction(kind === "conflict" ? { ok: false, conflict: true, message: "Already reviewed" } : { ok: true, message: "Saved" });
    await pendingHandler;
    assert.equal(currentRoute, destination, `${kind} completion must preserve ${destination}`);
    assert.equal(clientRefreshes, 1);
    currentRoute = startingUrl;
    const dialog = findElement(tree, (node) => node.type === "Dialog");
    dialog.props.onOpenChange(false);
    assert.equal(currentRoute, reviews.queueHref(startingFilters, { item: "" }, role), "explicit dialog dismissal still works");
    }
  }
}
console.log("PASS delayed teacher/mentor reviews preserve current routes, filters, pages and selected items; explicit close still works");
