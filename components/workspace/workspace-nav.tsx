"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { Activity, BookOpen, Building2, CalendarDays, House, FileText, UserRound, ListChecks, ShieldCheck, Users, Menu } from "lucide-react";
import { Brand } from "@/components/workspace/brand";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription, SheetTrigger } from "@/components/ui/sheet";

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
const adminMobileItems = adminItems.filter(({ key }) => key === "dashboard" || key === "users" || key === "reviews")
  .map((item) => ({ ...item, label: item.key === "dashboard" ? "Home" : item.key === "reviews" ? "Review" : item.label }));

function subscribeToMobile(callback: () => void) {
  const query = window.matchMedia("(max-width: 1023px)");
  query.addEventListener("change", callback);
  return () => query.removeEventListener("change", callback);
}
const mobileSnapshot = () => window.matchMedia("(max-width: 1023px)").matches;
const serverSnapshot = () => true;

function AdminMobileNavigation({ pathname, selected }: { pathname: string; selected?: string }) {
  const mobile = useSyncExternalStore(subscribeToMobile, mobileSnapshot, serverSnapshot);
  return mobile ? <AdminMobileBar key={pathname} selected={selected} /> : null;
}

function AdminMobileBar({ selected }: { selected?: string }) {
  const [open, setOpen] = useState(false);
  const menuSelected = open || !adminMobileItems.some((item) => item.key === selected);
  const itemClass = "flex min-h-12 min-w-0 flex-col items-center justify-center gap-1 rounded-md text-[11px] focus-visible:outline-2 focus-visible:outline-offset-2";
  return <div className="mx-auto grid max-w-md grid-cols-4">
    {adminMobileItems.map(({ key, label, href, Icon }) => <Link key={key} href={href} aria-current={selected === key ? "page" : undefined} className={`${itemClass} ${selected === key ? "font-semibold text-foreground" : "text-muted-foreground"}`}><Icon aria-hidden="true" className="size-[19px]" strokeWidth={1.8} />{label}</Link>)}
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger aria-label="Open admin navigation" render={<button type="button" className={`${itemClass} ${menuSelected ? "font-semibold text-foreground" : "text-muted-foreground"}`} />}><Menu aria-hidden="true" className="size-[19px]" strokeWidth={1.8} />Menu</SheetTrigger>
      <SheetContent side="left" className="gap-0 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] data-[side=left]:w-[min(320px,calc(100vw-32px))]">
        <SheetHeader className="shrink-0 border-b pr-12"><SheetTitle>Administration</SheetTitle><SheetDescription>Navigate your school workspace.</SheetDescription></SheetHeader>
        <nav aria-label="Admin sidebar navigation" className="grid min-h-0 flex-1 content-start gap-1 overflow-y-auto p-3">
          {adminItems.map(({ key, label, href, Icon }) => <Link key={key} href={href} onClick={() => setOpen(false)} aria-current={selected === key ? "page" : undefined} className={`flex min-h-11 items-center gap-3 rounded-md px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 ${selected === key ? "bg-primary/[0.07] font-semibold text-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}><Icon aria-hidden="true" className="size-[19px] shrink-0" strokeWidth={1.8} /><span>{label}</span></Link>)}
        </nav>
      </SheetContent>
    </Sheet>
  </div>;
}

export function WorkspaceNav({ name, current, role }: { name: string; current?: string; role: "student" | "teacher" | "mentor" | "admin" }) {
  const pathname = usePathname();
  const items = role === "student" ? studentItems : role === "mentor" ? mentorItems : role === "admin" ? adminItems : teacherItems;
  const selected = current ?? items.find((item) => pathname === item.href || pathname.startsWith(`${item.href}/`))?.key;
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
        {role === "admin" ? <AdminMobileNavigation pathname={pathname} selected={selected} /> : <div className={`mx-auto grid max-w-md ${role === "teacher" ? "grid-cols-4" : "grid-cols-3"}`}>
          {items.map(({ key, label, href, Icon }) => (
            <Link
              key={key}
              aria-current={selected === key ? "page" : undefined}
              className={`flex min-h-12 flex-col items-center justify-center gap-1 rounded-md text-[11px] ${selected === key ? "font-semibold text-foreground" : "text-muted-foreground"}`}
              href={href}
            >
              <Icon aria-hidden="true" className="size-[19px]" strokeWidth={1.8} />
              {label}
            </Link>
          ))}
        </div>}
      </nav>
    </>
  );
}
