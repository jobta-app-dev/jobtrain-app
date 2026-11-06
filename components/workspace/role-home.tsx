import Link from "next/link";
import { Button } from "@/components/ui/button";
import type { Profile } from "@/lib/roles";

export function RoleHome({ profile, title }: { profile: Profile; title: string }) {
  return (
    <main className="mx-auto flex min-h-svh w-full max-w-3xl flex-col px-4 py-8 sm:px-6">
      <header className="flex items-center justify-between border-b pb-4">
        <span className="font-semibold tracking-display">JobTrain Reporter</span>
        <Button render={<Link href="/profile" />} nativeButton={false} variant="outline">Profile</Button>
      </header>
      <section className="flex flex-1 flex-col justify-center gap-2 py-12">
        <p className="text-sm text-muted-foreground">{profile.name}</p>
        <h1 className="text-3xl font-semibold tracking-display">{title}</h1>
        <p className="text-muted-foreground">Your workspace is ready for the next implementation slice.</p>
      </section>
    </main>
  );
}
