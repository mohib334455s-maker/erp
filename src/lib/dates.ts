export type DateCalendar = "gregorian" | "jalali";

export function normalizeCalendar(v?: string): DateCalendar {
  return v === "jalali" ? "jalali" : "gregorian";
}

export function formatDisplayDate(iso: string | Date, cal: DateCalendar = "gregorian"): string {
  const raw = typeof iso === "string" ? iso.slice(0, 10) : "";
  const d =
    typeof iso === "string"
      ? new Date(raw + "T12:00:00")
      : iso;
  if (Number.isNaN(d.getTime())) return raw || "—";
  if (cal === "jalali") {
    return new Intl.DateTimeFormat("fa-IR", { calendar: "persian", year: "numeric", month: "long", day: "numeric" }).format(d);
  }
  return new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

export function formatToday(cal: DateCalendar = "gregorian"): string {
  return formatDisplayDate(new Date(), cal);
}