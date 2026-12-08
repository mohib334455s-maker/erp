"use client";
import Link from "next/link";
import {
  LayoutDashboard, ShoppingCart, PackagePlus, Ship, ArrowLeftRight, Boxes, Warehouse, Users, Plane, Receipt,
  BookOpen, Handshake, BarChart3, Settings,
  type LucideIcon,
} from "lucide-react";
import { useT } from "./Lang";
import { MOD_SOLID, SolidIcon } from "./filled-icon";

const HUB: { mod: string; href: string; icon: LucideIcon }[] = [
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

export function DashboardHub({ allowed }: { allowed: string[] }) {
  const t = useT();
  const items = HUB.filter((h) => allowed.includes(h.mod));

  return (
    <section className="dash-hub mb-5">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="dash-section-title !mb-0">{t("dash.hubTitle")}</p>
          <p className="mt-1 text-sm text-[var(--app-mute)]">{t("dash.hubSub")}</p>
        </div>
        <p className="dash-vibe-chip">{t("dash.vibe")}</p>
      </div>
      <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 md:grid-cols-7 lg:gap-3">
        {items.map((h) => (
          <Link
            key={h.href}
            href={h.href}
            className="dash-hub-tile group flex flex-col items-center gap-2 rounded-xl border border-[var(--app-line)] bg-[var(--app-surface)] p-3 text-center transition hover:-translate-y-0.5 hover:border-sky-200 hover:shadow-md"
          >
            <SolidIcon icon={h.icon} className={MOD_SOLID[h.mod] ?? "bg-sky-500"} boxClass="h-11 w-11 rounded-xl transition group-hover:scale-105" size={20} />
            <span className="line-clamp-2 text-[11px] font-semibold leading-tight text-[var(--app-ink)]">{t("nav." + h.mod)}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}