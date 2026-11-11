import { AdminClasses } from "@/components/admin/admin-classes";
import { getAdminClassesData } from "@/lib/admin-classes-data";

export const instant = false;

export default async function AdminClassesPage() {
  const data = await getAdminClassesData();
  return <AdminClasses data={data} />;
}
