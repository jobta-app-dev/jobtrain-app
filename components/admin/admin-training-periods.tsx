"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CalendarDays, Check, Plus } from "lucide-react";
import { toast } from "sonner";
import { activateTrainingPeriod, createTrainingPeriod } from "@/app/admin/periods/actions";
import { AdminSetupNav } from "@/components/admin/admin-setup-nav";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatSchoolDate } from "@/lib/dates";
import type { getAdminTrainingPeriodsData } from "@/lib/admin-training-periods-data";

type PeriodsData = Awaited<ReturnType<typeof getAdminTrainingPeriodsData>>;
type TrainingPeriod = PeriodsData["periods"][number];

export function AdminTrainingPeriods({ data }: { data: PeriodsData }) {
  const router = useRouter();
  const [createOpen, setCreateOpen] = useState(false);
  const [activatingId, setActivatingId] = useState<string | null>(null);
  const [activating, startActivation] = useTransition();
  const remainingDays = data.active ? daysRemaining(data.active.end_date, data.today) : 0;

  const activate = (period: TrainingPeriod) => {
    setActivatingId(period.id);
    startActivation(async () => {
      try {
        const result = await activateTrainingPeriod(period.id);
        if (!result.ok) { toast.error(result.message); return; }
        toast.success(result.message);
        router.refresh();
      } catch {
        toast.error("Could not confirm the active period change. Refresh and check the current period.");
        router.refresh();
      } finally {
        setActivatingId(null);
      }
    });
  };

  return <>
    <header className="flex flex-wrap items-start justify-between gap-3">
      <div><h1 className="text-xl font-semibold tracking-display md:text-[26px] lg:text-[30px]">Job Training Period</h1><p className="mt-1 text-sm text-muted-foreground">Manage the active student training window.</p></div>
      <Button className="h-11" onClick={() => setCreateOpen(true)}><Plus aria-hidden="true" />Create period</Button>
    </header>
    <AdminSetupNav current="periods" />

    <Card>
      {data.active ? <>
        <CardHeader className="pb-3"><div className="flex items-center justify-between gap-3"><CardTitle className="text-base">Active period</CardTitle><Badge>Active</Badge></div><CardDescription>{data.active.name}</CardDescription></CardHeader>
        <CardContent className="grid gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <DateValue label="Start date" value={data.active.start_date} />
            <DateValue label="End date" value={data.active.end_date} />
          </div>
          <p className="text-sm text-muted-foreground">{remainingDays} {remainingDays === 1 ? "day" : "days"} remaining</p>
          <div className="flex items-start gap-2 rounded-md border bg-muted/40 p-3 text-sm"><CalendarDays aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-muted-foreground" /><span>Students can only submit attendance and reports within the active period.</span></div>
        </CardContent>
      </> : <CardContent className="grid justify-items-center gap-2 py-9 text-center">
        <span className="grid size-11 place-items-center rounded-full bg-muted"><CalendarDays aria-hidden="true" className="size-5" /></span>
        <p className="font-medium">No active training period</p>
        <p className="max-w-sm text-sm text-muted-foreground">Students cannot check in until an administrator activates a period.</p>
      </CardContent>}
    </Card>

    <Card>
      <CardHeader className="pb-3"><CardTitle className="text-base">All periods</CardTitle><CardDescription>Create a period, then activate it when students should begin training.</CardDescription></CardHeader>
      <CardContent>
        {data.periods.length ? <>
          <div className="hidden overflow-x-auto md:block"><Table><TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Start date</TableHead><TableHead>End date</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Action</TableHead></TableRow></TableHeader>
            <TableBody>{data.periods.map((period) => <TableRow key={period.id}>
              <TableCell className="font-medium">{period.name}</TableCell><TableCell>{formatSchoolDate(period.start_date, { dateStyle: "medium" })}</TableCell><TableCell>{formatSchoolDate(period.end_date, { dateStyle: "medium" })}</TableCell>
              <TableCell><PeriodStatus period={period} today={data.today} /></TableCell>
              <TableCell className="text-right">{period.is_active ? <span className="text-sm text-muted-foreground">Current period</span> : <Button variant="outline" className="h-9" disabled={activating} onClick={() => activate(period)}>{activatingId === period.id ? "Activating…" : <><Check aria-hidden="true" />Set as active</>}</Button>}</TableCell>
            </TableRow>)}</TableBody>
          </Table></div>
          <ul className="grid gap-3 md:hidden">{data.periods.map((period) => <li key={period.id}><Card><CardContent className="grid gap-3 p-4">
            <div className="flex items-start justify-between gap-3"><p className="min-w-0 font-semibold">{period.name}</p><PeriodStatus period={period} today={data.today} /></div>
            <div className="grid gap-2 text-sm sm:grid-cols-2"><DateValue label="Start date" value={period.start_date} /><DateValue label="End date" value={period.end_date} /></div>
            {period.is_active ? <p className="text-sm text-muted-foreground">Current period</p> : <Button variant="outline" className="h-10 w-full" disabled={activating} onClick={() => activate(period)}>{activatingId === period.id ? "Activating…" : <><Check aria-hidden="true" />Set as active</>}</Button>}
          </CardContent></Card></li>)}</ul>
        </> : <div className="grid justify-items-center gap-2 py-10 text-center"><span className="grid size-11 place-items-center rounded-full bg-muted"><CalendarDays aria-hidden="true" className="size-5" /></span><p className="font-medium">No periods yet</p><p className="text-sm text-muted-foreground">Create a training period to start setting the student training window.</p></div>}
      </CardContent>
    </Card>

    {createOpen && <CreatePeriodSheet onOpenChange={setCreateOpen} />}
  </>;
}

function CreatePeriodSheet({ onOpenChange }: { onOpenChange: (open: boolean) => void }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [saving, startSave] = useTransition();

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    startSave(async () => {
      try {
        const result = await createTrainingPeriod({ name, startDate, endDate });
        if (!result.ok) { toast.error(result.message); return; }
        toast.success(result.message);
        onOpenChange(false);
        router.refresh();
      } catch {
        toast.error("Could not confirm the save. Refresh before trying again.");
        router.refresh();
      }
    });
  };

  return <Sheet open onOpenChange={(open) => { if (!saving) onOpenChange(open); }}>
    <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-lg">
      <SheetHeader className="border-b px-5 py-5"><SheetTitle>Create period</SheetTitle><SheetDescription>Enter the name and date range for this training period. Activate it from the period list when ready.</SheetDescription></SheetHeader>
      <form onSubmit={submit} className="grid gap-4 px-5 py-5">
        <Field label="Period name"><Input autoFocus value={name} onChange={(event) => setName(event.target.value)} required /></Field>
        <Field label="Start date"><Input type="date" value={startDate} max={endDate || undefined} onChange={(event) => setStartDate(event.target.value)} required /></Field>
        <Field label="End date"><Input type="date" value={endDate} min={startDate || undefined} onChange={(event) => setEndDate(event.target.value)} required /></Field>
        <Button className="h-11" type="submit" disabled={saving}>{saving ? "Saving…" : "Create period"}</Button>
      </form>
      <SheetFooter className="border-t px-5 py-4 text-xs text-muted-foreground">Only administrators can manage training periods. Period and activation changes are recorded in the audit log.</SheetFooter>
    </SheetContent>
  </Sheet>;
}

function DateValue({ label, value }: { label: string; value: string }) {
  return <div><p className="text-xs font-semibold text-muted-foreground">{label}</p><p className="mt-1 text-sm">{formatSchoolDate(value, { dateStyle: "medium" })}</p></div>;
}

function PeriodStatus({ period, today }: { period: TrainingPeriod; today: string }) {
  const label = period.is_active ? "Active" : period.end_date < today ? "Ended" : period.start_date > today ? "Upcoming" : "Inactive";
  return <Badge variant={period.is_active ? "default" : "secondary"}>{label}</Badge>;
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <Label className="grid cursor-pointer gap-1.5">{label}{children}</Label>;
}

function daysRemaining(endDate: string, today: string) {
  const end = Date.parse(`${endDate}T12:00:00+07:00`);
  const current = Date.parse(`${today}T12:00:00+07:00`);
  return Math.max(0, Math.ceil((end - current) / 86_400_000));
}
