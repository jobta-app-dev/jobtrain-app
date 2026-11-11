export type ReviewKind = "attendance" | "report";
export type ReviewStatus = "pending" | "approved" | "rejected";
export type SearchParams = Record<string, string | string[] | undefined>;
export type QueueFilters = { type: ReviewKind | "all"; status: ReviewStatus | "all"; q: string; date: string; page: number; item: string };

export function isUuid(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

export function parseReviewKey(value: unknown) {
  if (typeof value !== "string") return null;
  const parts = value.split(":");
  const [kind, id] = parts;
  return parts.length === 2 && (kind === "attendance" || kind === "report") && id && isUuid(id) ? { kind, id } as const : null;
}

export function parseQueueFilters(params: SearchParams): QueueFilters {
  const value = (key: string) => typeof params[key] === "string" ? params[key] as string : "";
  const type = value("type");
  const status = value("status");
  const date = value("date");
  const validDate = /^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(Date.parse(`${date}T00:00:00Z`)) && new Date(`${date}T00:00:00Z`).toISOString().slice(0, 10) === date;
  const page = Number(value("page") || 1);
  return {
    type: type === "attendance" || type === "report" ? type : "all",
    status: status === "all" || status === "approved" || status === "rejected" ? status : "pending",
    q: value("q").trim().slice(0, 100), date: validDate ? date : "",
    page: Number.isSafeInteger(page) && page > 0 ? Math.min(page, 10000) : 1,
    item: parseReviewKey(value("item")) ? value("item") : "",
  };
}

export function queueHref(filters: QueueFilters, changes: Partial<QueueFilters> = {}, role: "teacher" | "mentor" = "teacher") {
  const values = { ...filters, ...changes };
  const params = new URLSearchParams();
  if (values.type !== "all") params.set("type", values.type);
  params.set("status", values.status);
  if (values.q) params.set("q", values.q);
  if (role === "teacher" && values.date) params.set("date", values.date);
  if (values.page > 1) params.set("page", String(values.page));
  if (values.item) params.set("item", values.item);
  return `/${role}/queue?${params}`;
}

export function reviewKey(kind: ReviewKind, id: string) { return `${kind}:${id}`; }
