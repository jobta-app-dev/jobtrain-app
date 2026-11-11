import { Skeleton } from "@/components/ui/skeleton";

export default function AdminLoading() {
  return <div className="grid gap-4" role="status" aria-label="Loading admin dashboard"><Skeleton className="h-8 w-52" /><Skeleton className="h-16 rounded-lg" /><div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{Array.from({ length: 4 }, (_, index) => <Skeleton className="h-28 rounded-lg" key={index} />)}</div><div className="grid gap-4 lg:grid-cols-2"><Skeleton className="h-80 rounded-lg" /><Skeleton className="h-80 rounded-lg" /></div><span className="sr-only">Loading…</span></div>;
}
