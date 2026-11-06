const SCHOOL_TIME_ZONE = "Asia/Jakarta";

export function schoolDate(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: SCHOOL_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const part = (type: string) => parts.find((item) => item.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

export function formatSchoolDate(date: string, options: Intl.DateTimeFormatOptions = { dateStyle: "full" }) {
  return new Intl.DateTimeFormat("en-ID", { ...options, timeZone: SCHOOL_TIME_ZONE })
    .format(new Date(`${date}T12:00:00+07:00`));
}

export function formatSchoolTimestamp(timestamp: string) {
  return new Intl.DateTimeFormat("en-ID", {
    timeZone: SCHOOL_TIME_ZONE,
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(timestamp));
}
