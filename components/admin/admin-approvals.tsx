"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowUpRight, Check, Clipboard, Plus, ShieldCheck, X } from "lucide-react";
import { toast } from "sonner";
import { decideTeacherRegistration, generateTeacherInvite } from "@/app/admin/approvals/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatSchoolTimestamp } from "@/lib/dates";
import type { getAdminApprovalsData } from "@/lib/admin-approvals-data";

type Teacher = Awaited<ReturnType<typeof getAdminApprovalsData>>[number];

export function AdminApprovals({ teachers }: { teachers: Teacher[] }) {
  return <>
    <header><h1 className="text-xl font-semibold tracking-display md:text-[26px] lg:text-[30px]">Pending Approvals</h1><p className="mt-1 text-sm text-muted-foreground">Review teacher registrations before they can access the app.</p></header>
    <InviteCodeCard />
    <Card><CardHeader><CardTitle className="text-base">Teacher registrations</CardTitle><CardDescription>{teachers.length} pending request{teachers.length === 1 ? "" : "s"}</CardDescription></CardHeader><CardContent>
      {teachers.length ? <ul className="grid gap-3">{teachers.map((teacher) => <TeacherRequest key={teacher.id} teacher={teacher} />)}</ul> : <div className="grid justify-items-center gap-2 py-9 text-center"><span className="grid size-11 place-items-center rounded-full bg-muted"><ShieldCheck aria-hidden="true" className="size-5" /></span><p className="font-medium">All caught up</p><p className="text-sm text-muted-foreground">No teacher registrations are waiting for approval.</p></div>}
    </CardContent></Card>
  </>;
}

function InviteCodeCard() {
  const [code, setCode] = useState("");
  const [pending, startTransition] = useTransition();
  const generate = () => startTransition(async () => {
    const result = await generateTeacherInvite();
    if (result.ok && result.code) { setCode(result.code); toast.success(result.message); }
    else toast.error(result.message);
  });
  const copy = async () => {
    try { await navigator.clipboard.writeText(code); toast.success("Invite code copied."); }
    catch { toast.error("Could not copy the invite code. Select it to copy manually."); }
  };
  return <Card><CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3"><div><CardTitle className="text-base">Teacher invite code</CardTitle><CardDescription className="mt-1">Generate a single-use code for teacher registration.</CardDescription></div><Button className="h-11" onClick={generate} disabled={pending}><Plus aria-hidden="true" />{pending ? "Generating…" : "Generate code"}</Button></CardHeader><CardContent>
    {code ? <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-muted/30 p-3"><code className="min-w-0 flex-1 break-all text-sm font-semibold tracking-wider">{code}</code><Button variant="outline" className="h-10" onClick={copy}><Clipboard aria-hidden="true" />Copy code</Button></div> : <p className="text-sm text-muted-foreground">No new code generated in this session.</p>}
  </CardContent></Card>;
}

function TeacherRequest({ teacher }: { teacher: Teacher }) {
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const decide = (decision: "approve" | "reject") => startTransition(async () => {
    try {
      const result = await decideTeacherRegistration(teacher.id, decision);
      if (result.ok) toast.success(result.message);
      else toast.error(result.message);
      router.refresh();
    } catch {
      toast.error("Could not confirm the decision. Refresh before trying again.");
      router.refresh();
    }
  });
  return <li className="grid gap-3 rounded-lg border p-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-center"><div className="flex min-w-0 items-start gap-3"><span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-full bg-muted font-semibold">{teacher.name.split(/\s+/).map((part) => part[0]).slice(0, 2).join("").toUpperCase()}</span><div className="grid min-w-0 gap-1"><div className="flex flex-wrap items-center gap-2"><p className="font-semibold">{teacher.name}</p><Badge variant="secondary">Pending</Badge></div><p className="break-all text-sm text-muted-foreground">{teacher.email}</p><p className="text-xs text-muted-foreground">Registered {formatSchoolTimestamp(teacher.created_at)}</p><p className="text-sm"><span className="text-muted-foreground">Requested classes: </span>{teacher.classes.length ? teacher.classes.join(", ") : "None selected"}</p></div></div><div className="flex gap-2 md:justify-end"><Button className="h-11 flex-1 md:flex-none" variant="outline" onClick={() => decide("reject")} disabled={pending}><X aria-hidden="true" />Reject</Button><Button className="h-11 flex-1 md:flex-none" onClick={() => decide("approve")} disabled={pending}><Check aria-hidden="true" />{pending ? "Saving…" : "Approve"}<ArrowUpRight aria-hidden="true" className="hidden md:block" /></Button></div></li>;
}
