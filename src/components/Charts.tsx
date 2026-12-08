"use client";
import { fmt } from "@/lib/fmt";

export function TrendChart({
  labels, purchases, sales, profit, legend,
}: { labels: string[]; purchases: number[]; sales: number[]; profit: number[]; legend: { p: string; s: string; f: string } }) {
  const W = 640, H = 240, PAD = 32;
  const all = [...purchases, ...sales, ...profit];
  const max = Math.max(1, ...all);
  const min = Math.min(0, ...all);
  const y = (v: number) => PAD + (H - PAD * 2) * (1 - (v - min) / (max - min || 1));
  const step = (W - PAD * 2) / Math.max(1, labels.length - 1);
  const line = (vals: number[]) => vals.map((v, i) => `${PAD + step * i},${y(v)}`).join(" ");
  const area = (vals: number[], baseY: number) => {
    const top = vals.map((v, i) => `${PAD + step * i},${y(v)}`).join(" ");
    const lastX = PAD + step * (vals.length - 1);
    return `${PAD},${baseY} ${top} ${lastX},${baseY}`;
  };
  const baseY = y(0);
  return (
    <div dir="ltr">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full">
        <defs>
          <linearGradient id="gradSales" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0ea5e9" stopOpacity="0.4" />
            <stop offset="100%" stopColor="#0ea5e9" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="gradPur" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0369a1" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#0369a1" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0, 0.5, 1].map((g) => {
          const v = min + (max - min) * g;
          return (
            <g key={g}>
              <line x1={PAD} x2={W - PAD} y1={y(v)} y2={y(v)} stroke="#bae6fd" strokeDasharray="3 4" opacity="0.9" />
              <text x={4} y={y(v) + 3} fontSize="9" fill="#64748b">{fmt(v, 0)}</text>
            </g>
          );
        })}
        <polygon points={area(purchases, baseY)} fill="url(#gradPur)" />
        <polygon points={area(sales, baseY)} fill="url(#gradSales)" />
        <polyline points={line(purchases)} fill="none" stroke="#0369a1" strokeWidth="2.25" strokeLinecap="round" />
        <polyline points={line(sales)} fill="none" stroke="#0ea5e9" strokeWidth="2.25" strokeLinecap="round" />
        <polyline points={line(profit)} fill="none" stroke="#7dd3fc" strokeWidth="2" strokeDasharray="4 3" strokeLinecap="round" />
        {labels.map((l, i) => (
          <text key={l + i} x={PAD + step * i} y={H - 8} fontSize="10" textAnchor="middle" fill="#64748b">{l}</text>
        ))}
      </svg>
      <div className="mt-2 flex flex-wrap justify-center gap-4 text-xs text-mute" dir="auto">
        <span><i className="me-1 inline-block h-2.5 w-8 rounded-full bg-gradient-to-r from-sky-200 to-sky-600" />{legend.p}</span>
        <span><i className="me-1 inline-block h-2.5 w-8 rounded-full bg-gradient-to-r from-sky-300 to-sky-400" />{legend.s}</span>
        <span><i className="me-1 inline-block h-2.5 w-2.5 rounded-full bg-sky-300" />{legend.f}</span>
      </div>
    </div>
  );
}