"use client";
import { createContext, useContext, useMemo, type ReactNode } from "react";
import type { Lang } from "@/lib/fmt";
import type { DateCalendar } from "@/lib/dates";

type Ctx = { lang: Lang; dict: Record<string, string>; dateCalendar: DateCalendar };
const C = createContext<Ctx>({ lang: "fa", dict: {}, dateCalendar: "gregorian" });

export function LangProvider({
  lang, dict, dateCalendar = "gregorian", children,
}: { lang: Lang; dict: Record<string, string>; dateCalendar?: DateCalendar; children: ReactNode }) {
  const v = useMemo(() => ({ lang, dict, dateCalendar }), [lang, dict, dateCalendar]);
  return <C.Provider value={v}>{children}</C.Provider>;
}
export function useDateCalendar() {
  return useContext(C).dateCalendar;
}
export function useLang() {
  return useContext(C).lang;
}
export function useT() {
  const { dict } = useContext(C);
  return (k: string) => dict[k] ?? k;
}
