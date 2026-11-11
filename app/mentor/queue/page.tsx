import { QueueFilters } from "@/components/teacher/filters";
import { QueueWorkspace } from "@/components/teacher/queue-workspace";
import { parseQueueFilters } from "@/lib/reviews";
import { getReviewQueue } from "@/lib/reviewer-data";
export const instant = false;
export default async function MentorQueuePage({ searchParams }: PageProps<"/mentor/queue">) {
  const data = await getReviewQueue(parseQueueFilters(await searchParams), "mentor");
  const key = [data.filters.type, data.filters.status, data.filters.q, data.filters.page].join(":");
  return <><header><h1 className="text-xl font-semibold tracking-display md:text-[26px] lg:text-[30px]">Review Queue</h1><p className="mt-1 text-sm text-muted-foreground">Review attendance and reports from students at your workshop.</p></header><QueueFilters key={key} role="mentor" filters={data.filters}><QueueWorkspace key={key} role="mentor" {...data} /></QueueFilters></>;
}
