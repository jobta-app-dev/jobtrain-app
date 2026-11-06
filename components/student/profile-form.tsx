"use client";

import { useActionState } from "react";
import type { ReactNode } from "react";
import { Save } from "lucide-react";
import { updateStudentProfile } from "@/app/profile/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { emptyActionState } from "@/lib/action-state";

export function StudentProfileForm({ name, email, children }: { name: string; email: string; children?: ReactNode }) {
  const [state, action, pending] = useActionState(updateStudentProfile, emptyActionState);
  return (
    <form action={action} className="grid gap-4">
      {state.message && <p className={state.ok ? "rounded-md bg-success/10 px-3 py-2 text-sm text-success" : "rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive"} role={state.ok ? "status" : "alert"}>{state.message}</p>}
      <div className="grid gap-3 md:grid-cols-2">
        <div className="grid gap-2"><Label htmlFor="profile-name">Full name</Label><Input className="h-9" autoComplete="name" defaultValue={name} id="profile-name" name="name" required /></div>
        <div className="grid gap-2"><Label htmlFor="profile-email">Email</Label><Input className="h-9" autoComplete="email" defaultValue={email} id="profile-email" name="email" required type="email" /></div>
      </div>
      {children}
      <Button className="h-11 justify-self-start md:h-[34px]" disabled={pending} type="submit"><Save aria-hidden="true" />{pending ? "Saving…" : "Save changes"}</Button>
    </form>
  );
}
