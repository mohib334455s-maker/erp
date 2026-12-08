"use client";
import { useRouter } from "next/navigation";
import { Bell, Moon, Search, Sun } from "lucide-react";
import { useEffect, useState } from "react";
import { useLang, useT } from "./Lang";
import { LANG_CYCLE, LANG_LABEL } from "@/lib/lang";
import { setLangAction } from "@/actions/auth";
import type { Lang } from "@/lib/fmt";

export function HeaderBar({ onSearchMobile }: { onSearchMobile?: () => void }) {
  const t = useT();
  const lang = useLang();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [dark, setDark] = useState(false);

  useEffect(() => {
    const d = localStorage.getItem("theme-dark") === "1";
    setDark(d);
    document.documentElement.classList.toggle("theme-dark", d);
  }, []);

  const toggleTheme = () => {
    setDark((d) => {
      const next = !d;
      localStorage.setItem("theme-dark", next ? "1" : "0");
      document.documentElement.classList.toggle("theme-dark", next);
      return next;
    });
  };

  const switchLang = async () => {
    await setLangAction(LANG_CYCLE[lang as Lang]);
    router.refresh();
  };

  const search = (e: React.FormEvent) => {
    e.preventDefault();
    const s = q.trim();
    if (s) router.push(`/reports`);
  };

  return (
    <div className="flex min-w-0 flex-1 items-center justify-between gap-2 md:gap-4">
      <form onSubmit={search} className="glass-search hidden min-w-0 flex-1 md:flex md:max-w-md">
        <Search size={18} className="shrink-0 text-sky-500" fill="currentColor" strokeWidth={0} />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t("common.search")}
          className="min-w-0 flex-1 bg-transparent text-sm text-[var(--app-ink)] outline-none placeholder:text-[var(--app-mute)]"
        />
      </form>
      <button
        type="button"
        className="header-icon-btn header-icon-search md:hidden"
        onClick={() => (onSearchMobile ? onSearchMobile() : router.push("/reports"))}
        aria-label={t("common.search")}
      >
        <Search size={18} fill="currentColor" strokeWidth={0} />
      </button>
      <div className="flex items-center gap-1.5 sm:gap-2">
        <button type="button" className="header-icon-btn header-icon-bell relative" aria-label="notifications">
          <Bell size={18} fill="currentColor" strokeWidth={0} />
          <span className="absolute end-1.5 top-1.5 h-2 w-2 rounded-full bg-red-500 ring-2 ring-white" />
        </button>
        <button type="button" className="header-icon-btn header-icon-theme" onClick={toggleTheme} aria-label="theme">
          {dark ? <Sun size={18} fill="currentColor" strokeWidth={0} /> : <Moon size={18} fill="currentColor" strokeWidth={0} />}
        </button>
        <button type="button" className="header-lang-btn" onClick={switchLang} title={LANG_LABEL[LANG_CYCLE[lang as Lang]]}>
          {LANG_LABEL[lang as Lang]}
        </button>
      </div>
    </div>
  );
}