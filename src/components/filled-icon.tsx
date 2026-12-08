import type { LucideIcon } from "lucide-react";

/** کاشی حرفه‌ای: زمینه رنگی + آیکن خطی سفید (Lucide استاندارد) */
export function SolidIcon({
  icon: Icon,
  className = "bg-sky-500",
  size = 18,
  boxClass = "h-9 w-9 rounded-lg",
}: {
  icon: LucideIcon;
  className?: string;
  size?: number;
  boxClass?: string;
}) {
  return (
    <span className={`grid shrink-0 place-items-center text-white shadow-sm ${boxClass} ${className}`}>
      <Icon size={size} strokeWidth={2.15} aria-hidden />
    </span>
  );
}

export const MOD_SOLID: Record<string, string> = {
  dashboard: "bg-violet-600",
  sales: "bg-emerald-600",
  purchases: "bg-sky-600",
  shipments: "bg-indigo-600",
  exchange: "bg-amber-600",
  products: "bg-teal-600",
  warehouse: "bg-cyan-700",
  parties: "bg-rose-500",
  exports: "bg-blue-600",
  expenses: "bg-orange-600",
  accounting: "bg-lime-700",
  partners: "bg-fuchsia-600",
  reports: "bg-slate-600",
  settings: "bg-zinc-600",
};