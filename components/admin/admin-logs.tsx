"use client";

import { Fragment, useState } from "react";
import Link from "next/link";
import { Download, Eye, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatSchoolTimestamp } from "@/lib/dates";
import type { getAdminLogsData } from "@/lib/admin-logs-data";

export function AdminLogs({ data }: { data: Awaited<ReturnType<typeof getAdminLogsData>> }) {
  const [expanded, setExpanded] = useState<string | null>(null);
  const { rows, total, pages, filters } = data;
  const params = new URLSearchParams({ q: filters.q, action: filters.action, entity: filters.entity, date: filters.date });
  const pageHref = (page: number) => `/admin/logs?${new URLSearchParams({ ...Object.fromEntries(params), page: String(page) })}`;
  return <>
    <header className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-xl font-semibold tracking-display md:text-[26px] lg:text-[30px]">Logs</h1><p className="mt-1 text-sm text-muted-foreground">A read-only record of account and review activity.</p></div><Button variant="outline" nativeButton={false} render={<a href={`/admin/logs/export?${params}`} />}><Download aria-hidden="true" />Export CSV</Button></header>
    <form key={params.toString()} action="/admin/logs" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[1fr_1fr_1fr_1fr_auto_auto]">
      <Input aria-label="Search user" name="q" placeholder="Search user" defaultValue={filters.q} maxLength={100} />
      <Select name="action" defaultValue={filters.action} itemToStringLabel={(value) => ({ "": "All actions", ".insert": "Created", ".update": "Updated", ".delete": "Deleted", override: "Status override", deactivate: "Deactivated", generate: "Generated link / invite", redeemed: "Redeemed invite" }[value] ?? value)}><SelectTrigger className="w-full" aria-label="Action type"><SelectValue placeholder="All actions" /></SelectTrigger><SelectContent>{[["", "All actions"], [".insert", "Created"], [".update", "Updated"], [".delete", "Deleted"], ["override", "Status override"], ["deactivate", "Deactivated"], ["generate", "Generated link / invite"], ["redeemed", "Redeemed invite"], ...(filters.action && ![".insert", ".update", ".delete", "override", "deactivate", "generate", "redeemed"].includes(filters.action) ? [[filters.action, filters.action]] : [])].map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent></Select>
      <Select name="entity" defaultValue={filters.entity} itemToStringLabel={(value) => value ? value.replaceAll("_", " ") : "All entities"}><SelectTrigger className="w-full" aria-label="Entity"><SelectValue placeholder="All entities" /></SelectTrigger><SelectContent><SelectItem value="">All entities</SelectItem>{[...new Set(["profiles", "attendance", "reports", "classes", "majors", "class_teachers", "workshops", "training_periods", "invite_codes", "report_attachments", "teacher_requested_classes", ...(filters.entity ? [filters.entity] : [])])].map((entity) => <SelectItem key={entity} value={entity}>{entity.replaceAll("_", " ")}</SelectItem>)}</SelectContent></Select>
      <Input type="date" aria-label="Date in school time" name="date" defaultValue={filters.date} />
      <Button type="submit">Apply</Button><Button variant="outline" nativeButton={false} render={<a href="/admin/logs" />}>Clear</Button>
    </form>
    <div className="min-w-0 rounded-lg border bg-card"><Table><TableHeader><TableRow><TableHead>Timestamp</TableHead><TableHead>Actor</TableHead><TableHead>Action</TableHead><TableHead>Target entity</TableHead><TableHead><span className="sr-only">Details</span></TableHead></TableRow></TableHeader><TableBody>
      {rows.map((row) => <Fragment key={row.id}><TableRow><TableCell className="whitespace-nowrap"><time dateTime={row.created_at}>{formatSchoolTimestamp(row.created_at)}</time></TableCell><TableCell><p>{row.actor?.name ?? "System / deleted account"}</p><p className="text-xs text-muted-foreground">{row.actor?.role ?? "System"}</p></TableCell><TableCell>{row.action.replaceAll("_", " ")}</TableCell><TableCell><p>{row.target_type}</p><p className="max-w-48 truncate text-xs text-muted-foreground" title={row.target_id ?? undefined}>{row.target_id ?? "—"}</p></TableCell><TableCell><Button size="sm" variant="outline" aria-expanded={expanded === row.id} aria-controls={`log-${row.id}`} onClick={() => setExpanded(expanded === row.id ? null : row.id)}>{expanded === row.id ? <X aria-hidden="true" /> : <Eye aria-hidden="true" />}{expanded === row.id ? "Hide details" : "View details"}</Button></TableCell></TableRow>
      {expanded === row.id && <TableRow id={`log-${row.id}`}><TableCell colSpan={5} className="bg-muted/40"><div className="grid max-w-full gap-4 md:grid-cols-2">{["before", "after"].map((field) => <div key={field} className="min-w-0"><h2 className="mb-2 font-semibold capitalize">{field}</h2><pre className="max-h-80 overflow-auto whitespace-pre-wrap break-all rounded-md border bg-background p-3 text-xs">{JSON.stringify(field === "before" ? row.before : row.after, null, 2) ?? "No value"}</pre></div>)}</div></TableCell></TableRow>}</Fragment>)}
      {!rows.length && <TableRow><TableCell colSpan={5} className="py-12 text-center text-muted-foreground">No activity matches these filters.</TableCell></TableRow>}
    </TableBody></Table></div>
    <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground"><p>Showing {total ? (filters.page - 1) * 25 + 1 : 0}–{Math.min(filters.page * 25, total)} of {total} entries</p><div className="flex items-center gap-3">{filters.page > 1 && <Link className="rounded-md border px-3 py-2" href={pageHref(filters.page - 1)}>Previous</Link>}<span>Page {filters.page} of {pages}</span>{filters.page < pages && <Link className="rounded-md border px-3 py-2" href={pageHref(filters.page + 1)}>Next</Link>}</div></div>
  </>;
}
