import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { csvCell, logsQuery, parseLogFilters } from "@/lib/admin-logs-data";

export async function GET(request: Request) {
  await requireRole("admin");
  const client = await createClient();
  const filters = parseLogFilters(Object.fromEntries(new URL(request.url).searchParams));
  const cutoff = new Date().toISOString();
  const encoder = new TextEncoder();
  let cursor: { created_at: string; id: string } | null = null;
  const stream = new ReadableStream({
    start(controller) {
      controller.enqueue(encoder.encode("\uFEFF" + ["Timestamp (UTC)", "Actor", "Role", "Action", "Target entity", "Target ID", "Before", "After"].map(csvCell).join(",") + "\r\n"));
    },
    async pull(controller) {
      let query = logsQuery(client, filters, false).lte("created_at", cutoff);
      if (cursor) query = query.or(`created_at.lt.${cursor.created_at},and(created_at.eq.${cursor.created_at},id.gt.${cursor.id})`);
      const { data, error } = await query.limit(1000);
      if (error) { controller.error(new Error("Could not export activity logs.")); return; }
      for (const row of data ?? []) controller.enqueue(encoder.encode([row.created_at, row.actor?.name ?? "System / deleted account", row.actor?.role, row.action, row.target_type, row.target_id, row.before, row.after].map(csvCell).join(",") + "\r\n"));
      if (!data || data.length < 1000) controller.close();
      else cursor = data[data.length - 1];
    },
  });
  return new Response(stream, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="jobtrain-logs.csv"', "Cache-Control": "private, no-store" } });
}
