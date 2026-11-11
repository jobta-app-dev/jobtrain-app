import { LogOut } from "lucide-react";
import { signOut } from "@/app/profile/actions";
import { WorkspaceNav } from "@/components/workspace/workspace-nav";
import { ProfileForm } from "@/components/workspace/profile-form";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getReviewerContext, getReviewerRoster, type ReviewerRole } from "@/lib/reviewer-data";

export async function ReviewerProfile({ role }: { role: ReviewerRole }) {
  const [{ profile }, roster] = await Promise.all([getReviewerContext(role), getReviewerRoster(role)]);
  const initials = profile.name.split(/\s+/).map((part) => part[0]).slice(0, 2).join("").toUpperCase();
  return <>
    <WorkspaceNav role={role} current="profile" name={profile.name} />
    <main className="min-h-svh w-full px-3 pb-24 md:px-6 lg:ml-[248px] lg:w-[calc(100%-248px)] lg:pt-6 lg:pb-9">
      <div className="mx-auto grid w-full max-w-[1440px] content-start gap-4">
        <header><h1 className="text-xl font-semibold tracking-display md:text-[26px] lg:text-[30px]">Profile</h1><p className="mt-1 text-sm text-muted-foreground">Your account and placement details.</p></header>
        <Card><CardHeader className="flex flex-row items-center gap-4 space-y-0"><span aria-hidden="true" className="grid size-14 shrink-0 place-items-center rounded-full bg-muted text-base font-semibold">{initials}</span><div className="grid gap-1"><CardTitle className="text-base">{profile.name}</CardTitle><CardDescription>{role === "teacher" ? "Teacher" : "Workshop Mentor"}</CardDescription></div></CardHeader><CardContent className="grid gap-5">
          {role === "teacher" && <section aria-labelledby="assigned-classes"><h2 id="assigned-classes" className="mb-3 text-sm font-semibold">Assigned classes</h2><div className="grid gap-2 md:grid-cols-2">{roster.classes.map((group) => <div className="flex items-center justify-between gap-3 rounded-md border p-3" key={group.id}><strong className="text-sm">{group.name}</strong><span className="text-xs text-muted-foreground">{group.studentCount} students</span></div>)}</div>{!roster.classes.length && <p className="text-sm text-muted-foreground">No classes assigned yet.</p>}<p className="mt-2 text-xs text-muted-foreground">Class assignments are managed by admin.</p></section>}
          <ProfileForm name={profile.name} email={profile.email} />
        </CardContent></Card>
        <Card><CardHeader><CardTitle className="text-lg">Sign out</CardTitle><CardDescription>Log out of this account on this device.</CardDescription></CardHeader><CardContent><form action={signOut}><Button className="h-11 md:h-[34px]" type="submit" variant="outline"><LogOut aria-hidden="true" />Log out</Button></form></CardContent></Card>
      </div>
    </main>
  </>;
}
