import { Skeleton } from "@/components/ui/skeleton";

export default function AdminApprovalsLoading() {
  return <div className="grid gap-4" role="status" aria-label="Loading teacher approvals"><Skeleton className="h-12 w-full max-w-lg rounded-lg" /><Skeleton className="h-36 rounded-lg" /><Skeleton className="h-20 rounded-lg" /><Skeleton className="h-20 rounded-lg" /><Skeleton className="h-20 rounded-lg" /><span className="sr-only">Loading…</span></div>;
}
