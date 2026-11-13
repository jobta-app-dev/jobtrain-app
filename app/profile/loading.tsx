import { Skeleton } from "@/components/ui/skeleton";

export default function ProfileLoading() {
  return <>
    <aside aria-hidden="true" className="fixed inset-y-0 left-0 hidden w-[248px] border-r bg-card p-6 lg:block"><Skeleton className="mb-10 h-8 w-44" /><div className="grid gap-4">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-8 w-full" />)}</div></aside>
    <main className="min-h-svh w-full px-3 pt-6 pb-24 md:px-6 lg:ml-[248px] lg:w-[calc(100%-248px)]" role="status" aria-label="Loading profile"><div className="mx-auto grid w-full max-w-[1440px] gap-4"><div className="grid gap-2"><Skeleton className="h-9 w-40" /><Skeleton className="h-4 w-56" /></div><div className="grid gap-5 rounded-xl border p-4"><div className="flex items-center gap-4"><Skeleton className="size-14 rounded-full" /><Skeleton className="h-10 w-44" /></div><div className="grid gap-4 md:grid-cols-2"><Skeleton className="h-16 w-full" /><Skeleton className="h-16 w-full" /></div><Skeleton className="h-9 w-32" /></div><Skeleton className="h-36 w-full rounded-xl" /><span className="sr-only">Loading…</span></div></main>
  </>;
}
