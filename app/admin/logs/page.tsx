import { AdminLogs } from "@/components/admin/admin-logs";
import { getAdminLogsData, parseLogFilters } from "@/lib/admin-logs-data";

export const instant = false;

export default async function LogsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const data = await getAdminLogsData(parseLogFilters(await searchParams));
  return <AdminLogs data={data} />;
}
