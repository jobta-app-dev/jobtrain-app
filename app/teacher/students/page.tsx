import { ReviewerStudentsPage } from "@/components/teacher/reviewer-students";
export const instant = false;
export default async function TeacherStudentsPage({ searchParams }: PageProps<"/teacher/students">) { return <ReviewerStudentsPage role="teacher" searchParams={await searchParams} />; }
