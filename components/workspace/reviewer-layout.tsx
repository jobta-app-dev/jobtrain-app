import { WorkspaceNav } from "@/components/workspace/workspace-nav";
import { Toaster } from "@/components/ui/sonner";
import { getReviewerContext, type ReviewerRole } from "@/lib/reviewer-data";

export async function ReviewerLayout({ children, role }: { children: React.ReactNode; role: ReviewerRole }) {
  const { profile } = await getReviewerContext(role);
  return <>
    <WorkspaceNav role={role} name={profile.name} />
    <main className="min-h-svh w-full px-3 pb-24 md:px-6 lg:ml-[248px] lg:w-[calc(100%-248px)] lg:pt-6 lg:pb-9">
      <div className="mx-auto grid w-full max-w-[1440px] content-start gap-5">{children}</div>
    </main>
    <Toaster theme="light" position="top-center" richColors />
  </>;
}
