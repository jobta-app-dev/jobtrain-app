import { ReviewerStudentPage } from "@/components/teacher/reviewer-student";
export const instant = false;
export default async function TeacherStudentPage({ params }: PageProps<"/teacher/students/[id]">) { return <ReviewerStudentPage role="teacher" id={(await params).id} />; }
