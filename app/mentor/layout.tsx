import { ReviewerLayout } from "@/components/workspace/reviewer-layout";
export default function MentorLayout({ children }: { children: React.ReactNode }) { return <ReviewerLayout role="mentor">{children}</ReviewerLayout>; }
