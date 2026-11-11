"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export default function AdminError({ retry }: { error: unknown; retry: () => void }) {
  return <Card><CardContent className="grid justify-items-start gap-3 py-6"><h2 className="font-semibold">Could not load the admin workspace</h2><p className="text-sm text-muted-foreground">Please try again. Your saved records have not changed.</p><Button onClick={retry}>Try again</Button></CardContent></Card>;
}
