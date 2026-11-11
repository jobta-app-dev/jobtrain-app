import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";

const source = ts.transpileModule(readFileSync("lib/admin-dashboard-data.ts", "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
const exports = {};
let today = "2026-11-11";
const attendanceRows = [
  ...Array.from({ length: 1000 }, (_, index) => ({ id: `a${String(index).padStart(4, "0")}`, student_id: `bulk${String(index).padStart(4, "0")}`, date: "2026-10-29" })),
  { id: "today", student_id: "s1", date: "2026-11-11" },
  { id: "yesterday", student_id: "s2", date: "2026-11-10" },
  { id: "deleted-today", student_id: "sd", date: "2026-11-11" },
];
const tables = {
  profiles: [
    { id: "s1", name: "Student 1", role: "student", status: "active", deleted: false },
    { id: "s2", name: "Student 2", role: "student", status: "active", deleted: false },
    { id: "sd", name: "Deleted Student", role: "student", status: "active", deleted: true },
    { id: "teacher", name: "Pending Teacher", role: "teacher", status: "pending", deleted: false },
    { id: "mentor", name: "Assigned Mentor", role: "mentor", status: "active", deleted: false },
    ...Array.from({ length: 1000 }, (_, index) => ({ id: `bulk${String(index).padStart(4, "0")}`, name: `Bulk student ${index}`, role: "student", status: "active", deleted: false })),
  ],
  workshops: [{ id: "w1" }, { id: "w2" }],
  review_queue: [{ id: "r1", status: "pending" }, { id: "r2", status: "pending" }, { id: "r3", status: "approved" }],
  attendance: attendanceRows,
  audit_logs: [
    { id: "l1", actor_id: "mentor", action: "reports.update", target_type: "reports", target_id: "12345678-aaaa", created_at: "2026-11-11T01:00:00Z" },
    { id: "l2", actor_id: null, action: "attendance.insert", target_type: "attendance", target_id: null, created_at: "2026-11-10T01:00:00Z" },
  ],
};
const attendanceRanges = [];
const profileRanges = [];
const db = {
  from(table) {
    const filters = [];
    let from = 0, to = 999, limit = Infinity, head = false, ranged = false, orderBy = "";
    const query = {
      select: (_columns, options = {}) => { head = options.head === true; return query; },
      eq: (key, value) => { filters.push([key, "eq", value]); return query; },
      gte: (key, value) => { filters.push([key, "gte", value]); return query; },
      lte: (key, value) => { filters.push([key, "lte", value]); return query; },
      in: (key, values) => { filters.push([key, "in", values]); return query; },
      order: (key, options = {}) => { orderBy = options.ascending === false ? `-${key}` : key; return query; },
      range: (start, end) => { from = start; to = end; ranged = true; return query; },
      limit: (value) => { limit = value; return query; },
      then(resolve, reject) {
        let rows = (tables[table] ?? []).filter((row) => filters.every(([key, operator, value]) => operator === "eq" ? row[key] === value : operator === "in" ? value.includes(row[key]) : operator === "gte" ? row[key] >= value : row[key] <= value));
        if (orderBy) {
          const descending = orderBy.startsWith("-");
          const key = orderBy.replace(/^-/, "");
          rows = rows.toSorted((a, b) => String(a[key]).localeCompare(String(b[key])) * (descending ? -1 : 1));
        }
        if (ranged && table === "attendance") attendanceRanges.push([from, to]);
        if (ranged && table === "profiles" && filters.some(([key, operator, value]) => key === "role" && operator === "eq" && value === "student")) profileRanges.push([from, to]);
        const result = { data: head ? null : rows.slice(from, Math.min(to + 1, limit)), count: rows.length, error: null };
        return Promise.resolve(result).then(resolve, reject);
      },
    };
    return query;
  },
};
new Function("require", "exports", source)((name) => {
  if (name === "@/lib/supabase/server") return { createClient: async () => db };
  if (name === "@/lib/dates") return { schoolDate: () => today };
  throw new Error(`Unexpected dependency: ${name}`);
}, exports);

assert.equal(exports.shiftSchoolDate("2026-01-01", -1), "2025-12-31");
const rows = [
  { id: "1", student_id: "s1", date: "2026-10-29" },
  { id: "2", student_id: "s2", date: "2026-10-29" },
  { id: "3", student_id: "s2", date: "2026-11-10" },
  { id: "4", student_id: "s1", date: "2026-11-11" },
  { id: "5", student_id: "sd", date: "2026-11-11" },
];
const series = exports.buildAttendanceSeries(today, rows, new Set(["s1", "s2"]));
assert.equal(series.length, 14);
assert.equal(series[0].date, "2026-10-29");
assert.deepEqual(series[0], { date: "2026-10-29", count: 2, rate: 100 });
assert.deepEqual(series[12], { date: "2026-11-10", count: 1, rate: 50 });
assert.deepEqual(series[13], { date: "2026-11-11", count: 1, rate: 50 });
today = "2026-01-02";
assert.equal(exports.buildAttendanceSeries(today, [], new Set())[0].date, "2025-12-20");
assert.equal(exports.buildAttendanceSeries(today, rows, new Set()).at(-1).rate, 0);
today = "2026-11-11";
const dashboard = await exports.getAdminDashboardData();
assert.deepEqual([dashboard.studentCount, dashboard.workshopCount, dashboard.pendingTeachers, dashboard.pendingReviews, dashboard.attendedToday], [1002, 2, 1, 2, 1]);
assert.equal(dashboard.attendance[0].count, 1000);
assert.equal(dashboard.attendance[12].count, 1);
assert.equal(dashboard.attendance[13].count, 1);
assert.equal(dashboard.attendance[13].rate, 0);
assert.deepEqual(attendanceRanges, [[0, 999], [1000, 1999]]);
assert.deepEqual(profileRanges, [[0, 999], [1000, 1999]]);
assert.equal(dashboard.recent[0].actorName, "Assigned Mentor");
assert.equal(dashboard.recent[1].actorName, "System");
console.log("PASS UTC-safe date boundaries, 14-day attendance counts/rates, capped percentages and empty schools");
console.log("PASS admin dashboard scopes live metrics, maps audit actors and pages through 1,000+ attendance rows");
