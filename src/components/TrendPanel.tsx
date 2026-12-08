"use client";
import { useState } from "react";
import { useT } from "./Lang";
import { TrendChart } from "./Charts";

export function TrendPanel(props: {
  labels: string[];
  purchases: number[];
  sales: number[];
  profit: number[];
  legend: { p: string; s: string; f: string };
}) {
  const t = useT();
  const [tab, setTab] = useState<"6" | "12" | "y">("6");
  const tabs = [
    { k: "6" as const, label: t("dash.trend6") },
    { k: "12" as const, label: t("dash.trend12") },
    { k: "y" as const, label: t("dash.trendYear") },
  ];
  return (
    <div>
      <div className="mb-3 flex flex-wrap justify-end gap-1">
        {tabs.map((x) => (
          <button
            key={x.k}
            type="button"
            onClick={() => setTab(x.k)}
            className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
              tab === x.k ? "bg-gradient-to-r from-sky-600 to-sky-500 text-white shadow-sm" : "bg-[var(--app-soft)] text-[var(--app-mute)] hover:bg-sky-50 hover:text-sky-800"
            }`}
          >
            {x.label}
          </button>
        ))}
      </div>
      <TrendChart {...props} />
    </div>
  );
}