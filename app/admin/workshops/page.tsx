import { AdminWorkshops } from "@/components/admin/admin-workshops";
import { getAdminWorkshopsData } from "@/lib/admin-workshops-data";

export const instant = false;

export default async function AdminWorkshopsPage() {
  const data = await getAdminWorkshopsData();
  return <AdminWorkshops data={data} />;
}
