"use client";

import { useState, useTransition, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { KeyRound } from "lucide-react";
import { toast } from "sonner";
import { updateOwnPassword } from "@/app/reset-password/actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function ResetPassword({ available, invalid }: { available: boolean; invalid: boolean }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState("");

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const password = String(form.get("password") ?? "");
    const confirmation = String(form.get("confirmation") ?? "");
    if (password !== confirmation) { setMessage("The passwords do not match."); return; }
    startTransition(async () => {
      try {
        const result = await updateOwnPassword(password);
        if (!result.ok) { setMessage(result.message); toast.error(result.message); return; }
        toast.success(result.message);
        router.replace(result.home ?? "/login");
      } catch {
        setMessage("Could not confirm the password change. Try signing in with your new password before requesting another reset link.");
      }
    });
  };

  return <main className="grid min-h-svh place-items-center bg-muted/30 px-4 py-10"><Card className="w-full max-w-md">
    <CardHeader className="text-center"><span className="mx-auto mb-2 grid size-12 place-items-center rounded-xl bg-primary/10 text-primary"><KeyRound aria-hidden="true" /></span><CardTitle>{available ? "Set a new password" : "Reset link unavailable"}</CardTitle><CardDescription>{available ? "Choose a password to get back into your JobTrain Reporter account." : "This link is invalid, expired, or belongs to a deactivated account."}</CardDescription></CardHeader>
    <CardContent>{available ? <form onSubmit={submit} className="grid gap-4">
      <div className="grid gap-1.5"><Label htmlFor="password">New password</Label><Input id="password" name="password" type="password" minLength={8} maxLength={72} required autoComplete="new-password" /></div>
      <div className="grid gap-1.5"><Label htmlFor="confirmation">Confirm password</Label><Input id="confirmation" name="confirmation" type="password" minLength={8} maxLength={72} required autoComplete="new-password" /></div>
      {message && <p role="alert" className="text-sm text-destructive">{message}</p>}
      <Button className="h-11" type="submit" disabled={pending}>{pending ? "Saving…" : "Set new password"}</Button>
    </form> : <div className="grid gap-3"><p className="text-sm text-muted-foreground">Ask an admin to generate a fresh single-use link.</p><Button className="h-11" nativeButton={false} render={<Link href="/login" />}>Back to sign in</Button>{invalid && <p role="status" className="text-center text-xs text-muted-foreground">No password was changed.</p>}</div>}</CardContent>
  </Card></main>;
}
