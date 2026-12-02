"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useT } from "./Lang";
import { errText } from "./ui";
import { saveSplit } from "@/actions/finance";
import { today } from "@/lib/fmt";

type Item = { kind: string; partnerId: number | null; label: string; percent: number };

export default function SplitForm({ items }: { items: Item[] }) {
  const t = useT();
  const router = useRouter();
  const [rows, setRows] = useState(items.map((i) => ({ ...i, percent: String(i.percent) })));
  const [from, setFrom] = useState(today());
  const [err, setErr] = useState("");
  const [pending, start] = useTransition();
  const sum = rows.reduce((a, r) => a + (Number(r.percent) || 0), 0);
  const name = (r: { kind: string; label: string }) => (r.kind === "partner" ? r.label : t("split." + r.kind));
  return (
    <form className="space-y-3" onSubmit={(e) => {
      e.preventDefault(); setErr("");
      start(async () => {
        const r = await saveSplit({ effectiveFrom: from, items: rows });
        if (!r.ok) return setErr(errText(t, r));
        router.refresh();
      });
    }}>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {rows.map((r, i) => (
          <div key={i}>
            <label className="label">{name(r)} (%)</label>
            <input type="number" step="any" className="input" value={r.percent} onChange={(e) => setRows(rows.map((x, n) => (n === i ? { ...x, percent: e.target.value } : x)))} />
          </div>
        ))}
        <div><label className="label">{t("split.effective")}</label><input type="date" className="input" value={from} onChange={(e) => setFrom(e.target.value)} /></div>
      </div>
      <div className={`text-sm font-semibold ${Math.abs(sum - 100) < 0.001 ? "text-emerald-600" : "text-red-600"}`}>{t("col.total")}: <span className="num">{sum}%</span></div>
      {err && <div className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-600">{err}</div>}
      <button className="btn btn-primary" disabled={pending || Math.abs(sum - 100) > 0.001}>{t("split.save")}</button>
    </form>
  );
}
