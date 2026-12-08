"use client";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition, type ReactNode } from "react";
import {
  ArrowLeftRight,
  Banknote,
  Boxes,
  HandCoins,
  Handshake,
  Minus,
  PackagePlus,
  Printer,
  Receipt,
  ShoppingCart,
  TrendingDown,
  TrendingUp,
  Users,
  Wallet,
  Warehouse,
  type LucideIcon,
} from "lucide-react";
import { useT } from "./Lang";
import { fmt } from "@/lib/fmt";
import { SolidIcon } from "./filled-icon";
import type { Res } from "@/lib/server";

export function BrandMark({ className = "h-9 w-9", onDark }: { className?: string; onDark?: boolean }) {
  return (
    <span className={`brand-mark inline-flex shrink-0 rounded-xl bg-white/10 p-0.5 ${onDark ? "brand-mark-on-dark" : "brand-mark-light"}`}>
      <Image
        src="/brand-emblem.png"
        alt=""
        width={160}
        height={160}
        className={`object-contain ${className}`}
        priority
      />
    </span>
  );
}

export function Ornament({ className = "" }: { className?: string }) {
  return (
    <div className={`flex items-center gap-2 ${className}`} aria-hidden>
      <span className="h-px w-8 bg-gradient-to-r from-transparent to-gold" />
      <span className="h-1.5 w-1.5 rotate-45 bg-gold" />
      <span className="h-px w-8 bg-gradient-to-l from-transparent to-gold" />
    </div>
  );
}

export function SectionTitle({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <h2 className={`dash-section-title !mb-3 ${className}`}>{children}</h2>;
}

export function PageSection({ title, children, className = "" }: { title?: string; children: ReactNode; className?: string }) {
  return (
    <section className={`dash-section ${className}`}>
      {title ? <SectionTitle>{title}</SectionTitle> : null}
      {children}
    </section>
  );
}

export function StatGrid({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`grid grid-cols-2 gap-3 lg:grid-cols-4 ${className}`}>{children}</div>;
}

export function EntityTile({
  href, title, subtitle, image, amount, amountTone = "ink",
}: {
  href: string;
  title: string;
  subtitle?: string;
  image?: string | null;
  amount: number;
  amountTone?: "teal" | "red" | "ink";
}) {
  const amt =
    amountTone === "red" ? "text-red-600" : amountTone === "teal" ? "text-teal" : "text-[var(--app-ink)]";
  const initial = title.slice(0, 1);
  return (
    <Link href={href} className="entity-tile flex items-center justify-between gap-3 rounded-xl border border-[var(--app-line)] bg-[var(--app-surface)] p-3 transition-all hover:border-sky-300 hover:bg-sky-50/80 hover:shadow-sm">
      <span className="flex min-w-0 items-center gap-2.5">
        {image
          ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={image} alt="" className="h-10 w-10 shrink-0 rounded-full border-2 border-sky-200 object-cover" />
          : <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-gradient-to-br from-sky-400 to-sky-700 text-sm font-bold text-white shadow-sm">{initial}</span>}
        <span className="min-w-0">
          <span className="block truncate text-sm font-medium text-[var(--app-ink)]">{title}</span>
          {subtitle ? <span className="block truncate text-[11px] text-[var(--app-mute)]">{subtitle}</span> : null}
        </span>
      </span>
      <span className={`num shrink-0 text-sm font-bold ${amt}`}>{amount.toLocaleString("en-US", { maximumFractionDigits: 2 })}</span>
    </Link>
  );
}

export function WelcomeHero({ name, dateLabel, children }: { name: string; dateLabel: string; children?: ReactNode }) {
  const t = useT();
  return (
    <div className="dash-welcome-card mb-5 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
      <div className="min-w-0">
        <p className="text-xs font-semibold tracking-wide text-sky-600">{dateLabel}</p>
        <h2 className="mt-1 text-xl font-bold text-[var(--app-ink)] md:text-2xl">{t("dash.welcome").replace("{name}", name)}</h2>
        <p className="mt-1 text-sm text-[var(--app-mute)]">{t("dash.welcomeSub")}</p>
      </div>
      {children ? <div className="flex flex-wrap gap-2">{children}</div> : null}
    </div>
  );
}

export function PageHeader({ title, sub, children }: { title: string; sub?: string; children?: ReactNode }) {
  return (
    <div className="page-head no-print flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0 flex-1">
        <p className="text-xl font-semibold tracking-tight text-[var(--app-ink)] md:text-2xl">{title}</p>
        {sub ? <p className="mt-1 text-sm text-[var(--app-mute)]">{sub}</p> : null}
        <span className="page-head-accent" aria-hidden />
      </div>
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </div>
  );
}

export function ReportPrintHeader({ biz, title, meta }: { biz?: string; title: string; meta?: string }) {
  return (
    <div className="print-only print-report-header">
      {biz ? <div className="print-biz">{biz}</div> : null}
      <div className="print-title">{title}</div>
      {meta ? <div className="print-meta">{meta}</div> : null}
    </div>
  );
}

export function Card({ title, children, className = "", right, glass }: { title?: string; children: ReactNode; className?: string; right?: ReactNode; accent?: "navy" | "teal" | "gold"; glass?: boolean }) {
  return (
    <section className={`card p-4 md:p-5 ${glass ? "card-glass" : ""} ${className}`}>
      {(title || right) && (
        <div className="mb-3 flex items-center justify-between gap-2">
          {title && <h2 className="text-sm font-semibold text-[var(--app-ink)]">{title}</h2>}
          {right}
        </div>
      )}
      {children}
    </section>
  );
}

export function Stat({ label, value, sub, tone = "navy", money = true, fill }: { label: string; value: number | string; sub?: string; tone?: "navy" | "teal" | "red" | "green" | "amber"; money?: boolean; fill?: "navy" | "teal" | "gold" | "green" | "red" | "sand" }) {
  const c = { navy: "text-navy", teal: "text-teal", red: "text-red-600", green: "text-emerald-700", amber: "text-amber-700" }[tone];
  return (
    <div className={`card stat p-4 ${fill ? `fill-${fill}` : ""}`}>
      <div className="text-xs text-mute">{label}</div>
      <div className={`mt-1 text-xl font-semibold md:text-[1.35rem] ${fill ? "text-navy" : c}`}>
        <span className="num">{typeof value === "number" ? fmt(value) : value}</span>
        {money && typeof value === "number" && <span className="ms-1 text-xs font-medium text-mute">AFN</span>}
      </div>
      {sub && <div className="mt-1 text-xs text-mute">{sub}</div>}
    </div>
  );
}

const ICON_SOLID: Record<string, string> = {
  navy: "bg-sky-500",
  teal: "bg-teal-500",
  gold: "bg-amber-500",
  sky: "bg-sky-500",
  green: "bg-emerald-500",
  red: "bg-rose-500",
  sand: "bg-slate-500",
  amber: "bg-orange-500",
};

export const DASH_STAT_ICONS = {
  sales: ShoppingCart,
  purchases: PackagePlus,
  items: Boxes,
  inventory: Warehouse,
  capital: Banknote,
  creditors: HandCoins,
  debtors: Users,
  profit: TrendingDown,
  cash: Wallet,
  exchangers: ArrowLeftRight,
  expenses: Receipt,
  partners: Handshake,
} as const;

export type DashStatIcon = keyof typeof DASH_STAT_ICONS;

export function DashStat({
  label,
  value,
  sub,
  money = true,
  icon,
  tone = "navy",
  trend,
}: {
  label: string;
  value: number | string;
  sub?: string;
  money?: boolean;
  icon: DashStatIcon;
  tone?: keyof typeof ICON_SOLID;
  trend?: number | null;
}) {
  const Icon = DASH_STAT_ICONS[icon];
  const trendCls = trend == null || trend === 0 ? "trend-flat" : trend > 0 ? "trend-up" : "trend-down";
  const TrendIcon = trend == null || trend === 0 ? Minus : trend > 0 ? TrendingUp : TrendingDown;
  return (
    <div className="dash-stat">
      <div className="flex items-start justify-between gap-2">
        <SolidIcon icon={Icon} className={ICON_SOLID[tone] ?? ICON_SOLID.navy} boxClass="dash-stat-icon rounded-lg" size={20} />
        {trend != null && (
          <span className={`flex items-center gap-0.5 text-xs font-medium ${trendCls}`}>
            <TrendIcon size={14} />
            <span className="num">{Math.abs(trend)}%</span>
          </span>
        )}
      </div>
      <div className="mt-3 text-xs font-medium text-[var(--app-mute)]">{label}</div>
      <div className="mt-0.5 text-xl font-semibold text-[var(--app-ink)] md:text-[1.35rem]">
        <span className="num">{typeof value === "number" ? fmt(value) : value}</span>
        {money && typeof value === "number" && <span className="ms-1 text-xs font-medium text-mute">AFN</span>}
      </div>
      {sub && <div className="mt-1 text-[11px] text-[var(--app-mute)]">{sub}</div>}
    </div>
  );
}

const GREEN = ["paid", "completed", "delivered", "active", "final", "received", "in_stock", "shipped_done", "arrived", "delivered_export"];
const AMBER = ["partial", "pending_ship", "in_transit", "shipped", "at_customs", "clearing", "preparing", "credit", "low"];
const RED = ["cancelled", "unpaid", "out", "out_of_stock"];

export function Badge({ value, label }: { value: string; label?: string }) {
  const t = useT();
  const cls = GREEN.includes(value) ? "bg-emerald-50 text-emerald-700" : AMBER.includes(value) ? "bg-amber-50 text-amber-700" : RED.includes(value) ? "bg-red-50 text-red-600" : "bg-sky-100 text-sky-800";
  return <span className={`badge ${cls}`}>{label ?? t("st." + value)}</span>;
}

export function Tabs({ items, active }: { items: { href: string; label: string; key: string }[]; active: string }) {
  return (
    <div className="no-print mb-4 flex gap-1 overflow-x-auto">
      {items.map((i) => (
        <Link key={i.key} href={i.href} className={`whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium ${active === i.key ? "bg-sky-100 text-sky-800 ring-1 ring-sky-200" : "text-[var(--app-mute)] hover:bg-sky-50 hover:text-sky-800"}`}>
          {i.label}
        </Link>
      ))}
    </div>
  );
}

export function KV({ items }: { items: { k: string; v: ReactNode }[] }) {
  return (
    <dl className="grid grid-cols-2 gap-x-4 gap-y-3 md:grid-cols-3">
      {items.map((i, n) => (
        <div key={n}>
          <dt className="text-xs text-mute">{i.k}</dt>
          <dd className="mt-0.5 text-sm font-medium text-ink">{i.v ?? "—"}</dd>
        </div>
      ))}
    </dl>
  );
}

export function PrintButton({ label }: { label?: string }) {
  const t = useT();
  return (
    <button className="btn no-print" onClick={() => window.print()}>
      <Printer size={16} /> {label ?? t("common.print")}
    </button>
  );
}

export function Empty({ text }: { text?: string }) {
  const t = useT();
  return <div className="py-10 text-center text-sm text-mute">{text ?? t("common.empty")}</div>;
}

export function Money({ v }: { v: number }) {
  return <span className="num">{fmt(v)}</span>;
}

export function errText(t: (k: string) => string, r: Extract<Res, { ok: false }>) {
  const base = t(r.error);
  return r.detail && r.error !== "err.generic" ? `${base} — ${r.detail}` : r.error === "err.generic" ? `${base}${r.detail ? `: ${r.detail}` : ""}` : base;
}

// Button that runs a server action with an argument (cancel / status changes etc.)
export function ActionButton({
  action, arg, label, confirm, danger, small = true, icon,
}: {
  action: (a: any) => Promise<Res<any>>; arg: unknown; label: string; confirm?: string; danger?: boolean; small?: boolean; icon?: ReactNode;
}) {
  const t = useT();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [err, setErr] = useState("");
  return (
    <span className="no-print inline-flex flex-col">
      <button
        disabled={pending}
        className={`btn ${small ? "btn-sm" : ""} ${danger ? "btn-danger" : ""}`}
        onClick={() => {
          if (confirm && !window.confirm(confirm)) return;
          setErr("");
          start(async () => {
            const r = await action(arg);
            if (!r.ok) setErr(errText(t, r));
            else router.refresh();
          });
        }}
      >
        {icon}
        {label}
      </button>
      {err && <span className="mt-1 max-w-56 text-xs text-red-600">{err}</span>}
    </span>
  );
}
