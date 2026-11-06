import { WorkspaceNav } from "@/components/workspace/workspace-nav";

export function StudentNav({ name, current }: { name: string; current: "today" | "history" | "profile" }) {
  return <WorkspaceNav name={name} current={current} role="student" />;
}
