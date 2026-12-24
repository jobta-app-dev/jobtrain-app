"use client";

import Link from "next/link";
import { BookOpenCheck, GraduationCap } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition, type FormEvent } from "react";
import { AuthCard } from "@/components/auth/auth-card";
import { PasswordField } from "@/components/auth/password-field";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { createClient } from "@/lib/supabase/client";

type Option = { id: string; name: string };

export function RegistrationForm({
  role,
  classes,
  workshops,
}: {
  role: "student" | "teacher";
  classes: Option[];
  workshops: Option[];
}) {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const [selectedClass, setSelectedClass] = useState("");
  const [selectedWorkshop, setSelectedWorkshop] = useState("");
  const [selectedClasses, setSelectedClasses] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [pending, startTransition] = useTransition();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const name = String(form.get("name")).trim();
    const email = String(form.get("email")).trim().toLowerCase();
    const password = String(form.get("password"));
    const inviteCode = String(form.get("invite_code") ?? "").trim();

    if (!name || password.length < 8) {
      setError("Enter your name and a password with at least 8 characters.");
      return;
    }
    if (role === "student" && !selectedClass) {
      setError("Choose a class to continue.");
      return;
    }
    if (role === "teacher" && selectedClasses.length === 0) {
      setError("Choose at least one class.");
      return;
    }

    startTransition(async () => {
      try {
        if (role === "teacher") {
          const { data: validCode, error: inviteError } = await supabase.rpc("validate_teacher_invite", {
            p_code: inviteCode,
          });
          if (inviteError || !validCode) {
            setError("That invite code is invalid or has already been used.");
            return;
          }
        }

        const metadata = role === "student"
          ? { name, account_type: "student", class_id: selectedClass, workshop_id: selectedWorkshop || null }
          : { name, account_type: "teacher", class_ids: selectedClasses, invite_code: inviteCode };
        const { data, error: signUpError } = await supabase.auth.signUp({
          email,
          password,
          options: { data: metadata },
        });

        if (signUpError || !data.user) {
          setError(signUpError?.message ?? "Registration could not be completed.");
          return;
        }

        if (!data.session) {
          setNotice("Your account was created, but sign-in is not available yet. Contact the administrator.");
          return;
        }

        formElement.reset();
        setSelectedClass("");
        setSelectedWorkshop("");
        setSelectedClasses([]);
        router.replace(role === "teacher" ? "/pending-approval" : "/student/today");
        router.refresh();
      } catch {
        setError("Registration could not be completed. Check your connection and try again.");
      }
    });
  }

  const isTeacher = role === "teacher";

  return (
    <AuthCard
      title="Create your account"
      description={`${isTeacher ? "Teacher" : "Student"} registration · Step 2 of 2`}
    >
      <div className="mx-auto mb-4 flex w-fit items-center gap-1.5 rounded-full border px-2.5 py-[5px] text-xs font-semibold text-muted-foreground">{isTeacher ? <BookOpenCheck className="size-4" aria-hidden="true" /> : <GraduationCap className="size-4" aria-hidden="true" />}Role: {isTeacher ? "Teacher" : "Student"}</div>
      <form className="grid gap-3" onSubmit={handleSubmit}>
        {error && <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">{error}</p>}
        {notice && <p className="rounded-md bg-muted px-3 py-2 text-sm" role="status">{notice}</p>}
        <div className="grid gap-2">
          <Label htmlFor="register-name">Full name</Label>
          <Input id="register-name" name="name" autoComplete="name" required className="h-9" />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="register-email">Email</Label>
          <Input id="register-email" name="email" type="email" autoComplete="email" required className="h-9" />
        </div>
        <PasswordField id="register-password" name="password" label="Password" autoComplete="new-password" minLength={8} required />

        {isTeacher ? (
          <fieldset className="grid gap-2">
            <legend className="text-sm font-medium">Requested classes</legend>
            {classes.length ? classes.map((item) => (
              <label key={item.id} className="flex min-h-10 items-center gap-3 rounded-md border px-3 text-sm">
                <Checkbox
                  checked={selectedClasses.includes(item.id)}
                  onCheckedChange={(checked) => setSelectedClasses((current) =>
                    checked === true ? [...current, item.id] : current.filter((id) => id !== item.id),
                  )}
                />
                {item.name}
              </label>
            )) : <p className="text-sm text-muted-foreground">No classes are available yet.</p>}
            <div className="grid gap-2 pt-2">
              <Label htmlFor="invite-code">Invite code</Label>
              <Input id="invite-code" name="invite_code" autoComplete="off" required className="h-9 uppercase" />
            </div>
          </fieldset>
        ) : (
          <>
            <div className="grid gap-2">
              <Label>Class</Label>
            <Select
              value={selectedClass}
              onValueChange={(value) => setSelectedClass(value ?? "")}
              itemToStringLabel={(id) => classes.find((item) => item.id === id)?.name ?? ""}
            >
                <SelectTrigger aria-label="Class" className="h-9 w-full">
                  <SelectValue placeholder="Choose your class" />
                </SelectTrigger>
                <SelectContent>
                  {classes.map((item) => <SelectItem key={item.id} value={item.id}>{item.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label>Workshop <span className="font-normal text-muted-foreground">(optional)</span></Label>
            <Select
              value={selectedWorkshop}
              onValueChange={(value) => setSelectedWorkshop(value ?? "")}
              itemToStringLabel={(id) => workshops.find((item) => item.id === id)?.name ?? ""}
            >
                <SelectTrigger aria-label="Workshop" className="h-9 w-full">
                  <SelectValue placeholder="Choose a workshop" />
                </SelectTrigger>
                <SelectContent>
                  {workshops.map((item) => <SelectItem key={item.id} value={item.id}>{item.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </>
        )}

        {classes.length === 0 && <p className="text-sm text-muted-foreground">Ask an administrator to set up classes before registering.</p>}
        <div className="mt-1 flex gap-2.5">
          <Button className="h-11 flex-1" variant="outline" render={<Link href="/register" />} nativeButton={false}>Back</Button>
        <Button type="submit" size="lg" className="h-11 flex-1" disabled={pending || classes.length === 0}>
          {pending ? "Creating account…" : "Create account"}
        </Button>
        </div>
      </form>
      <p className="mt-5 text-center text-sm text-muted-foreground">
        Already have an account? <Link className="font-medium text-foreground underline underline-offset-4" href="/login">Log in</Link>
      </p>
    </AuthCard>
  );
}
