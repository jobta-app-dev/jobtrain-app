import { Skeleton } from "@/components/ui/skeleton";

export default function AdminAttendanceReportsLoading() {
  return <div className="grid gap-5"><Skeleton className="h-14 w-64" /><Skeleton className="h-12 w-56" /><Skeleton className="h-32 w-full" /><Skeleton className="h-[420px] w-full" /></div>;
}
