"use client";
import Image from "next/image";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Languages, ShieldCheck } from "lucide-react";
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
    <div className="login-page relative min-h-dvh overflow-hidden">
      <div className="login-page-bg" aria-hidden />
      <div className="login-page-orb login-page-orb-a" aria-hidden />
      <div className="login-page-orb login-page-orb-b" aria-hidden />

      <div className="relative z-[1] flex min-h-dvh flex-col items-center justify-center gap-8 px-4 py-10 md:flex-row md:gap-12 md:px-8 lg:gap-16 lg:px-14">
        <div className="login-hero-panel flex max-w-md flex-col items-center text-center md:max-w-sm md:items-end md:text-end lg:max-w-md">
          <div className="login-hero-logo-wrap">
            <Image
              src="/login-hero.png"
              alt=""
              width={280}
              height={280}
              className="login-hero-logo h-auto w-44 sm:w-52 md:w-56 lg:w-64"
              priority
            />
          </div>
          <h2 className="mt-6 text-xl font-semibold leading-relaxed text-sky-900 md:text-2xl">{t("login.hero")}</h2>
          <p className="mt-2 flex items-center justify-center gap-2 text-sm text-sky-700/80 md:justify-end">
            <ShieldCheck size={16} className="shrink-0 text-sky-500" />
            TradeERP
          </p>
        </div>

        <form
          className="login-card w-full max-w-md space-y-4 p-6 sm:p-8"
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
            <BrandMark className="h-11 w-11 md:hidden" />
            <button
              type="button"
              className="btn btn-sm ms-auto border-sky-200 text-sky-800 hover:bg-sky-50"
              onClick={async () => {
                await setLangAction(LANG_CYCLE[lang as Lang]);
                router.refresh();
              }}
            >
              <Languages size={14} /> {LANG_LABEL[lang as Lang]}
            </button>
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-sky-950">{setup ? t("login.setupTitle") : t("login.title")}</h1>
            <p className="mt-1.5 text-sm text-slate-500">{setup ? t("login.setupSub") : t("login.sub")}</p>
          </div>
          {setup && (
            <>
              <div>
                <label className="label">{t("login.biz")}</label>
                <input className="input" value={v.biz} onChange={set("biz")} />
              </div>
              <div>
                <label className="label">{t("login.fullName")}</label>
                <input className="input" required value={v.name} onChange={set("name")} />
              </div>
            </>
          )}
          <div>
            <label className="label">{t("login.username")}</label>
            <input className="input" dir="ltr" required autoComplete="username" value={v.username} onChange={set("username")} />
          </div>
          <div>
            <label className="label">{t("login.password")}</label>
            <input
              className="input"
              dir="ltr"
              type="password"
              required
              autoComplete={setup ? "new-password" : "current-password"}
              value={v.password}
              onChange={set("password")}
            />
          </div>
          {err && <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-600">{err}</div>}
          <button className="btn btn-primary w-full !min-h-[2.75rem] text-base shadow-md shadow-sky-500/20" disabled={pending}>
            {pending ? "…" : setup ? t("login.create") : t("login.submit")}
          </button>
        </form>
      </div>
    </div>
  );
}