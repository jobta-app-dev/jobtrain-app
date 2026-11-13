import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";
import { createClient } from "@supabase/supabase-js";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
assert.equal(new URL(url).hostname, "voejjwmjkbznurnyhcwd.supabase.co", "Development project only");
const clients = [];
try {
  for (const email of ["admin@mail.com", "teacher1@mail.com", "student1@mail.com", "mentor2@mail.com"]) {
    const client = createClient(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
    const { error } = await client.auth.signInWithPassword({ email, password: process.env.JOBTRAIN_SEED_PASSWORD });
    if (error) throw error;
    clients.push(client);
  }
  const exports = {};
  const source = ts.transpileModule(readFileSync("lib/admin-logs-data.ts", "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  new Function("require", "exports", source)((name) => name === "@/lib/auth" ? { requireRole: async () => {} } : { createClient: async () => clients[0] }, exports);
  const { parseLogFilters, logsQuery, getAdminLogsData, csvCell } = exports;
  assert.equal(parseLogFilters({ date: "2026-02-30", page: "-1" }).date, "");
  assert.equal(parseLogFilters({ page: "Infinity" }).page, 1);
  assert.equal(csvCell('a,"b"\nc'), '"a,""b""\nc"');
  assert.equal(csvCell(" =HYPERLINK()"), '"\' =HYPERLINK()"');
  assert.equal(csvCell("\tformula"), '"\'\tformula"');
  const filters = parseLogFilters({});
  const first = await getAdminLogsData(filters);
  assert.ok(first.rows.length, "Existing development audit history required");
  assert.ok(first.total >= first.rows.length);
  if (first.pages > 1) {
    const next = await getAdminLogsData({ ...filters, page: 2 });
    assert.ok(next.rows.every((row) => !first.rows.some((other) => other.id === row.id)));
  }
  const named = first.rows.find((row) => row.actor);
  assert.ok(named, "Audit history with an actor required");
  const searched = await logsQuery(clients[0], { ...filters, q: named.actor.name });
  assert.ifError(searched.error);
  assert.ok(searched.data.length);
  assert.ok(searched.data.every((row) => row.actor?.name.toLowerCase().includes(named.actor.name.toLowerCase())));
  const date = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(named.created_at));
  const filtered = await logsQuery(clients[0], { ...filters, date, action: named.action, entity: named.target_type });
  assert.ifError(filtered.error);
  assert.ok(filtered.data.some((row) => row.id === named.id));
  assert.ok(filtered.data.every((row) => row.action === named.action && row.target_type === named.target_type));
  for (const client of clients.slice(1)) {
    const denied = await logsQuery(client, filters);
    assert.ifError(denied.error);
    assert.deepEqual(denied.data, []);
  }
  console.log("PASS admin log pagination, actor/action/entity/school-date filters, role denial, and CSV escaping");
} finally {
  await Promise.allSettled(clients.map((client) => client.auth.signOut({ scope: "local" })));
}

// Exercise the real export handler across a full batch, including equal timestamps.
const routeSource = ts.transpileModule(readFileSync("app/admin/logs/export/route.ts", "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
const logSource = ts.transpileModule(readFileSync("lib/admin-logs-data.ts", "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
const helpers = {};
new Function("require", "exports", logSource)(() => ({}), helpers);
const fixture = Array.from({ length: 1001 }, (_, index) => ({ id: String(index).padStart(4, "0"), created_at: "2026-01-01T00:00:00Z", actor: { name: '=SUM(1,2)', role: "admin" }, action: "profiles.update", target_type: "profiles", target_id: null, before: null, after: { name: 'quoted,"name"' } }));
let cursorQuery;
let calls = 0;
const route = {};
new Function("require", "exports", routeSource)((name) => name === "@/lib/auth" ? { requireRole: async () => {} } : name === "@/lib/supabase/server" ? { createClient: async () => ({}) } : {
  ...helpers,
  logsQuery() {
    const query = { lte: () => query, or: (value) => { cursorQuery = value; return query; }, limit: async () => ({ data: calls++ === 0 ? fixture.slice(0, 1000) : fixture.slice(1000), error: null }) };
    return query;
  },
}, route);
const response = await route.GET(new Request("http://localhost/admin/logs/export"));
assert.equal(response.headers.get("cache-control"), "private, no-store");
const csv = await response.text();
assert.equal(csv.trimEnd().split("\r\n").length, 1002);
assert.equal(calls, 2);
assert.ok(cursorQuery.includes("id.gt.0999"));
assert.ok(csv.includes("'=SUM(1,2)"));
console.log("PASS streamed CSV exports every batch with a timestamp/ID cursor and safe cells");
