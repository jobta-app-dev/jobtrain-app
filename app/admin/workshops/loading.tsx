import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export default function AdminWorkshopsLoading() {
  return <>
    <div className="grid gap-2"><Skeleton className="h-8 w-48" /><Skeleton className="h-4 w-72 max-w-full" /></div>
    <Card><CardHeader><Skeleton className="h-8 w-40" /></CardHeader><CardContent className="grid gap-4"><Skeleton className="h-12 w-full" /><Skeleton className="h-16 w-full" /><Skeleton className="h-16 w-full" /></CardContent></Card>
  </>;
}
