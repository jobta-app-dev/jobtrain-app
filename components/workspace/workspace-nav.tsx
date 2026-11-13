"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Activity, BookOpen, Building2, CalendarDays, House, FileText, UserRound, ListChecks, ShieldCheck, Users } from "lucide-react";
import { Brand } from "@/components/workspace/brand";

const studentItems = [
  { key: "today", label: "Today", href: "/student/today", Icon: House },
  { key: "history", label: "History", href: "/student/history", Icon: CalendarDays },
  { key: "profile", label: "Profile", href: "/profile", Icon: UserRound },
] as const;

const teacherItems = [
  { key: "dashboard", label: "Dashboard", href: "/teacher/dashboard", Icon: House },
  { key: "queue", label: "Review Queue", href: "/teacher/queue", Icon: ListChecks },
  { key: "students", label: "My Students", href: "/teacher/students", Icon: Users },
  { key: "profile", label: "Profile", href: "/profile", Icon: UserRound },
] as const;

const mentorItems = teacherItems.filter((item) => item.key !== "dashboard").map((item) => ({ ...item, href: item.href.replace("/teacher/", "/mentor/") }));
const adminItems = [
  { key: "dashboard", label: "Dashboard", href: "/admin/dashboard", Icon: House },
  { key: "users", label: "Users", href: "/admin/users", Icon: Users },
  { key: "classes", label: "Majors & Classes", href: "/admin/classes", Icon: BookOpen },
  { key: "workshops", label: "Workshops", href: "/admin/workshops", Icon: Building2 },
  { key: "periods", label: "Training Period", href: "/admin/periods", Icon: CalendarDays },
  { key: "approvals", label: "Approvals", href: "/admin/approvals", Icon: ShieldCheck },
  { key: "reviews", label: "Attendance and Reports", href: "/admin/attendance-reports", Icon: Activity },
  { key: "logs", label: "Logs", href: "/admin/logs", Icon: FileText },
  { key: "profile", label: "Profile", href: "/profile", Icon: UserRound },
] as const;
const adminMobileItems = [
  adminItems[0], adminItems[1], { ...adminItems[2], key: "setup", label: "Setup" }, { ...adminItems[6], key: "reviews", label: "Review" }, adminItems[5], adminItems[7], adminItems[8],
] as const;

export function WorkspaceNav({ name, current, role }: { name: string; current?: string; role: "student" | "teacher" | "mentor" | "admin" }) {
  const pathname = usePathname();
  const items = role === "student" ? studentItems : role === "mentor" ? mentorItems : role === "admin" ? adminItems : teacherItems;
  const mobileItems = role === "admin" ? adminMobileItems : items;
  const selected = current ?? items.find((item) => pathname === item.href || pathname.startsWith(`${item.href}/`))?.key;
  const mobileSelected = role === "admin" && (pathname === "/admin/classes" || pathname.startsWith("/admin/workshops") || pathname.startsWith("/admin/periods"))
    ? "setup"
    : role === "admin" && pathname.startsWith("/admin/attendance-reports")
      ? "reviews"
      : selected;
  const roleName = role === "student" ? "Student" : role === "mentor" ? "Workshop Mentor" : role === "admin" ? "Admin" : "Teacher";
  const initials = name.split(/\s+/).map((part) => part[0]).slice(0, 2).join("").toUpperCase();

  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[248px] flex-col border-r bg-card px-3.5 py-6 lg:flex">
        <Link className="mb-[26px] flex px-2.5" href={items[0].href}>
          <Brand />
        </Link>
        <p className="mb-2 px-2.5 text-[10px] font-bold uppercase tracking-[0.09em] text-muted-foreground">{role === "student" ? "My training" : role === "admin" ? "Administration" : "Workspace"}</p>
        <nav aria-label={`${roleName} navigation`} className="grid gap-1">
          {items.map(({ key, label, href, Icon }) => (
            <Link
              key={key}
              aria-current={selected === key ? "page" : undefined}
              className={`flex min-h-[42px] items-center gap-3 rounded-md px-2.5 text-[13px] transition-colors ${selected === key ? "bg-primary/[0.07] font-semibold text-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}
              href={href}
            >
              <Icon aria-hidden="true" className="size-[19px]" strokeWidth={1.8} />
              {label}
            </Link>
          ))}
        </nav>
        <div className="mt-auto flex items-center gap-3 border-t px-2 pt-4">
          <span aria-hidden="true" className="grid size-9 place-items-center rounded-full bg-muted text-xs font-semibold">{initials}</span>
          <span className="min-w-0">
            <span className="block truncate text-sm font-medium">{name}</span>
            <span className="block text-xs text-muted-foreground">{roleName}</span>
          </span>
        </div>
      </aside>

      <header className="mb-4 flex items-center justify-between gap-3 px-3 pt-[18px] md:px-6 lg:hidden">
        <Link href={items[0].href}><Brand /></Link>
        <span className="rounded-md border px-2.5 py-[7px] text-xs text-muted-foreground">{roleName}</span>
      </header>

      <nav aria-label={`${roleName} navigation`} className="fixed inset-x-0 bottom-0 z-30 border-t bg-card/95 px-3 pt-2 pb-[max(8px,env(safe-area-inset-bottom))] backdrop-blur lg:hidden">
        <div className={`mx-auto grid max-w-md ${role === "admin" ? "grid-cols-7" : role === "teacher" ? "grid-cols-4" : "grid-cols-3"}`}>
          {mobileItems.map(({ key, label, href, Icon }) => (
            <Link
              key={key}
              aria-current={mobileSelected === key ? "page" : undefined}
              className={`flex min-h-12 flex-col items-center justify-center gap-1 rounded-md text-[11px] ${mobileSelected === key ? "font-semibold text-foreground" : "text-muted-foreground"}`}
              href={href}
            >
              <Icon aria-hidden="true" className="size-[19px]" strokeWidth={1.8} />
              {label}
            </Link>
          ))}
        </div>
      </nav>
    </>
  );
}
