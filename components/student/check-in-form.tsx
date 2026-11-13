"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { emptyActionState } from "@/lib/action-state";
import { checkInAction } from "@/app/student/actions";

export function CheckInForm() {
  const [state, action, pending] = useActionState(async (...args: Parameters<typeof checkInAction>) => {
    try { return await checkInAction(...args); }
    catch { return { ok: false, message: "Could not confirm check-in. Refresh to check your attendance before trying again." }; }
  }, emptyActionState);
  return (
    <form action={action} className="grid gap-3">
      {state.message && <p className={state.ok ? "text-sm text-success" : "text-sm text-destructive"} role={state.ok ? "status" : "alert"}>{state.message}</p>}
      <Button className="h-11 w-full" disabled={pending} size="lg" type="submit">
        {pending ? "Checking in…" : "Check in now"}
      </Button>
    </form>
  );
}
