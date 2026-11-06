import { Skeleton } from "@/components/ui/skeleton";

export default function ProfileLoading() {
  return <main className="mx-auto grid max-w-3xl gap-4 px-3 py-8" role="status" aria-label="Loading profile"><Skeleton className="h-8 w-40" /><Skeleton className="h-80 rounded-lg" /><Skeleton className="h-36 rounded-lg" /><span className="sr-only">Loading…</span></main>;
}
