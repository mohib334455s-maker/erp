"use client";
import { createContext, useContext, useMemo, type ReactNode } from "react";
import type { Lang } from "@/lib/fmt";

type Ctx = { lang: Lang; dict: Record<string, string> };
const C = createContext<Ctx>({ lang: "fa", dict: {} });

export function LangProvider({ lang, dict, children }: { lang: Lang; dict: Record<string, string>; children: ReactNode }) {
  const v = useMemo(() => ({ lang, dict }), [lang, dict]);
  return <C.Provider value={v}>{children}</C.Provider>;
}
export function useLang() {
  return useContext(C).lang;
}
export function useT() {
  const { dict } = useContext(C);
  return (k: string) => dict[k] ?? k;
}
