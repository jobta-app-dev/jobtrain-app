import { QueueFilters } from "@/components/teacher/filters";
import { QueueWorkspace } from "@/components/teacher/queue-workspace";
import { parseQueueFilters } from "@/lib/reviews";
import { getTeacherQueue } from "@/lib/teacher-data";

export const instant = false;

export default async function TeacherQueuePage({ searchParams }: PageProps<"/teacher/queue">) {
  const data = await getTeacherQueue(parseQueueFilters(await searchParams));
  const key = [data.filters.type, data.filters.status, data.filters.date, data.filters.q, data.filters.page].join(":");
  return <>
    <header><h1 className="text-xl font-semibold leading-tight tracking-display md:text-[26px] lg:text-[30px]">Review Queue</h1><p className="mt-1 text-muted-foreground">Review attendance and reports from your students.</p></header>
    <QueueFilters key={key} filters={data.filters}><QueueWorkspace key={key} {...data} /></QueueFilters>
  </>;
}
