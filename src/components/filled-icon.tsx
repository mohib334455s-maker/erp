import type { LucideIcon } from "lucide-react";

/** پس‌زمینهٔ یکدست و آیکن پر (filled) */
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
      <Icon size={size} fill="currentColor" strokeWidth={0} aria-hidden />
    </span>
  );
}

export const MOD_SOLID: Record<string, string> = {
  dashboard: "bg-violet-500",
  sales: "bg-emerald-500",
  purchases: "bg-sky-500",
  shipments: "bg-indigo-500",
  exchange: "bg-amber-500",
  products: "bg-teal-500",
  warehouse: "bg-cyan-600",
  parties: "bg-pink-500",
  exports: "bg-blue-500",
  expenses: "bg-orange-500",
  accounting: "bg-lime-600",
  partners: "bg-fuchsia-500",
  reports: "bg-slate-600",
  settings: "bg-gray-600",
};