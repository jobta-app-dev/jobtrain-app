"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition, type FormEvent } from "react";
import { AuthCard } from "@/components/auth/auth-card";
import { PasswordField } from "@/components/auth/password-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createClient } from "@/lib/supabase/client";
import { homeForProfile } from "@/lib/roles";

export function LoginForm() {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const email = String(form.get("email")).trim().toLowerCase();
    const password = String(form.get("password"));

    startTransition(async () => {
      try {
        const { data, error: signInError } = await supabase.auth.signInWithPassword({ email, password });

        if (signInError || !data.user) {
          setError("Email or password is incorrect.");
          return;
        }

        const { data: profile } = await supabase
          .from("profiles")
          .select("*")
          .eq("id", data.user.id)
          .maybeSingle();

        if (!profile || profile.deleted) {
          await supabase.auth.signOut();
          setError("This account no longer has access. Ask an administrator for help.");
          return;
        }

        if (profile.role !== "teacher" && profile.status !== "active") {
          await supabase.auth.signOut();
          setError("This account is not active. Ask an administrator for help.");
          return;
        }

        formElement.reset();
        router.replace(homeForProfile(profile));
        router.refresh();
      } catch {
        setError("Could not sign in. Check your connection and try again.");
      }
    });
  }

  return (
    <AuthCard title="Welcome back" description="Sign in to continue your training journey.">
      <form className="grid gap-3" onSubmit={handleSubmit}>
        {error && <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">{error}</p>}
        <div className="grid gap-2">
          <Label htmlFor="login-email">Email</Label>
          <Input
            id="login-email"
            name="email"
            type="email"
            autoComplete="username"
            required
            className="h-10"
          />
        </div>
        <PasswordField id="login-password" name="password" label="Password" autoComplete="current-password" required />
        <p className="text-xs text-muted-foreground">Forgot your password? Ask your admin.</p>
        <Button type="submit" size="lg" className="h-11 w-full" disabled={pending}>
          {pending ? "Signing in…" : "Log in"}
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-muted-foreground">
        No account? <Link className="font-medium text-foreground underline underline-offset-4" href="/register">Register</Link>
      </p>
    </AuthCard>
  );
}
