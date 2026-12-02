"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Languages } from "lucide-react";
import { loginAction, setupAction, setLangAction } from "@/actions/auth";
import { useLang, useT } from "@/components/Lang";
import type { Lang } from "@/lib/fmt";
import { LANG_CYCLE, LANG_LABEL } from "@/lib/lang";
import { BrandMark, errText } from "@/components/ui";

export default function LoginForm({ setup }: { setup: boolean }) {
  const t = useT();
  const lang = useLang();
  const router = useRouter();
  const [v, setV] = useState({ name: "", username: "", password: "", biz: "" });
  const [err, setErr] = useState("");
  const [pending, start] = useTransition();
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement>) => setV({ ...v, [k]: e.target.value });

  return (
    <div className="grid min-h-dvh md:grid-cols-2">
      <div className="heritage-panel hidden flex-col justify-center gap-8 p-12 text-white md:flex">
        <BrandMark className="h-20 w-auto max-w-[160px]" />
        <h2 className="max-w-sm text-2xl font-semibold leading-snug">{t("login.hero")}</h2>
      </div>
      <div className="flex items-center justify-center bg-[var(--app-bg)] px-4 py-8 md:px-10">
        <form
          className="card w-full max-w-md space-y-4 p-6 sm:p-8"
          onSubmit={(e) => {
            e.preventDefault();
            setErr("");
            start(async () => {
              const r = setup ? await setupAction(v) : await loginAction(v);
              if (!r.ok) return setErr(errText(t, r));
              router.push("/");
              router.refresh();
            });
          }}
        >
          <div className="flex items-center justify-between gap-3">
            <BrandMark className="h-10 w-10 md:hidden" />
            <button type="button" className="btn btn-sm" onClick={async () => { await setLangAction(LANG_CYCLE[lang as Lang]); router.refresh(); }}>
              <Languages size={14} /> {LANG_LABEL[lang as Lang]}
            </button>
          </div>
          <div>
            <h1 className="text-2xl font-semibold text-navy">{setup ? t("login.setupTitle") : t("login.title")}</h1>
            <p className="mt-1 text-sm text-mute">{setup ? t("login.setupSub") : t("login.sub")}</p>
          </div>
          {setup && (
            <>
              <div><label className="label">{t("login.biz")}</label><input className="input" value={v.biz} onChange={set("biz")} /></div>
              <div><label className="label">{t("login.fullName")}</label><input className="input" required value={v.name} onChange={set("name")} /></div>
            </>
          )}
          <div><label className="label">{t("login.username")}</label><input className="input" dir="ltr" required autoComplete="username" value={v.username} onChange={set("username")} /></div>
          <div><label className="label">{t("login.password")}</label><input className="input" dir="ltr" type="password" required autoComplete={setup ? "new-password" : "current-password"} value={v.password} onChange={set("password")} /></div>
          {err && <div className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-600">{err}</div>}
          <button className="btn btn-primary w-full" disabled={pending}>{pending ? "…" : setup ? t("login.create") : t("login.submit")}</button>
        </form>
      </div>
    </div>
  );
}
