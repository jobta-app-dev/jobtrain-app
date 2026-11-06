"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const statuses = [
  { value: "all", label: "All reports" },
  { value: "pending", label: "Pending" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
];

export function HistoryStatusFilter({ status }: { status: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return <div className="grid max-w-[260px] gap-1.5" aria-busy={pending}>
    <Label htmlFor="history-status">Filter by status</Label>
    <Select value={status} disabled={pending} itemToStringLabel={(value) => statuses.find((item) => item.value === value)?.label ?? ""}
      onValueChange={(value) => startTransition(() => router.push(value === "all" ? "/student/history" : `/student/history?status=${value}`))}>
      <SelectTrigger id="history-status" className="h-9 w-full"><SelectValue /></SelectTrigger>
      <SelectContent>{statuses.map((item) => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}</SelectContent>
    </Select>
  </div>;
}
