"use client";

import { useActionState } from "react";
import type { ReactNode } from "react";
import { Save } from "lucide-react";
import { updateOwnProfile } from "@/app/profile/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { emptyActionState } from "@/lib/action-state";

export function ProfileForm({ name, email, children }: { name: string; email: string; children?: ReactNode }) {
  const [state, action, pending] = useActionState(async (...args: Parameters<typeof updateOwnProfile>) => {
    try { return await updateOwnProfile(...args); }
    catch { return { ok: false, message: "Could not confirm the save. Refresh to check your profile before trying again." }; }
  }, emptyActionState);
  return (
    <form action={action} className="grid gap-4">
      {state.message && <p className={state.ok ? "rounded-md bg-success/10 px-3 py-2 text-sm text-success" : "rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive"} role={state.ok ? "status" : "alert"}>{state.message}</p>}
      <div className="grid items-start gap-3 md:grid-cols-2">
        <div className="grid gap-2"><Label htmlFor="profile-name">Full name</Label><Input className="h-9" autoComplete="name" defaultValue={name} id="profile-name" name="name" required /></div>
        <div className="grid gap-2"><Label htmlFor="profile-email">Email</Label><Input className="h-9 bg-muted" aria-describedby="profile-email-help" autoComplete="email" value={email} id="profile-email" readOnly type="email" /><p className="text-xs text-muted-foreground" id="profile-email-help">Email is managed by your school.</p></div>
      </div>
      {children}
      <Button className="h-11 justify-self-start md:h-[34px]" disabled={pending} type="submit"><Save aria-hidden="true" />{pending ? "Saving…" : "Save changes"}</Button>
    </form>
  );
}
