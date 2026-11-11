import Link from "next/link";

const items = [
  { key: "classes", label: "Majors & Classes", href: "/admin/classes" },
  { key: "workshops", label: "Workshops", href: "/admin/workshops" },
  { key: "periods", label: "Training Period", href: "/admin/periods" },
] as const;

export function AdminSetupNav({ current }: { current: (typeof items)[number]["key"] }) {
  return <nav aria-label="Admin setup" className="flex w-full gap-1 overflow-x-auto rounded-lg bg-muted p-1 text-sm lg:hidden">
    {items.map((item) => <Link key={item.key} aria-current={current === item.key ? "page" : undefined}
      className={`shrink-0 rounded-md px-3 py-2 ${current === item.key ? "bg-background font-medium text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
      href={item.href}>{item.label}</Link>)}
  </nav>;
}
