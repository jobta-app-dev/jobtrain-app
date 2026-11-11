import { ReviewerStudentPage } from "@/components/teacher/reviewer-student";
export const instant = false;
export default async function MentorStudentPage({ params }: PageProps<"/mentor/students/[id]">) { return <ReviewerStudentPage role="mentor" id={(await params).id} />; }
