"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { BookOpenCheck, GraduationCap } from "lucide-react";
import { AuthCard } from "@/components/auth/auth-card";
import { Button } from "@/components/ui/button";

export function RoleChoice() {
  const [role, setRole] = useState<"student" | "teacher" | null>(null);
  const router = useRouter();
  return (
    <AuthCard title="Create your account" description="Choose the account type that fits your role.">
      <div className="grid gap-2.5" role="group" aria-label="Account type">
        {(["student", "teacher"] as const).map((item) => {
          const Icon = item === "student" ? GraduationCap : BookOpenCheck;
          return <Button key={item} type="button" variant="outline" aria-pressed={role === item} onClick={() => setRole(item)}
            className={`h-auto min-h-20 justify-start gap-3.5 rounded-lg p-4 text-left whitespace-normal ${role === item ? "border-2 border-primary bg-primary/[0.07]" : ""}`}>
            <Icon aria-hidden="true" className="size-[27px] shrink-0" />
            <span><strong className="block text-sm">I’m a {item}</strong><span className="mt-0.5 block text-xs font-normal text-muted-foreground">{item === "student" ? "Submit daily attendance and reports" : "Review your students’ work"}</span></span>
          </Button>;
        })}
      </div>
      <p className="my-3.5 text-xs text-muted-foreground">Workshop mentors and admins are added by the school admin.</p>
      <Button className="h-11 w-full" disabled={!role} onClick={() => role && router.push(`/register/${role}`)}>Continue</Button>
      <p className="mt-[18px] text-center text-[13px] text-muted-foreground">Already have an account? <Link className="inline-flex min-h-11 items-center px-1 font-semibold text-foreground hover:underline" href="/login">Log in</Link></p>
    </AuthCard>
  );
}
