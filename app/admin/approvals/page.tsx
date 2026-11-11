import { AdminApprovals } from "@/components/admin/admin-approvals";
import { getAdminApprovalsData } from "@/lib/admin-approvals-data";

export const instant = false;

export default async function AdminApprovalsPage() {
  return <AdminApprovals teachers={await getAdminApprovalsData()} />;
}
