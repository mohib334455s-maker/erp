"use client";
import { useRouter } from "next/navigation";
import { Bell, Moon, Search, Sun } from "lucide-react";
import { useEffect, useState } from "react";
import { useLang, useT } from "./Lang";
import { LANG_CYCLE, LANG_LABEL } from "@/lib/lang";
import { setLangAction } from "@/actions/auth";
import type { Lang } from "@/lib/fmt";

export function HeaderBar({ onMenu }: { onMenu?: () => void }) {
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
    <div className="flex flex-1 items-center justify-between gap-3 md:gap-6">
      <form onSubmit={search} className="glass-search hidden min-w-0 flex-1 md:flex md:max-w-md">
        <Search size={18} className="shrink-0 text-mute" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t("common.search")}
          className="min-w-0 flex-1 bg-transparent text-sm text-[var(--app-ink)] outline-none placeholder:text-[var(--app-mute)]"
        />
      </form>
      <button type="button" className="md:hidden rounded-lg p-2 text-[var(--app-ink)] hover:bg-[var(--app-soft)]" onClick={onMenu} aria-label="menu">
        <Search size={20} />
      </button>
      <div className="flex items-center gap-1.5 sm:gap-2">
        <button type="button" className="header-icon-btn relative" aria-label="notifications">
          <Bell size={18} />
          <span className="absolute end-1.5 top-1.5 h-2 w-2 rounded-full bg-red-500 ring-2 ring-white" />
        </button>
        <button type="button" className="header-icon-btn" onClick={toggleTheme} aria-label="theme">
          {dark ? <Sun size={18} /> : <Moon size={18} />}
        </button>
        <button type="button" className="header-lang-btn" onClick={switchLang} title={LANG_LABEL[LANG_CYCLE[lang as Lang]]}>
          {LANG_LABEL[lang as Lang]}
        </button>
      </div>
    </div>
  );
}