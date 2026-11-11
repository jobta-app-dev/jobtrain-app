"use client";

import { useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import { CalendarDays, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { queueHref, type QueueFilters as FilterValues } from "@/lib/reviews";
import { formatSchoolDate } from "@/lib/dates";

function SelectFilter({ label, value, options, onChange, disabled }: { label: string; value: string; options: { id: string; name: string }[]; onChange: (value: string) => void; disabled: boolean }) {
  return <Select value={value} onValueChange={(next) => next && onChange(next)} disabled={disabled} itemToStringLabel={(id) => options.find((item) => item.id === id)?.name ?? ""}>
    <SelectTrigger aria-label={label} className="h-11 w-full min-w-36 md:w-auto"><SelectValue /></SelectTrigger>
    <SelectContent>{options.map((item) => <SelectItem key={item.id} value={item.id}>{item.name}</SelectItem>)}</SelectContent>
  </Select>;
}

export function QueueFilters({ filters, children, role = "teacher" }: { filters: FilterValues; children: ReactNode; role?: "teacher" | "mentor" }) {
  const router = useRouter();
  const [search, setSearch] = useState(filters.q);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const apply = (changes: Partial<FilterValues>) => startTransition(() => router.push(queueHref(filters, { q: search.trim(), ...changes, page: 1, item: "" }, role)));
  return <Tabs value={filters.type} onValueChange={(value) => { if (value === "all" || value === "attendance" || value === "report") apply({ type: value }); }} className="gap-4" aria-busy={pending}>
    <TabsList variant="line" aria-label="Review type" className="h-11 w-full justify-start border-b"><TabsTrigger value="all" className="h-10 flex-none px-3" disabled={pending}>All</TabsTrigger><TabsTrigger value="attendance" className="h-10 flex-none px-3" disabled={pending}>Attendance</TabsTrigger><TabsTrigger value="report" className="h-10 flex-none px-3" disabled={pending}>Reports</TabsTrigger></TabsList>
    <TabsContent value={filters.type} className="grid gap-4">
      <form className="flex flex-wrap gap-2" onSubmit={(event) => { event.preventDefault(); apply({}); }}>
        <Input className="h-11 min-w-44 flex-1" disabled={pending} aria-label="Search students" placeholder="Search student" value={search} maxLength={100} onChange={(event) => setSearch(event.currentTarget.value)} />
        {role === "teacher" && <Popover open={calendarOpen} onOpenChange={setCalendarOpen}>
          <PopoverTrigger render={<Button variant="outline" className="h-11 justify-start font-normal" disabled={pending} aria-label="Filter by date" />}><CalendarDays aria-hidden="true" />{filters.date ? formatSchoolDate(filters.date, { dateStyle: "medium" }) : "Filter by date"}</PopoverTrigger>
          <PopoverContent className="w-auto p-0" align="start"><Calendar mode="single" selected={filters.date ? new Date(`${filters.date}T12:00:00`) : undefined} defaultMonth={filters.date ? new Date(`${filters.date}T12:00:00`) : undefined} onSelect={(date) => { setCalendarOpen(false); apply({ date: date ? format(date, "yyyy-MM-dd") : "" }); }} /><div className="border-t p-2"><Button type="button" className="h-10 w-full" variant="ghost" onClick={() => { setCalendarOpen(false); apply({ date: "" }); }}>Clear date</Button></div></PopoverContent>
        </Popover>}
        <SelectFilter label="Status" value={filters.status} options={[{ id: "pending", name: "Pending" }, { id: "all", name: "All statuses" }, { id: "approved", name: "Approved" }, { id: "rejected", name: "Rejected" }]} disabled={pending} onChange={(status) => apply({ status: status as FilterValues["status"] })} />
        <Button className="h-11" type="submit" disabled={pending}><Search aria-hidden="true" />Search</Button>
        {(filters.q || filters.date || filters.status !== "pending" || filters.type !== "all") && <Button className="h-11" type="button" variant="ghost" disabled={pending} onClick={() => { setSearch(""); startTransition(() => router.push(`/${role}/queue`)); }}><X aria-hidden="true" />Reset</Button>}
      </form>
      {children}
    </TabsContent>
  </Tabs>;
}

export type StudentFilterValues = { q: string; major: string; class: string; workshop: string };
export function StudentFilters({ filters, classes, majors, workshops, role = "teacher" }: { filters: StudentFilterValues; classes: { id: string; name: string }[]; majors: { id: string; name: string }[]; workshops: { id: string; name: string }[]; role?: "teacher" | "mentor" }) {
  const router = useRouter();
  const [search, setSearch] = useState(filters.q);
  const [pending, startTransition] = useTransition();
  const apply = (changes: Partial<StudentFilterValues>) => {
    const params = new URLSearchParams();
    Object.entries({ ...filters, q: search.trim(), ...changes }).forEach(([key, value]) => { if (value && value !== "all") params.set(key, value); });
    startTransition(() => router.push(`/${role}/students?${params}`));
  };
  return <form className="flex flex-wrap gap-2" aria-busy={pending} onSubmit={(event) => { event.preventDefault(); apply({}); }}>
    <Input className="h-11 min-w-44 flex-1" disabled={pending} aria-label="Search students" placeholder="Search students" value={search} maxLength={100} onChange={(event) => setSearch(event.currentTarget.value)} />
    <SelectFilter label="Filter by major" value={filters.major} options={[{ id: "all", name: "All majors" }, ...majors]} disabled={pending} onChange={(major) => apply({ major })} />
    <SelectFilter label="Filter by class" value={filters.class} options={[{ id: "all", name: "All classes" }, ...classes]} disabled={pending} onChange={(group) => apply({ class: group })} />
    <SelectFilter label="Filter by workshop" value={filters.workshop} options={[{ id: "all", name: "All workshops" }, ...workshops]} disabled={pending} onChange={(workshop) => apply({ workshop })} />
    <Button className="h-11" type="submit" disabled={pending}><Search aria-hidden="true" />Search</Button>
  </form>;
}
