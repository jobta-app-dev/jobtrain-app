import { Skeleton } from "@/components/ui/skeleton";

export default function TeacherLoading() {
  return <div className="grid gap-4" role="status" aria-label="Loading teacher workspace"><Skeleton className="h-8 w-52" /><div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{Array.from({ length: 4 }, (_, index) => <Skeleton className="h-28 rounded-lg" key={index} />)}</div><Skeleton className="h-80 rounded-lg" /><span className="sr-only">Loading…</span></div>;
}
