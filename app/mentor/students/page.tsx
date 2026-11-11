import { ReviewerStudentsPage } from "@/components/teacher/reviewer-students";
export const instant = false;
export default async function MentorStudentsPage({ searchParams }: PageProps<"/mentor/students">) { return <ReviewerStudentsPage role="mentor" searchParams={await searchParams} />; }
