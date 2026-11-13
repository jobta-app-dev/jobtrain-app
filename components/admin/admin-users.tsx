"use client";

import { useState, useTransition, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Clipboard, Plus, RotateCcw, Search, UserRound, UserRoundX } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatSchoolTimestamp } from "@/lib/dates";
import type { AdminUserRole } from "@/lib/admin-users-data";
import type { getAdminUsersData } from "@/lib/admin-users-data";

type UsersData = Awaited<ReturnType<typeof getAdminUsersData>>;
type UserRow = UsersData["rows"][number];

export function AdminUsers({ data, viewerId }: { data: UsersData; viewerId: string }) {
  const router = useRouter();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editing, setEditing] = useState<UserRow | null>(null);
  const [confirmUser, setConfirmUser] = useState<UserRow | null>(null);
  const [deactivating, startDeactivate] = useTransition();

  const deactivate = (deleted: boolean) => {
    if (!confirmUser) return;
    const target = confirmUser;
    startDeactivate(async () => {
      const result = await requestJson(`/api/admin/users/${target.id}`, "PATCH", { deleted });
      if (result.ok) { toast.success(deleted ? "User deactivated." : "User reactivated."); setConfirmUser(null); router.refresh(); }
      else toast.error(result.error);
    });
  };

  const query = new URLSearchParams();
  if (data.q) query.set("q", data.q);
  if (data.role !== "all") query.set("role", data.role);
  if (data.status !== "all") query.set("status", data.status);
  const pageHref = (page: number) => `/admin/users?${new URLSearchParams([...query.entries(), ["page", String(page)]]).toString()}`;
  const pageCount = Math.max(1, Math.ceil(data.total / data.pageSize));
  const openCreate = () => { setEditing(null); setSheetOpen(true); };
  const openEdit = (user: UserRow) => { setEditing(user); setSheetOpen(true); };

  return <>
    <header className="flex flex-wrap items-start justify-between gap-3">
      <div><h1 className="text-xl font-semibold tracking-display md:text-[26px] lg:text-[30px]">Users</h1><p className="mt-1 text-sm text-muted-foreground">Manage student, teacher, mentor, and admin accounts.</p></div>
      <Button className="h-11" onClick={openCreate}><Plus aria-hidden="true" />Add user</Button>
    </header>

    <Card className="min-w-0">
      <CardHeader className="pb-3"><CardTitle className="text-base">Directory</CardTitle></CardHeader>
      <CardContent className="grid min-w-0 gap-4">
        <form method="get" className="grid gap-2 sm:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_9rem_10rem_auto_auto] md:items-center">
          <div className="relative min-w-0"><Search aria-hidden="true" className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" /><Input className="h-10 pl-9" name="q" defaultValue={data.q} placeholder="Search name or email" aria-label="Search name or email" /></div>
          <QuerySelect name="role" label="All roles" value={data.role} options={[["student", "Student"], ["teacher", "Teacher"], ["mentor", "Workshop mentor"], ["admin", "Admin"]]} />
          <QuerySelect name="status" label="All statuses" value={data.status} options={[["active", "Active"], ["pending", "Pending"], ["rejected", "Rejected"], ["deactivated", "Deactivated"]]} />
          <Button variant="outline" className="h-10" type="submit">Filter</Button>
          {(data.q || data.role !== "all" || data.status !== "all") && <Button variant="ghost" nativeButton={false} render={<Link href="/admin/users" />} className="h-10">Clear</Button>}
        </form>

        {data.rows.length ? <>
          <div className="hidden md:block">
            <Table className="table-fixed [&_td]:whitespace-normal [&_td]:break-words [&_th]:whitespace-normal"><colgroup>{[16, 20, 12, 18, 10, 13, 11].map((width, index) => <col key={index} style={{ width: `${width}%` }} />)}</colgroup><TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Email</TableHead><TableHead>Role</TableHead><TableHead>Class / workshop</TableHead><TableHead>Status</TableHead><TableHead>Created</TableHead><TableHead className="text-right">Actions</TableHead></TableRow></TableHeader>
              <TableBody>{data.rows.map((user) => <TableRow key={user.id}>
                <TableCell className="font-medium">{user.name}</TableCell><TableCell className="break-all">{user.email}</TableCell><TableCell><Badge className="h-auto max-w-full whitespace-normal" variant="outline">{roleLabel(user.role)}</Badge></TableCell><TableCell>{user.placement}</TableCell><TableCell><StatusBadge user={user} /></TableCell><TableCell>{formatSchoolTimestamp(user.created_at)}</TableCell>
                <TableCell><UserActions user={user} viewerId={viewerId} onEdit={() => openEdit(user)} onDeactivate={() => setConfirmUser(user)} /></TableCell>
              </TableRow>)}</TableBody>
            </Table>
          </div>
          <ul className="grid gap-3 md:hidden">{data.rows.map((user) => <li key={user.id}><Card><CardContent className="grid gap-3 p-4">
            <div className="flex min-w-0 items-start justify-between gap-3"><div className="min-w-0"><p className="truncate font-semibold">{user.name}</p><p className="break-all text-sm text-muted-foreground">{user.email}</p></div><StatusBadge user={user} /></div>
            <div className="flex flex-wrap items-center gap-2"><Badge className="h-auto max-w-full whitespace-normal" variant="outline">{roleLabel(user.role)}</Badge><span className="text-sm text-muted-foreground">{user.placement}</span></div>
            <p className="text-xs text-muted-foreground">Created {formatSchoolTimestamp(user.created_at)}</p>
            <UserActions user={user} viewerId={viewerId} onEdit={() => openEdit(user)} onDeactivate={() => setConfirmUser(user)} />
          </CardContent></Card></li>)}</ul>
        </> : <div className="grid justify-items-center gap-2 py-12 text-center"><span className="grid size-11 place-items-center rounded-full bg-muted"><UserRoundX aria-hidden="true" className="size-5" /></span><p className="font-medium">No users found</p><p className="text-sm text-muted-foreground">Try another search or filter.</p></div>}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-3 text-sm text-muted-foreground">
          <span>Showing {data.total ? (data.page - 1) * data.pageSize + 1 : 0}–{Math.min(data.page * data.pageSize, data.total)} of {data.total} users</span>
          <div className="flex items-center gap-2"><Button aria-label="Previous page" variant="outline" size="icon" nativeButton={false} render={<Link href={pageHref(Math.max(1, data.page - 1))} />} disabled={data.page <= 1}><ArrowLeft aria-hidden="true" /></Button><span>Page {data.page} of {pageCount}</span><Button aria-label="Next page" variant="outline" size="icon" nativeButton={false} render={<Link href={pageHref(Math.min(pageCount, data.page + 1))} />} disabled={data.page >= pageCount}><ArrowRight aria-hidden="true" /></Button></div>
        </div>
      </CardContent>
    </Card>

    {sheetOpen && <UserSheet key={editing?.id ?? "new-user"} open onOpenChange={setSheetOpen} user={editing} data={data} />}
    <AlertDialog open={Boolean(confirmUser)} onOpenChange={(open) => { if (!open && !deactivating) setConfirmUser(null); }}>
      <AlertDialogContent><AlertDialogHeader><AlertDialogTitle>{confirmUser?.deleted ? "Reactivate this user?" : "Deactivate this user?"}</AlertDialogTitle><AlertDialogDescription>{confirmUser?.deleted ? "This restores app access. Existing records remain attached to the account." : `This blocks ${confirmUser?.name ?? "this user"} from app access. Their history and records will be kept.`}</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel disabled={deactivating}>Cancel</AlertDialogCancel><AlertDialogAction disabled={deactivating} variant={confirmUser?.deleted ? "default" : "destructive"} onClick={() => deactivate(!confirmUser?.deleted)}>{deactivating ? "Saving…" : confirmUser?.deleted ? "Reactivate" : "Deactivate user"}</AlertDialogAction></AlertDialogFooter></AlertDialogContent>
    </AlertDialog>
  </>;
}

function UserActions({ user, viewerId, onEdit, onDeactivate }: { user: UserRow; viewerId: string; onEdit: () => void; onDeactivate: () => void }) {
  if (user.id === viewerId) return <span className="text-xs text-muted-foreground">Use Profile to edit your account</span>;
  return <div className="flex flex-wrap justify-end gap-2"><Button variant="outline" className="h-9 w-9 shrink-0" aria-label={`Edit ${user.name}`} onClick={onEdit}><UserRound aria-hidden="true" /></Button><Button variant={user.deleted ? "outline" : "ghost"} className="h-9 w-9 shrink-0" aria-label={`${user.deleted ? "Reactivate" : "Deactivate"} ${user.name}`} title={user.deleted ? "Reactivate" : "Deactivate"} onClick={onDeactivate}>{user.deleted ? <RotateCcw aria-hidden="true" /> : <UserRoundX aria-hidden="true" />}</Button></div>;
}

function QuerySelect({ name, label, value, options }: { name: string; label: string; value: string; options: [string, string][] }) {
  const [selected, setSelected] = useState(value);
  return <><Select value={selected} onValueChange={(next) => setSelected(next ?? "all")} itemToStringLabel={(next) => next === "all" ? label : options.find(([option]) => option === next)?.[1] ?? label}><SelectTrigger aria-label={label} className="h-10 w-full"><SelectValue placeholder={label} /></SelectTrigger><SelectContent><SelectItem value="all">{label}</SelectItem>{options.map(([option, text]) => <SelectItem key={option} value={option}>{text}</SelectItem>)}</SelectContent></Select><input type="hidden" name={name} value={selected} /></>;
}

function UserSheet({ open, onOpenChange, user, data }: { open: boolean; onOpenChange: (open: boolean) => void; user: UserRow | null; data: UsersData }) {
  const router = useRouter();
  const [role, setRole] = useState<AdminUserRole>((user?.role ?? "student") as AdminUserRole);
  const [classId, setClassId] = useState(user?.class_id ?? "");
  const [workshopId, setWorkshopId] = useState(user?.workshop_id ?? "");
  const [resetLink, setResetLink] = useState("");
  const [saving, startSaving] = useTransition();
  const [resetting, startReset] = useTransition();

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const payload = user
      ? { name: String(form.get("name") ?? ""), email: String(form.get("email") ?? ""), ...(user.role === "student" ? { classId, workshopId } : {}) }
      : { name: String(form.get("name") ?? ""), email: String(form.get("email") ?? ""), password: String(form.get("password") ?? ""), role, classId, workshopId };
    startSaving(async () => {
      const result = await requestJson(user ? `/api/admin/users/${user.id}` : "/api/admin/users", user ? "PATCH" : "POST", payload);
      if (!result.ok) { toast.error(result.error); router.refresh(); return; }
      toast.success(user ? "User changes saved." : "User created.");
      setResetLink(""); onOpenChange(false); router.refresh();
    });
  };

  const generateReset = () => {
    if (!user) return;
    startReset(async () => {
      const result = await requestJson(`/api/admin/users/${user.id}/reset-link`, "POST", {});
      if (result.ok && result.link) { setResetLink(result.link); toast.success("Reset link generated. Copy it and send it to the user."); }
      else toast.error(result.error);
    });
  };

  const copyReset = async () => {
    try { await navigator.clipboard.writeText(resetLink); toast.success("Reset link copied."); }
    catch { toast.error("Could not copy the reset link. Select it and copy it manually."); }
  };

  return <Sheet open={open} onOpenChange={onOpenChange}>
    <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-lg">
      <SheetHeader className="border-b px-5 py-5"><SheetTitle>{user ? "Edit user" : "Add user"}</SheetTitle><SheetDescription>{user ? "Update the account details and student placement." : "Create an account with a temporary password. No email is sent."}</SheetDescription></SheetHeader>
      <form key={user?.id ?? "new-user"} onSubmit={submit} className="grid gap-4 px-5 py-5">
        <Field label="Name"><Input name="name" required maxLength={120} defaultValue={user?.name ?? ""} autoComplete="name" /></Field>
        <Field label="Email"><Input name="email" required type="email" maxLength={254} defaultValue={user?.email ?? ""} autoComplete="email" /></Field>
        {user ? <>
          <div className="flex flex-wrap items-center gap-2 text-sm"><span className="text-muted-foreground">Role</span><Badge className="h-auto max-w-full whitespace-normal" variant="outline">{roleLabel(user.role)}</Badge><StatusBadge user={user} /></div>
          {user.role === "student" ? <>
            <Field label="Class"><Select value={classId || "none"} onValueChange={(value) => setClassId(value === "none" ? "" : value ?? "")} itemToStringLabel={(value) => value === "none" ? "Choose a class" : data.classOptions.find((option) => option.id === value)?.name ?? "Choose a class"}><SelectTrigger className="h-10 w-full"><SelectValue placeholder="Choose a class" /></SelectTrigger><SelectContent><SelectItem value="none">Choose a class</SelectItem>{data.classOptions.map((option) => <SelectItem key={option.id} value={option.id}>{option.name}</SelectItem>)}</SelectContent></Select></Field>
            <Field label="Workshop (optional)"><Select value={workshopId || "none"} onValueChange={(value) => setWorkshopId(value === "none" ? "" : value ?? "")} itemToStringLabel={(value) => value === "none" ? "No workshop" : data.workshopOptions.find((option) => option.id === value)?.name ?? "No workshop"}><SelectTrigger className="h-10 w-full"><SelectValue placeholder="No workshop" /></SelectTrigger><SelectContent><SelectItem value="none">No workshop</SelectItem>{data.workshopOptions.map((option) => <SelectItem key={option.id} value={option.id}>{option.name}</SelectItem>)}</SelectContent></Select></Field>
          </> : <p className="rounded-lg bg-muted/50 p-3 text-sm text-muted-foreground">{user.role === "teacher" ? "Teacher class assignments are managed from Majors & Classes." : user.role === "mentor" ? "Mentor workshop assignment is managed from Workshops." : "Admin access is managed by the account role."}</p>}
          <Button type="submit" className="h-11" disabled={saving}>{saving ? "Saving…" : "Save changes"}</Button>
          <div className="grid gap-2 border-t pt-4"><Button type="button" variant="outline" className="h-11" onClick={generateReset} disabled={resetting || user.deleted}>{resetting ? "Generating…" : "Generate reset link"}</Button><p className="text-xs text-muted-foreground">The link expires after one hour and is not saved. Copy it and send it manually.</p>{resetLink && <div className="grid gap-2"><Label htmlFor="reset-link">Reset link</Label><Input id="reset-link" readOnly value={resetLink} className="h-auto min-h-10 break-all text-xs" /><Button type="button" variant="secondary" className="h-10" onClick={copyReset}><Clipboard aria-hidden="true" />Copy link</Button></div>}</div>
        </> : <>
          <Field label="Role"><Select value={role} onValueChange={(value) => { if (value && ["student", "teacher", "mentor", "admin"].includes(value)) { setRole(value as AdminUserRole); setClassId(""); setWorkshopId(""); } }} itemToStringLabel={(value) => ({ student: "Student", teacher: "Teacher", mentor: "Workshop mentor", admin: "Admin" })[value ?? ""] ?? "Choose a role"}><SelectTrigger className="h-10 w-full"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="student">Student</SelectItem><SelectItem value="teacher">Teacher</SelectItem><SelectItem value="mentor">Workshop mentor</SelectItem><SelectItem value="admin">Admin</SelectItem></SelectContent></Select></Field>
          {role === "student" && <>
            <Field label="Class"><Select value={classId || "none"} onValueChange={(value) => setClassId(value === "none" ? "" : value ?? "")} itemToStringLabel={(value) => value === "none" ? "Choose a class" : data.classOptions.find((option) => option.id === value)?.name ?? "Choose a class"}><SelectTrigger className="h-10 w-full"><SelectValue placeholder="Choose a class" /></SelectTrigger><SelectContent><SelectItem value="none">Choose a class</SelectItem>{data.classOptions.map((option) => <SelectItem key={option.id} value={option.id}>{option.name}</SelectItem>)}</SelectContent></Select></Field>
            <Field label="Workshop (optional)"><Select value={workshopId || "none"} onValueChange={(value) => setWorkshopId(value === "none" ? "" : value ?? "")} itemToStringLabel={(value) => value === "none" ? "No workshop" : data.workshopOptions.find((option) => option.id === value)?.name ?? "No workshop"}><SelectTrigger className="h-10 w-full"><SelectValue placeholder="No workshop" /></SelectTrigger><SelectContent><SelectItem value="none">No workshop</SelectItem>{data.workshopOptions.map((option) => <SelectItem key={option.id} value={option.id}>{option.name}</SelectItem>)}</SelectContent></Select></Field>
          </>}
          {role === "mentor" && <Field label="Workshop"><Select value={workshopId || "none"} onValueChange={(value) => setWorkshopId(value === "none" ? "" : value ?? "")} itemToStringLabel={(value) => value === "none" ? "Choose a workshop" : data.workshopOptions.find((option) => option.id === value)?.name ?? "Choose a workshop"}><SelectTrigger className="h-10 w-full"><SelectValue placeholder="Choose a workshop" /></SelectTrigger><SelectContent><SelectItem value="none">Choose a workshop</SelectItem>{data.workshopOptions.map((option) => <SelectItem key={option.id} value={option.id}>{option.name}</SelectItem>)}</SelectContent></Select></Field>}
          {role === "teacher" && <p className="rounded-lg bg-muted/50 p-3 text-sm text-muted-foreground">Assign this teacher to one or more classes from Majors & Classes after creating the account.</p>}
          <Field label="Temporary password"><Input name="password" type="password" required minLength={8} maxLength={72} autoComplete="new-password" /><p className="text-xs text-muted-foreground">Give the temporary password to the user, or generate a reset link after creating the account.</p></Field>
          <Button type="submit" className="h-11" disabled={saving}>{saving ? "Creating…" : "Create user"}</Button>
        </>}
      </form>
      <SheetFooter className="border-t px-5 py-4 text-xs text-muted-foreground">Account actions are recorded in the admin audit log.</SheetFooter>
    </SheetContent>
  </Sheet>;
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <Label className="grid cursor-pointer gap-1.5">{label}{children}</Label>;
}

function StatusBadge({ user }: { user: Pick<UserRow, "status" | "deleted"> }) {
  const label = user.deleted ? "Deactivated" : user.status.charAt(0).toUpperCase() + user.status.slice(1);
  return <Badge className="h-auto max-w-full whitespace-normal break-words" variant={user.deleted || user.status === "rejected" ? "destructive" : user.status === "pending" ? "secondary" : "outline"}>{label}</Badge>;
}

function roleLabel(role: string) {
  return role === "mentor" ? "Workshop mentor" : role.charAt(0).toUpperCase() + role.slice(1);
}

function requestJson(url: string, method: string, body: unknown): Promise<{ ok: boolean; error: string; link?: string }> {
  return fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
    .then(async (response) => {
      const result = await response.json().catch(() => ({}));
      return { ok: response.ok, error: typeof result.error === "string" ? result.error : "Request failed. Try again.", link: result.link };
    })
    .catch(() => ({ ok: false, error: "Could not reach the server. Try again." }));
}
