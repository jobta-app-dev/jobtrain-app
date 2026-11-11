import { ReviewerLayout } from "@/components/workspace/reviewer-layout";
export default function TeacherLayout({ children }: { children: React.ReactNode }) { return <ReviewerLayout role="teacher">{children}</ReviewerLayout>; }
