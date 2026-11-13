"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { BookOpen, Pencil, Plus, Trash2, UsersRound } from "lucide-react";
import { toast } from "sonner";
import { deleteClass, deleteMajor, saveClass, saveMajor } from "@/app/admin/classes/actions";
import { AdminSetupNav } from "@/components/admin/admin-setup-nav";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { getAdminClassesData } from "@/lib/admin-classes-data";

type SetupData = Awaited<ReturnType<typeof getAdminClassesData>>;
type MajorRow = SetupData["majors"][number];
type ClassRow = SetupData["classes"][number];
type Editor = { type: "major"; item: MajorRow | null } | { type: "class"; item: ClassRow | null };
type DeleteTarget = { type: "major"; item: MajorRow } | { type: "class"; item: ClassRow };

export function AdminClasses({ data }: { data: SetupData }) {
  const router = useRouter();
  const [tab, setTab] = useState("majors");
  const [majorFilter, setMajorFilter] = useState("all");
  const [editor, setEditor] = useState<Editor | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);
  const [saving, startSaving] = useTransition();

  const remove = () => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    startSaving(async () => {
      try {
        const result = target.type === "major" ? await deleteMajor(target.item.id) : await deleteClass(target.item.id);
        if (!result.ok) { toast.error(result.message); return; }
        toast.success(result.message);
        if (target.type === "major" && majorFilter === target.item.id) setMajorFilter("all");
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
      <div><h1 className="text-xl font-semibold tracking-display md:text-[26px] lg:text-[30px]">Majors &amp; Classes</h1><p className="mt-1 text-sm text-muted-foreground">Organize classes under school majors.</p></div>
      <Button className="h-11" onClick={() => setEditor({ type: tab === "majors" ? "major" : "class", item: null })} disabled={tab === "classes" && !data.majors.length}>
        <Plus aria-hidden="true" />Add {tab === "majors" ? "major" : "class"}
      </Button>
    </header>
    <AdminSetupNav current="classes" />

    <Tabs value={tab} onValueChange={(value) => { if (value) setTab(value); }}>
      <TabsList aria-label="Academic setup" className="grid h-10 w-full grid-cols-2 sm:w-72">
        <TabsTrigger value="majors">Majors</TabsTrigger>
        <TabsTrigger value="classes">Classes</TabsTrigger>
      </TabsList>
      <TabsContent value="majors" className="mt-4">
        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-base">School majors</CardTitle><CardDescription>Move classes to another major before deleting it.</CardDescription></CardHeader>
          <CardContent>
            {data.majors.length ? <ul className="grid gap-3">{data.majors.map((major) => <li key={major.id} className="grid gap-3 rounded-lg border p-4 md:grid-cols-[minmax(0,1fr)_auto_auto] md:items-center">
              <div className="min-w-0"><p className="font-semibold">{major.name}</p><p className="mt-1 text-sm text-muted-foreground">{major.classes.length ? <>Classes: {major.classes.join(" · ")}</> : "No classes assigned"}</p></div>
              <Badge variant="secondary">{major.classCount} {major.classCount === 1 ? "class" : "classes"}</Badge>
              <div className="flex gap-2 md:justify-end">
                <Button variant="outline" className="h-10 w-10" aria-label={`Edit ${major.name}`} onClick={() => setEditor({ type: "major", item: major })}><Pencil aria-hidden="true" /></Button>
                <Button variant="destructive" className="h-10 flex-1 md:flex-none" aria-label={`Delete ${major.name}`} onClick={() => setDeleteTarget({ type: "major", item: major })}><Trash2 aria-hidden="true" /><span className="md:hidden">Delete</span></Button>
              </div>
            </li>)}</ul> : <EmptyState icon="major" title="No majors yet" detail="Add a major to organize the school’s classes." />}
          </CardContent>
        </Card>
      </TabsContent>

      <TabsContent value="classes" className="mt-4">
        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-base">School classes</CardTitle><CardDescription>Each class belongs to one major and can have multiple homeroom teachers.</CardDescription></CardHeader>
          <CardContent className="grid gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Label className="grid w-full max-w-xs gap-1.5 text-sm sm:grid-cols-[auto_minmax(10rem,1fr)] sm:items-center">Filter by major
                <Select value={majorFilter} onValueChange={(value) => setMajorFilter(value ?? "all")} itemToStringLabel={(value) => value === "all" ? "All majors" : data.majors.find((major) => major.id === value)?.name ?? "All majors"}>
                  <SelectTrigger aria-label="Filter classes by major" className="h-10 w-full"><SelectValue placeholder="All majors" /></SelectTrigger>
                  <SelectContent><SelectItem value="all">All majors</SelectItem>{data.majors.map((major) => <SelectItem key={major.id} value={major.id}>{major.name}</SelectItem>)}</SelectContent>
                </Select>
              </Label>
              <p className="text-sm text-muted-foreground">{data.classes.filter((item) => majorFilter === "all" || item.major_id === majorFilter).length} classes</p>
            </div>
            {!data.majors.length && <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">Add a major before creating a class.</p>}
            {(() => {
              const classes = data.classes.filter((item) => majorFilter === "all" || item.major_id === majorFilter);
              return classes.length ? <>
                <div className="hidden overflow-x-auto md:block"><Table><TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Major</TableHead><TableHead>Homeroom teachers</TableHead><TableHead>Students</TableHead><TableHead className="text-right">Actions</TableHead></TableRow></TableHeader>
                  <TableBody>{classes.map((item) => <TableRow key={item.id}>
                    <TableCell className="font-medium">{item.name}</TableCell><TableCell>{item.majorName}</TableCell><TableCell className="min-w-48">{item.teacherNames}</TableCell><TableCell>{item.studentCount}</TableCell>
                    <TableCell><div className="flex justify-end gap-2"><Button variant="outline" className="h-9 w-9" aria-label={`Edit ${item.name}`} onClick={() => setEditor({ type: "class", item })}><Pencil aria-hidden="true" /></Button><Button variant="destructive" className="h-9" aria-label={`Delete ${item.name}`} onClick={() => setDeleteTarget({ type: "class", item })}><Trash2 aria-hidden="true" /></Button></div></TableCell>
                  </TableRow>)}</TableBody>
                </Table></div>
                <ul className="grid gap-3 md:hidden">{classes.map((item) => <li key={item.id}><Card><CardContent className="grid gap-3 p-4">
                  <div className="flex min-w-0 items-start justify-between gap-3"><div className="min-w-0"><p className="truncate font-semibold">{item.name}</p><p className="mt-1 text-sm text-muted-foreground">{item.majorName}</p></div><Badge variant="outline">{item.studentCount} students</Badge></div>
                  <div className="grid gap-1 text-sm"><span className="text-muted-foreground">Homeroom teachers</span><span>{item.teacherNames}</span></div>
                  <div className="flex gap-2"><Button variant="outline" className="h-10 flex-1" onClick={() => setEditor({ type: "class", item })}><Pencil aria-hidden="true" />Edit</Button><Button variant="destructive" className="h-10 flex-1" onClick={() => setDeleteTarget({ type: "class", item })}><Trash2 aria-hidden="true" />Delete</Button></div>
                </CardContent></Card></li>)}</ul>
              </> : <EmptyState icon="class" title={majorFilter === "all" ? "No classes yet" : "No classes for this major"} detail={majorFilter === "all" ? "Add a class to start assigning homeroom teachers." : "Choose another major or add a class."} />;
            })()}
          </CardContent>
        </Card>
      </TabsContent>
    </Tabs>

    {editor && <SetupSheet key={`${editor.type}:${editor.item?.id ?? "new"}`} editor={editor} data={data} onOpenChange={(open) => { if (!open) setEditor((current) => current === editor ? null : current); }} />}
    <AlertDialog open={Boolean(deleteTarget)} onOpenChange={(open) => { if (!open && !saving) setDeleteTarget(null); }}>
      <AlertDialogContent><AlertDialogHeader>
        <AlertDialogTitle>Delete {deleteTarget?.type === "major" ? "major" : "class"}?</AlertDialogTitle>
        <AlertDialogDescription>{deleteTarget?.type === "major"
          ? `${deleteTarget.item.name} can only be deleted after all of its classes are moved to another major.`
          : deleteTarget?.item.studentCount
            ? `${deleteTarget.item.name} has ${deleteTarget.item.studentCount} student${deleteTarget.item.studentCount === 1 ? "" : "s"} and cannot be deleted.`
            : `Delete ${deleteTarget?.item.name}? Classes with students or pending teacher requests cannot be deleted.`}</AlertDialogDescription>
      </AlertDialogHeader><AlertDialogFooter><AlertDialogCancel disabled={saving}>Cancel</AlertDialogCancel><AlertDialogAction variant="destructive" disabled={saving} onClick={remove}>{saving ? "Deleting…" : "Delete"}</AlertDialogAction></AlertDialogFooter></AlertDialogContent>
    </AlertDialog>
  </>;
}

function SetupSheet({ editor, data, onOpenChange }: { editor: Editor; data: SetupData; onOpenChange: (open: boolean) => void }) {
  const router = useRouter();
  const [name, setName] = useState(editor.item?.name ?? "");
  const [majorId, setMajorId] = useState(editor.type === "class" ? editor.item?.major_id ?? data.majors[0]?.id ?? "" : "");
  const [teacherIds, setTeacherIds] = useState(editor.type === "class" ? data.teachers.filter((teacher) => editor.item?.teacherIds.includes(teacher.id)).map((teacher) => teacher.id) : []);
  const [saving, startSaving] = useTransition();
  const isMajor = editor.type === "major";
  const isEdit = Boolean(editor.item);

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    startSaving(async () => {
      try {
        const result = isMajor
          ? await saveMajor({ id: editor.item?.id, name })
          : await saveClass({ id: editor.item?.id, name, majorId, teacherIds });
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
      <SheetHeader className="border-b px-5 py-5"><SheetTitle>{isMajor ? `${isEdit ? "Edit" : "Add"} major` : `${isEdit ? "Edit" : "Add"} class`}</SheetTitle><SheetDescription>{isMajor ? "Majors group related classes." : "Choose a major and assign one or more active homeroom teachers."}</SheetDescription></SheetHeader>
      <form onSubmit={submit} className="grid gap-5 px-5 py-5">
        <Label className="grid gap-1.5">Name<Input autoFocus name="name" value={name} onChange={(event) => setName(event.target.value)} required maxLength={120} /></Label>
        {!isMajor && <>
          <Label className="grid gap-1.5">Major<Select value={majorId} onValueChange={(value) => setMajorId(value ?? "")} itemToStringLabel={(value) => data.majors.find((major) => major.id === value)?.name ?? "Choose a major"}>
            <SelectTrigger aria-label="Major" className="h-10 w-full"><SelectValue placeholder="Choose a major" /></SelectTrigger><SelectContent>{data.majors.map((major) => <SelectItem key={major.id} value={major.id}>{major.name}</SelectItem>)}</SelectContent>
          </Select></Label>
          <fieldset className="grid gap-3">
            <legend className="text-sm font-medium">Homeroom teachers</legend>
            <p className="text-xs text-muted-foreground">Select at least one active teacher. Teachers may be assigned to multiple classes.</p>
            {data.teachers.length ? <div className="grid max-h-64 gap-1 overflow-y-auto rounded-lg border p-2">{data.teachers.map((teacher) => <Label key={teacher.id} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-md px-2 hover:bg-muted/60">
              <Checkbox checked={teacherIds.includes(teacher.id)} onCheckedChange={(checked) => setTeacherIds((current) => checked ? [...new Set([...current, teacher.id])] : current.filter((id) => id !== teacher.id))} />
              <span>{teacher.name}</span>
            </Label>)}</div> : <p className="rounded-lg border border-dashed p-3 text-sm text-muted-foreground">No active teachers are available.</p>}
          </fieldset>
        </>}
        <Button className="h-11" type="submit" disabled={saving || (!isMajor && (!data.majors.length || !teacherIds.length))}>{saving ? "Saving…" : isEdit ? "Save changes" : `Create ${isMajor ? "major" : "class"}`}</Button>
      </form>
      <SheetFooter className="border-t px-5 py-4 text-xs text-muted-foreground">Changes are restricted to administrators and recorded in the audit log.</SheetFooter>
    </SheetContent>
  </Sheet>;
}

function EmptyState({ icon, title, detail }: { icon: "major" | "class"; title: string; detail: string }) {
  const Icon = icon === "major" ? BookOpen : UsersRound;
  return <div className="grid justify-items-center gap-2 py-10 text-center"><span className="grid size-11 place-items-center rounded-full bg-muted"><Icon aria-hidden="true" className="size-5" /></span><p className="font-medium">{title}</p><p className="max-w-sm text-sm text-muted-foreground">{detail}</p></div>;
}
