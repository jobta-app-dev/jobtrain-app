"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Building2, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { deleteWorkshop, saveWorkshop } from "@/app/admin/workshops/actions";
import { AdminSetupNav } from "@/components/admin/admin-setup-nav";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { getAdminWorkshopsData } from "@/lib/admin-workshops-data";

type WorkshopsData = Awaited<ReturnType<typeof getAdminWorkshopsData>>;
type WorkshopRow = WorkshopsData["workshops"][number];
type Editor = { item: WorkshopRow | null };

export function AdminWorkshops({ data }: { data: WorkshopsData }) {
  const router = useRouter();
  const [editor, setEditor] = useState<Editor | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<WorkshopRow | null>(null);
  const [deleting, startDelete] = useTransition();

  const remove = () => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    startDelete(async () => {
      try {
        const result = await deleteWorkshop(target.id);
        if (!result.ok) { toast.error(result.message); return; }
        toast.success(result.message);
        setDeleteTarget(null);
        router.refresh();
      } catch {
        toast.error("Could not confirm the deletion. Refresh before trying again.");
        router.refresh();
      }
    });
  };

  return <>
    <header className="flex flex-wrap items-start justify-between gap-3">
      <div><h1 className="text-xl font-semibold tracking-display md:text-[26px] lg:text-[30px]">Workshops</h1><p className="mt-1 text-sm text-muted-foreground">Manage school workshops and their mentor assignments.</p></div>
      <Button className="h-11" onClick={() => setEditor({ item: null })}><Plus aria-hidden="true" />Add workshop</Button>
    </header>
    <AdminSetupNav current="workshops" />

    <Card>
      <CardHeader className="pb-3"><CardTitle className="text-base">School workshops</CardTitle><CardDescription>Workshops with students cannot be deleted. Mentor assignment is optional.</CardDescription></CardHeader>
      <CardContent>
        {data.workshops.length ? <>
          <div className="hidden overflow-x-auto md:block"><Table><TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Address</TableHead><TableHead>Mentor</TableHead><TableHead>Students</TableHead><TableHead className="text-right">Actions</TableHead></TableRow></TableHeader>
            <TableBody>{data.workshops.map((workshop) => <TableRow key={workshop.id}>
              <TableCell className="font-medium">{workshop.name}</TableCell><TableCell className="min-w-56">{workshop.address}</TableCell><TableCell>{workshop.mentor_id ? <>{workshop.mentorName}{workshop.mentorInactive ? " (inactive)" : ""}</> : <Badge variant="secondary">No mentor</Badge>}</TableCell><TableCell>{workshop.studentCount}</TableCell>
              <TableCell><div className="flex justify-end gap-2"><Button variant="outline" className="h-9 w-9" aria-label={`Edit ${workshop.name}`} onClick={() => setEditor({ item: workshop })}><Pencil aria-hidden="true" /></Button><Button variant="destructive" className="h-9" aria-label={`Delete ${workshop.name}`} onClick={() => setDeleteTarget(workshop)}><Trash2 aria-hidden="true" /></Button></div></TableCell>
            </TableRow>)}</TableBody>
          </Table></div>
          <ul className="grid gap-3 md:hidden">{data.workshops.map((workshop) => <li key={workshop.id}><Card><CardContent className="grid gap-3 p-4">
            <div className="flex min-w-0 items-start justify-between gap-3"><p className="min-w-0 truncate font-semibold">{workshop.name}</p><Badge variant="outline">{workshop.studentCount} students</Badge></div>
            <div className="grid gap-1 text-sm"><span className="text-muted-foreground">Address</span><span>{workshop.address}</span></div>
            <div className="flex flex-wrap items-center gap-2 text-sm"><span className="text-muted-foreground">Mentor</span>{workshop.mentor_id ? <span>{workshop.mentorName}{workshop.mentorInactive ? " (inactive)" : ""}</span> : <Badge variant="secondary">No mentor</Badge>}</div>
            <div className="flex gap-2"><Button variant="outline" className="h-10 flex-1" onClick={() => setEditor({ item: workshop })}><Pencil aria-hidden="true" />Edit</Button><Button variant="destructive" className="h-10 flex-1" onClick={() => setDeleteTarget(workshop)}><Trash2 aria-hidden="true" />Delete</Button></div>
          </CardContent></Card></li>)}</ul>
        </> : <div className="grid justify-items-center gap-2 py-10 text-center"><span className="grid size-11 place-items-center rounded-full bg-muted"><Building2 aria-hidden="true" className="size-5" /></span><p className="font-medium">No workshops yet</p><p className="text-sm text-muted-foreground">Add a workshop and assign a mentor now or later.</p></div>}
      </CardContent>
    </Card>

    {editor && <WorkshopSheet key={editor.item?.id ?? "new-workshop"} editor={editor} data={data} onOpenChange={(open) => { if (!open) setEditor((current) => current === editor ? null : current); }} />}
    <AlertDialog open={Boolean(deleteTarget)} onOpenChange={(open) => { if (!open && !deleting) setDeleteTarget(null); }}>
      <AlertDialogContent><AlertDialogHeader>
        <AlertDialogTitle>Delete workshop?</AlertDialogTitle>
        <AlertDialogDescription>{deleteTarget?.studentCount
          ? `${deleteTarget.name} has ${deleteTarget.studentCount} student${deleteTarget.studentCount === 1 ? "" : "s"} and cannot be deleted.`
          : `Delete ${deleteTarget?.name}? Its mentor will become unassigned.`}</AlertDialogDescription>
      </AlertDialogHeader><AlertDialogFooter><AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel><AlertDialogAction variant="destructive" disabled={deleting || Boolean(deleteTarget?.studentCount)} onClick={remove}>{deleting ? "Deleting…" : "Delete"}</AlertDialogAction></AlertDialogFooter></AlertDialogContent>
    </AlertDialog>
  </>;
}

function WorkshopSheet({ editor, data, onOpenChange }: { editor: Editor; data: WorkshopsData; onOpenChange: (open: boolean) => void }) {
  const router = useRouter();
  const availableMentors = data.mentors.filter((mentor) => mentor.id === editor.item?.mentor_id || (mentor.status === "active" && !mentor.deleted && (mentor.workshopId === null || mentor.workshopId === editor.item?.id)));
  const initialMentor = editor.item?.mentor_id && availableMentors.some((mentor) => mentor.id === editor.item?.mentor_id) ? editor.item.mentor_id : "none";
  const [name, setName] = useState(editor.item?.name ?? "");
  const [address, setAddress] = useState(editor.item?.address ?? "");
  const [mentorId, setMentorId] = useState(initialMentor);
  const [saving, startSave] = useTransition();
  const isEdit = Boolean(editor.item);

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    startSave(async () => {
      try {
        const result = await saveWorkshop({ id: editor.item?.id, name, address, mentorId: mentorId === "none" ? null : mentorId });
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

  return <Sheet open onOpenChange={onOpenChange}>
    <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-lg">
      <SheetHeader className="border-b px-5 py-5"><SheetTitle>{isEdit ? "Edit workshop" : "Add workshop"}</SheetTitle><SheetDescription>Enter its name and address. An active mentor can be assigned now or later.</SheetDescription></SheetHeader>
      <form onSubmit={submit} className="grid gap-4 px-5 py-5">
        <Field label="Name"><Input value={name} onChange={(event) => setName(event.target.value)} required /></Field>
        <Field label="Address"><Input value={address} onChange={(event) => setAddress(event.target.value)} required autoComplete="street-address" /></Field>
        <Field label="Mentor"><Select value={mentorId} onValueChange={(value) => setMentorId(value ?? "none")} itemToStringLabel={(value) => value === "none" ? "No mentor" : availableMentors.find((mentor) => mentor.id === value)?.name ?? "Choose a mentor"}>
          <SelectTrigger aria-label="Mentor" className="h-10 w-full"><SelectValue placeholder="No mentor" /></SelectTrigger><SelectContent><SelectItem value="none">No mentor</SelectItem>{availableMentors.map((mentor) => <SelectItem key={mentor.id} value={mentor.id}>{mentor.name}{mentor.status !== "active" || mentor.deleted ? " (inactive)" : ""}</SelectItem>)}</SelectContent>
        </Select></Field>
        {!availableMentors.length && <p className="text-xs text-muted-foreground">No active unassigned mentors are available. You can leave this workshop unassigned for now.</p>}
        <Button className="h-11" type="submit" disabled={saving}>{saving ? "Saving…" : isEdit ? "Save changes" : "Create workshop"}</Button>
      </form>
      <SheetFooter className="border-t px-5 py-4 text-xs text-muted-foreground">Only administrators can manage workshops. Changes are recorded in the audit log.</SheetFooter>
    </SheetContent>
  </Sheet>;
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <Label className="grid cursor-pointer gap-1.5">{label}{children}</Label>;
}
