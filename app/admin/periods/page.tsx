import { connection } from "next/server";
import { AdminTrainingPeriods } from "@/components/admin/admin-training-periods";
import { getAdminTrainingPeriodsData } from "@/lib/admin-training-periods-data";

export const instant = false;

export default async function AdminTrainingPeriodsPage() {
  await connection();
  const data = await getAdminTrainingPeriodsData();
  return <AdminTrainingPeriods data={data} />;
}
