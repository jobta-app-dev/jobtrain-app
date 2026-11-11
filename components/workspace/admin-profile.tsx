import { LogOut } from "lucide-react";
import { signOut } from "@/app/profile/actions";
import { WorkspaceNav } from "@/components/workspace/workspace-nav";
import { ProfileForm } from "@/components/workspace/profile-form";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requireRole } from "@/lib/auth";

export async function AdminProfile() {
  const profile = await requireRole("admin");
  const initials = profile.name.split(/\s+/).map((part) => part[0]).slice(0, 2).join("").toUpperCase();
  return <>
    <WorkspaceNav role="admin" current="profile" name={profile.name} />
    <main className="min-h-svh w-full px-3 pb-24 md:px-6 lg:ml-[248px] lg:w-[calc(100%-248px)] lg:pt-6 lg:pb-9">
      <div className="mx-auto grid w-full max-w-[1440px] content-start gap-4">
        <header><h1 className="text-xl font-semibold tracking-display md:text-[26px] lg:text-[30px]">Profile</h1><p className="mt-1 text-sm text-muted-foreground">Your account details.</p></header>
        <Card><CardHeader className="flex flex-row items-center gap-4 space-y-0"><span aria-hidden="true" className="grid size-14 shrink-0 place-items-center rounded-full bg-muted text-base font-semibold">{initials}</span><div className="grid gap-1"><CardTitle className="text-base">{profile.name}</CardTitle><CardDescription>Admin</CardDescription></div></CardHeader><CardContent><ProfileForm name={profile.name} email={profile.email} /></CardContent></Card>
        <Card><CardHeader><CardTitle className="text-lg">Sign out</CardTitle><CardDescription>Log out of this account on this device.</CardDescription></CardHeader><CardContent><form action={signOut}><Button className="h-11 md:h-[34px]" type="submit" variant="outline"><LogOut aria-hidden="true" />Log out</Button></form></CardContent></Card>
      </div>
    </main>
  </>;
}
