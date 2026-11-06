export function StatusBadge({ status }: { status: string }) {
  const color = status === "approved"
    ? "bg-success/10 text-success"
    : status === "rejected"
      ? "bg-destructive/10 text-destructive"
      : status === "pending"
        ? "bg-warn/10 text-warn"
        : "bg-muted text-muted-foreground";

  return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium capitalize ${color}`}>{status}</span>;
}
