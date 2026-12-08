"use client";
import { useDateCalendar } from "./Lang";
import { formatDisplayDate } from "@/lib/dates";

export function DisplayDate({ value }: { value: string | null | undefined }) {
  const cal = useDateCalendar();
  if (!value) return <span className="text-[var(--app-mute)] opacity-50">—</span>;
  const s = String(value).slice(0, 10);
  return <span className="num" title={s}>{formatDisplayDate(s, cal)}</span>;
}