import { AdminUsers } from "@/components/admin/admin-users";
import { getAdminUsersData } from "@/lib/admin-users-data";
import { getCurrentProfile } from "@/lib/auth";

export const instant = false;

export default async function AdminUsersPage({ searchParams }: { searchParams: Promise<{ q?: string | string[]; role?: string | string[]; status?: string | string[]; page?: string | string[] }> }) {
  const params = await searchParams;
  const first = (value: string | string[] | undefined) => Array.isArray(value) ? value[0] : value;
  const profile = await getCurrentProfile();
  const data = await getAdminUsersData({ q: first(params.q), role: first(params.role), status: first(params.status), page: first(params.page) });
  return <AdminUsers key={`${data.q}:${data.role}:${data.status}:${data.page}`} data={data} viewerId={profile?.id ?? ""} />;
}
