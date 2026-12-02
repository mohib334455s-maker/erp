import type { Lang } from "./fmt";

export const LANG_CYCLE: Record<Lang, Lang> = { fa: "ps", ps: "en", en: "fa" };
export const LANG_LABEL: Record<Lang, string> = { fa: "دری", ps: "پښتو", en: "English" };

export function dictIndex(lang: Lang): 0 | 1 | 2 {
  if (lang === "en") return 2;
  if (lang === "ps") return 1;
  return 0;
}

export function isRtl(lang: Lang) {
  return lang !== "en";
}