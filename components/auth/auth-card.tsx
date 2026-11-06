import type { ReactNode } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from "@/components/ui/card";
import { Brand } from "@/components/workspace/brand";

export function AuthCard({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <main className="flex min-h-svh items-center justify-center bg-background px-4 py-8">
      <Card className="w-full max-w-[460px] gap-0 border border-border p-0 shadow-sm ring-0">
        <CardHeader className="items-center gap-0 px-6 pt-6 pb-[22px] text-center">
          <div className="mb-6 flex justify-center"><Brand /></div>
          <h1 className="mb-1.5 text-[26px] leading-[1.23] font-semibold tracking-display">{title}</h1>
          <CardDescription>{description}</CardDescription>
        </CardHeader>
        <CardContent className="px-6 pb-6">{children}</CardContent>
      </Card>
    </main>
  );
}
