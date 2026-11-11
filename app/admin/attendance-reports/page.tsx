import { AdminAttendanceReports } from "@/components/admin/admin-attendance-reports";
import { getAdminAttendanceReportsData, parseAdminReviewFilters } from "@/lib/admin-attendance-reports-data";

export const instant = false;

export default async function AdminAttendanceReportsPage({ searchParams }: PageProps<"/admin/attendance-reports">) {
  const filters = parseAdminReviewFilters(await searchParams);
  const data = await getAdminAttendanceReportsData(filters);
  return <AdminAttendanceReports data={data} />;
}
