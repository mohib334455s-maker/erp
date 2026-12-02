"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import {
  LayoutDashboard, ShoppingCart, PackagePlus, Ship, ArrowLeftRight, Boxes, Warehouse, Users, Plane, Receipt,
  BookOpen, Handshake, BarChart3, Settings, Menu, LogOut, PanelRightClose, Plus, Ellipsis, X, Wallet,
  type LucideIcon,
} from "lucide-react";
import { useLang, useT } from "./Lang";
import { BrandMark } from "./ui";
import { HeaderBar } from "./HeaderBar";
import { logoutAction } from "@/actions/auth";

const NAV: { mod: string; href: string; icon: LucideIcon }[] = [
  { mod: "dashboard", href: "/", icon: LayoutDashboard },
  { mod: "sales", href: "/sales", icon: ShoppingCart },
  { mod: "purchases", href: "/purchases", icon: PackagePlus },
  { mod: "shipments", href: "/shipments", icon: Ship },
  { mod: "exchange", href: "/exchange", icon: ArrowLeftRight },
  { mod: "products", href: "/products", icon: Boxes },
  { mod: "warehouse", href: "/warehouse", icon: Warehouse },
  { mod: "parties", href: "/parties", icon: Users },
  { mod: "exports", href: "/exports", icon: Plane },
  { mod: "expenses", href: "/expenses", icon: Receipt },
  { mod: "accounting", href: "/accounting", icon: BookOpen },
  { mod: "partners", href: "/partners", icon: Handshake },
  { mod: "reports", href: "/reports", icon: BarChart3 },
  { mod: "settings", href: "/settings", icon: Settings },
];
const QUICK = [
  { mod: "sales", href: "/sales?add=1", label: "quick.sale", icon: ShoppingCart },
  { mod: "purchases", href: "/purchases?add=1", label: "quick.purchase", icon: PackagePlus },
  { mod: "parties", href: "/parties?pay=1", label: "quick.receipt", icon: Wallet },
  { mod: "expenses", href: "/expenses?new=1", label: "quick.expense", icon: Receipt },
  { mod: "exports", href: "/exports?add=1", label: "quick.export", icon: Plane },
];

export default function Shell({
  user, allowed, biz, children, preview,
}: { user: { name: string; role: string }; allowed: string[]; biz: string; children: ReactNode; preview?: boolean }) {
  const t = useT();
  const lang = useLang();
  const path = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [sheet, setSheet] = useState<null | "more" | "quick">(null);
  useEffect(() => {
    setCollapsed(localStorage.getItem("nav-collapsed") === "1");
  }, []);
  useEffect(() => setSheet(null), [path]);

  const items = NAV.filter((n) => allowed.includes(n.mod));
  const active = (href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(href + "/"));
  const toggle = () => {
    setCollapsed((c) => {
      localStorage.setItem("nav-collapsed", c ? "0" : "1");
      return !c;
    });
  };
  const logout = async () => {
    await logoutAction();
    router.push("/login");
    router.refresh();
  };
  const bottom = ["dashboard", "sales", "warehouse", "purchases"].map((m) => NAV.find((n) => n.mod === m)!).filter((n) => allowed.includes(n.mod));
  const quick = QUICK.filter((q) => allowed.includes(q.mod) && user.role !== "viewer");

  return (
    <div className="min-h-dvh">
      <aside
        className={`shell-side fixed inset-y-0 start-0 z-30 hidden flex-col text-white transition-[width] md:flex ${collapsed ? "w-[76px]" : "w-[17.5rem]"}`}
      >
        <div className={`side-brand flex flex-col gap-3 px-3 py-4 ${collapsed ? "items-center" : ""}`}>
          <div className={`flex w-full items-center gap-3 ${collapsed ? "justify-center" : ""}`}>
            <BrandMark onDark className="h-11 w-11" />
            {!collapsed && (
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-semibold leading-tight">{biz || "TradeERP"}</div>
                <div className="mt-0.5 truncate text-[11px] text-white/55">
                  {user.name} · {t("role." + user.role)}
                </div>
              </div>
            )}
          </div>
        </div>
        <nav className="side-nav relative z-[1] flex-1 space-y-0.5 overflow-y-auto px-2 pb-2">
          {items.map((n) => {
            const on = active(n.href);
            return (
              <Link
                key={n.href}
                href={n.href}
                title={t("nav." + n.mod)}
                className={`side-link flex items-center gap-3 rounded-xl px-2.5 py-2 text-sm transition-colors ${on ? "side-link-active" : "text-white/80 hover:bg-white/8 hover:text-white"}`}
              >
                <span className={`side-link-icon grid h-9 w-9 shrink-0 place-items-center rounded-lg ${on ? "bg-gold/25 text-gold-bright" : "bg-white/8 text-white/90"}`}>
                  <n.icon size={18} strokeWidth={1.75} />
                </span>
                {!collapsed && <span className="truncate font-medium">{t("nav." + n.mod)}</span>}
              </Link>
            );
          })}
        </nav>
        <button
          type="button"
          onClick={toggle}
          className="relative z-[1] m-2 flex items-center gap-3 rounded-xl border border-white/10 px-3 py-2.5 text-xs text-white/60 hover:bg-white/8"
        >
          <PanelRightClose size={18} className={`${collapsed ? "" : "rotate-180"} ${lang === "en" ? "scale-x-[-1]" : ""}`} />
          {!collapsed && t("nav.collapse")}
        </button>
      </aside>

      <header className={`shell-top flex h-14 items-center gap-3 px-4 md:h-[4.25rem] md:px-6 ${collapsed ? "md:ms-[76px]" : "md:ms-[17.5rem]"}`}>
        <button type="button" className="header-icon-btn shrink-0 md:hidden" onClick={toggle} aria-label="menu">
          <Menu size={20} />
        </button>
        <button type="button" className="header-icon-btn hidden shrink-0 md:grid" onClick={toggle} aria-label="menu">
          <Menu size={20} />
        </button>
        <HeaderBar />
        <button type="button" className="header-icon-btn hidden shrink-0 sm:grid" onClick={logout} title={t("nav.logout")}>
          <LogOut size={17} />
        </button>
      </header>

      <main className={`shell-main px-4 pb-28 pt-5 md:px-8 md:pb-10 md:pt-7 ${collapsed ? "md:ms-[76px]" : "md:ms-[17.5rem]"}`}>
        {preview && (
          <div className="no-print mb-4 rounded-xl border border-amber-500/40 bg-[color-mix(in_srgb,var(--app-surface)_88%,#b45309_12%)] px-4 py-2.5 text-center text-sm text-[var(--app-ink)]">
            {t("preview.banner")}
          </div>
        )}
        {children}
      </main>

      <nav className="shell-bottom fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 pb-[env(safe-area-inset-bottom)] md:hidden">
        {bottom.slice(0, 2).map((n) => <BItem key={n.href} n={n} active={active(n.href)} label={t("nav." + n.mod)} />)}
        <div className="relative flex items-center justify-center">
          <button onClick={() => setSheet("quick")} className="seal-btn -mt-7 grid h-14 w-14 place-items-center text-white" aria-label="add">
            <Plus size={26} />
          </button>
        </div>
        {bottom.slice(2, 3).map((n) => <BItem key={n.href} n={n} active={active(n.href)} label={t("nav." + n.mod)} />)}
        <button onClick={() => setSheet("more")} className="relative flex flex-col items-center justify-center gap-0.5 py-2.5 text-[11px] text-mute">
          <Ellipsis size={22} />{t("nav.more")}
        </button>
      </nav>

      {sheet && (
        <div className="no-print fixed inset-0 z-40 flex items-end bg-black/40 md:hidden" onClick={() => setSheet(null)}>
          <div className="app-sheet max-h-[80dvh] w-full overflow-y-auto rounded-t-2xl border-t p-5 pb-8" onClick={(e) => e.stopPropagation()}>
            <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-[var(--app-line)]" />
            <div className="mb-4 flex items-center justify-between">
              <h3 className="font-semibold text-[var(--app-ink)]">{sheet === "more" ? t("nav.more") : t("quick.title")}</h3>
              <button type="button" className="btn btn-sm" onClick={() => setSheet(null)}><X size={16} /></button>
            </div>
            <div className="grid grid-cols-3 gap-3">
              {(sheet === "more" ? items.map((n) => ({ href: n.href, label: "nav." + n.mod, icon: n.icon })) : quick).map((n) => (
                <Link key={n.href} href={n.href} className="app-quick-tile flex flex-col items-center gap-2 rounded-xl border p-3 text-center text-xs font-medium">
                  <span className="grid h-10 w-10 place-items-center rounded-lg bg-[var(--app-soft)] text-[var(--app-ink)]"><n.icon size={18} /></span>
                  {t(n.label)}
                </Link>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function BItem({ n, active, label }: { n: { href: string; icon: LucideIcon }; active: boolean; label: string }) {
  return (
    <Link href={n.href} className={`flex flex-col items-center justify-center gap-0.5 px-1 py-2 text-[11px] ${active ? "font-semibold text-[var(--app-ink)]" : "text-[var(--app-mute)]"}`}>
      <n.icon size={20} />
      <span className="max-w-full truncate">{label}</span>
    </Link>
  );
}