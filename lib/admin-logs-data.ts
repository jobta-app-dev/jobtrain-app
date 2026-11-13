import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";

export function parseLogFilters(params: Record<string, string | string[] | undefined>) {
  const value = (key: string) => typeof params[key] === "string" ? params[key].trim().slice(0, 100) : "";
  const date = value("date");
  const validDate = /^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(Date.parse(`${date}T00:00:00Z`)) && new Date(`${date}T00:00:00Z`).toISOString().slice(0, 10) === date;
  const page = Number(value("page") || 1);
  return { q: value("q"), action: value("action"), entity: value("entity"), date: validDate ? date : "", page: Number.isSafeInteger(page) && page > 0 ? page : 1 };
}
export type LogFilters = ReturnType<typeof parseLogFilters>;

export function logsQuery(client: SupabaseClient<Database>, filters: LogFilters, count = true) {
  let query = client.from("audit_logs").select("*, actor:profiles!audit_logs_actor_id_fkey(name,role)", count ? { count: "exact" } : {});
  const pattern = (value: string) => `%${value.replace(/[\\%_]/g, "\\$&")}%`;
  if (filters.q) query = query.ilike("actor.name", pattern(filters.q)).not("actor", "is", null);
  if (filters.action) query = query.ilike("action", pattern(filters.action));
  if (filters.entity) query = query.eq("target_type", filters.entity);
  if (filters.date) {
    const start = new Date(`${filters.date}T00:00:00+07:00`);
    query = query.gte("created_at", start.toISOString()).lt("created_at", new Date(start.getTime() + 86400000).toISOString());
  }
  return query.order("created_at", { ascending: false }).order("id");
}

export async function getAdminLogsData(filters: LogFilters) {
  await requireRole("admin");
  const client = await createClient();
  let page = filters.page;
  const load = (page: number) => logsQuery(client, filters).range((page - 1) * 25, page * 25 - 1);
  let result = await load(page);
  if (result.error?.code === "PGRST103") { page = 1; result = await load(page); }
  if (result.error) throw new Error("Could not load activity logs.");
  const total = result.count ?? 0;
  const pages = Math.max(1, Math.ceil(total / 25));
  if (page > pages) { page = pages; result = await load(page); }
  if (result.error) throw new Error("Could not load activity logs.");
  return { rows: result.data ?? [], total, pages, filters: { ...filters, page } };
}

export function csvCell(value: unknown) {
  let text = typeof value === "string" ? value : value == null ? "" : JSON.stringify(value);
  if (/^[\t\r\n]|^\s*[=+@-]/.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}
