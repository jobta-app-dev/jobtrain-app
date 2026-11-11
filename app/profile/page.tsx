import { LogOut } from "lucide-react";
import { redirect } from "next/navigation";
import { StudentNav } from "@/components/student/student-nav";
import { ReviewerProfile } from "@/components/workspace/reviewer-profile";
import { AdminProfile } from "@/components/workspace/admin-profile";
import { ProfileForm } from "@/components/workspace/profile-form";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { signOut } from "@/app/profile/actions";
import { getCurrentProfile } from "@/lib/auth";
import { formatSchoolDate } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";

export const instant = false;

export default async function ProfilePage() {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");

  if ((profile.role === "teacher" || profile.role === "mentor") && profile.status === "active") return <ReviewerProfile role={profile.role} />;
  if (profile.role === "admin" && profile.status === "active") return <AdminProfile />;

  if (profile.role !== "student") {
    return (
      <main className="mx-auto grid min-h-svh w-full max-w-xl content-center gap-5 px-4 py-8">
        <div><p className="text-sm text-muted-foreground">Profile</p><h1 className="text-2xl font-semibold tracking-display">{profile.name}</h1></div>
        <dl className="grid gap-3 rounded-lg border p-4 text-sm sm:grid-cols-[120px_1fr]">
          <dt className="text-muted-foreground">Email</dt><dd>{profile.email}</dd>
          <dt className="text-muted-foreground">Role</dt><dd className="capitalize">{profile.role}</dd>
          <dt className="text-muted-foreground">Status</dt><dd className="capitalize">{profile.status}</dd>
        </dl>
        <form action={signOut}><Button type="submit" variant="outline">Sign out</Button></form>
      </main>
    );
  }

  const supabase = await createClient();
  const [{ data: classRoom }, { data: workshop }, { data: period }, { data: staffRows }, { data: teacherAssignments }] = await Promise.all([
    profile.class_id ? supabase.from("classes").select("name, major_id").eq("id", profile.class_id).maybeSingle() : Promise.resolve({ data: null }),
    profile.workshop_id ? supabase.from("workshops").select("name, mentor_id").eq("id", profile.workshop_id).maybeSingle() : Promise.resolve({ data: null }),
    supabase.from("training_periods").select("name, start_date, end_date").eq("is_active", true).maybeSingle(),
    supabase.rpc("get_my_student_staff"),
    profile.class_id ? supabase.from("class_teachers").select("teacher_id").eq("class_id", profile.class_id) : Promise.resolve({ data: [] }),
  ]);
  const { data: major } = classRoom
    ? await supabase.from("majors").select("name").eq("id", classRoom.major_id).maybeSingle()
    : { data: null };
  const staff = new Map((staffRows ?? []).map((person) => [person.id, person.name]));
  const teacherNames = (teacherAssignments ?? []).map((assignment) => staff.get(assignment.teacher_id)).filter((name): name is string => Boolean(name));
  const mentorName = workshop?.mentor_id ? staff.get(workshop.mentor_id) : null;

  const initials = profile.name.split(/\s+/).map((part) => part[0]).slice(0, 2).join("").toUpperCase();

  return (
    <>
      <StudentNav current="profile" name={profile.name} />
      <main className="min-h-svh w-full px-3 pb-24 md:px-6 lg:ml-[248px] lg:w-[calc(100%-248px)] lg:pt-6 lg:pb-9">
        <div className="mx-auto grid w-full max-w-[1440px] content-start gap-4">
          <header>
            <h1 className="text-xl font-semibold leading-tight tracking-display md:text-[26px] lg:text-[30px]">Profile</h1>
            <p className="mt-1 text-sm text-muted-foreground">Your account and placement details.</p>
          </header>
          <Card>
            <CardHeader className="flex flex-row items-center gap-4 space-y-0">
              <span aria-hidden="true" className="grid size-14 shrink-0 place-items-center rounded-full bg-muted text-base font-semibold">{initials}</span>
              <div className="grid gap-1">
                <CardTitle className="text-base font-semibold">{profile.name}</CardTitle>
                <CardDescription>Student</CardDescription>
              </div>
            </CardHeader>
            <CardContent>
              <ProfileForm email={profile.email} name={profile.name}>
                <div className="grid gap-3 md:grid-cols-2">
                  <ProfileField label="Class" value={classRoom?.name ?? "Not assigned"} hint="Contact admin to change" />
                  <ProfileField label="Workshop" value={workshop?.name ?? "Not assigned"} hint="Contact admin to change" />
                  <ProfileField label="Class teacher(s)" value={teacherNames.length ? teacherNames.join(", ") : "Not assigned"} />
                  <ProfileField label="Mentor" value={mentorName ?? "Not assigned"} />
                  <ProfileField label="Major" value={major?.name ?? "Not assigned"} />
                  <ProfileField label="Training period" value={period ? `${period.name} (${formatSchoolDate(period.start_date, { dateStyle: "medium" })} – ${formatSchoolDate(period.end_date, { dateStyle: "medium" })})` : "No active period"} />
                </div>
              </ProfileForm>
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle className="text-lg font-semibold">Sign out</CardTitle><CardDescription>Log out of this account on this device.</CardDescription></CardHeader>
            <CardContent><form action={signOut}><Button className="h-11 md:h-[34px]" type="submit" variant="outline"><LogOut aria-hidden="true" />Log out</Button></form></CardContent>
          </Card>
        </div>
      </main>
    </>
  );
}

function ProfileField({ label, value, hint }: { label: string; value: string; hint?: string }) {
  const id = `profile-${label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
  return <div className="grid gap-1.5"><Label className="text-[13px] font-semibold" htmlFor={id}>{label}</Label><Input className="h-9 disabled:cursor-default disabled:opacity-100" disabled id={id} value={value} />{hint && <p className="text-xs text-muted-foreground">{hint}</p>}</div>;
}
