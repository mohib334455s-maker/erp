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
import { MOD_SOLID, SolidIcon } from "./filled-icon";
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
  user, allowed, biz, children, preview, onVercel,
}: { user: { name: string; role: string }; allowed: string[]; biz: string; children: ReactNode; preview?: boolean; onVercel?: boolean }) {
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
  const headerMenu = () => {
    if (typeof window !== "undefined" && window.matchMedia("(min-width: 768px)").matches) toggle();
    else setSheet("more");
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
        className={`shell-side shell-side-flat fixed inset-y-0 start-0 z-30 hidden flex-col transition-[width] md:flex ${collapsed ? "w-[76px]" : "w-[17.5rem]"}`}
      >
        <div className={`side-brand flex flex-col gap-3 px-3 py-4 ${collapsed ? "items-center" : ""}`}>
          <div className={`flex w-full items-center gap-3 ${collapsed ? "justify-center" : ""}`}>
            <BrandMark className="h-11 w-11" />
            {!collapsed && (
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-semibold leading-tight text-[var(--app-ink)]">{biz || "TradeERP"}</div>
                <div className="mt-0.5 truncate text-[11px] text-[var(--app-mute)]">
                  {user.name} · {t("role." + user.role)}
                </div>
              </div>
            )}
          </div>
        </div>
        <nav className="side-nav relative z-[1] flex-1 space-y-0.5 overflow-y-auto px-2 pb-2">
          {items.map((n) => {
            const on = active(n.href);
            const solid = MOD_SOLID[n.mod] ?? MOD_SOLID.dashboard;
            return (
              <Link
                key={n.href}
                href={n.href}
                title={t("nav." + n.mod)}
                className={`side-link side-link-flat flex items-center gap-3 rounded-lg px-2 py-2 text-sm ${on ? "side-link-active-flat" : "text-[var(--app-mute)] hover:bg-sky-50/80 hover:text-[var(--app-ink)]"}`}
              >
                <SolidIcon icon={n.icon} className={`${solid} ${on ? "ring-2 ring-sky-200 ring-offset-1" : "opacity-90"}`} />
                {!collapsed && <span className="truncate font-medium">{t("nav." + n.mod)}</span>}
              </Link>
            );
          })}
        </nav>
        <button
          type="button"
          onClick={toggle}
          className="relative z-[1] m-2 flex items-center gap-3 rounded-lg border border-[var(--app-line)] bg-white px-3 py-2.5 text-xs text-[var(--app-mute)] hover:bg-sky-50"
        >
          <PanelRightClose size={18} className={`${collapsed ? "" : "rotate-180"} ${lang === "en" ? "scale-x-[-1]" : ""}`} />
          {!collapsed && t("nav.collapse")}
        </button>
      </aside>

      <header className={`shell-top flex h-14 items-center gap-2 px-4 md:h-16 md:gap-3 md:px-6 ${collapsed ? "md:ms-[76px]" : "md:ms-[17.5rem]"}`}>
        <button type="button" className="header-icon-btn header-icon-menu shrink-0" onClick={headerMenu} aria-label="menu">
          <Menu size={20} strokeWidth={2.25} />
        </button>
        <HeaderBar onSearchMobile={() => router.push("/reports")} />
        <button type="button" className="header-icon-btn header-icon-logout hidden shrink-0 sm:grid" onClick={logout} title={t("nav.logout")}>
          <LogOut size={18} strokeWidth={2} />
        </button>
      </header>

      <main className={`shell-main px-4 pb-28 pt-5 md:px-8 md:pb-10 md:pt-7 ${collapsed ? "md:ms-[76px]" : "md:ms-[17.5rem]"}`}>
        {preview && (
          <div className="no-print preview-banner mb-4 rounded-xl border border-amber-300/70 bg-gradient-to-r from-amber-50 to-white px-4 py-3 text-sm text-amber-950">
            <p className="text-center font-medium">{t("preview.banner")}</p>
            {onVercel && (
              <ol className="mx-auto mt-2 max-w-2xl list-decimal space-y-1 ps-5 text-xs leading-relaxed text-amber-900/90">
                <li>{t("preview.vercelStep1")}</li>
                <li>{t("preview.vercelStep2")}</li>
                <li>{t("preview.vercelStep3")}</li>
              </ol>
            )}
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
              {(sheet === "more" ? items.map((n) => ({ href: n.href, label: "nav." + n.mod, icon: n.icon, mod: n.mod })) : quick).map((n) => (
                <Link key={n.href} href={n.href} className="app-quick-tile flex flex-col items-center gap-2 rounded-xl border p-3 text-center text-xs font-medium">
                  <SolidIcon icon={n.icon} className={MOD_SOLID[n.mod] ?? MOD_SOLID.dashboard} boxClass="h-10 w-10 rounded-lg" />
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

function BItem({ n, active, label }: { n: { href: string; icon: LucideIcon; mod: string }; active: boolean; label: string }) {
  const solid = MOD_SOLID[n.mod] ?? MOD_SOLID.dashboard;
  return (
    <Link href={n.href} className={`flex flex-col items-center justify-center gap-1 px-1 py-2 text-[11px] ${active ? "font-semibold text-[var(--app-ink)]" : "text-[var(--app-mute)]"}`}>
      <SolidIcon icon={n.icon} className={solid} boxClass={`h-8 w-8 rounded-lg ${active ? "ring-2 ring-sky-200" : "opacity-85"}`} size={16} />
      <span className="max-w-full truncate">{label}</span>
    </Link>
  );
}