"use client";

import { Button } from "@/components/ui/button";

export default function ProfileError({ retry }: { error: unknown; retry: () => void }) {
  return <main className="mx-auto grid max-w-xl gap-3 px-4 py-8"><h1 className="text-xl font-semibold">Could not load your profile</h1><p className="text-sm text-muted-foreground">Please try again to load your account details.</p><Button className="justify-self-start" onClick={retry}>Try again</Button></main>;
}
