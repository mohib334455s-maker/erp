"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowDownUp, ChevronLeft, ChevronRight, Download, Printer, Search } from "lucide-react";
import { useLang, useT } from "./Lang";
import { ActionButton, Badge } from "./ui";
import { DisplayDate } from "./DisplayDate";
import { fmt } from "@/lib/fmt";

export type Col = {
  key: string;
  label: string;
  type?: "text" | "money" | "qty" | "date" | "badge" | "link" | "int" | "action" | "avatar" | "editLink";
  action?: (arg: any) => Promise<any>; // server action (type "action")
  confirm?: string;
  showKey?: string; // row key that must be truthy to show the action
  href?: string; // template: /sales/{id}
  sum?: boolean;
  hide?: boolean; // hide in mobile cards
};
export type FilterDef = { key: string; label: string; options: { value: string; label: string }[] };
type Row = Record<string, any>;

function cell(c: Col, r: Row, raw = false) {
  if (c.type === "action") {
    if (raw || !c.action || (c.showKey && !r[c.showKey])) return "";
    return <ActionButton action={c.action} arg={r.id} label={c.label} confirm={c.confirm} danger />;
  }
  const v = r[c.key];
  if (v === null || v === undefined || v === "") return raw ? "" : <span className="text-[var(--app-mute)] opacity-50">—</span>;
  switch (c.type) {
    case "money": return raw ? v : <span className="num">{fmt(v)}</span>;
    case "qty": return raw ? v : <span className="num">{fmt(v, 3)}</span>;
    case "int": return raw ? v : <span className="num">{v}</span>;
    case "date": return raw ? String(v).slice(0, 10) : <DisplayDate value={String(v)} />;
    case "badge": return raw ? v : <Badge value={String(v)} />;
    case "link": {
      if (raw) return v;
      const href = (c.href || "#").replace(/\{(\w+)\}/g, (_, k) => String(r[k] ?? ""));
      return <Link href={href} className="link-sky hover:underline">{String(v)}</Link>;
    }
    case "editLink": {
      if (raw) return c.label;
      const href = (c.href || "#").replace(/\{(\w+)\}/g, (_, k) => String(r[k] ?? ""));
      return (
        <Link href={href} className="btn btn-sm">
          {c.label}
        </Link>
      );
    }
    case "avatar": {
      if (raw) return "";
      const initial = String(r.name ?? r.customer ?? r.supplier ?? "·").slice(0, 1);
      return v
        ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={String(v)} alt="" className="h-9 w-9 rounded-full border-2 border-sky-200 object-cover" />
        : <span className="grid h-9 w-9 place-items-center rounded-full bg-gradient-to-br from-sky-400 to-sky-700 text-xs font-bold text-white">{initial}</span>;
    }
    default: return raw ? v : <span>{String(v)}</span>;
  }
}

export default function DataTable({
  columns, rows, filters = [], pageSize = 12, exportName = "export", title, bare = false, empty,
}: {
  columns: Col[]; rows: Row[]; filters?: FilterDef[]; pageSize?: number; exportName?: string; title?: string; bare?: boolean; empty?: string;
}) {
  const t = useT();
  const lang = useLang();
  const [qs, setQs] = useState("");
  const [fv, setFv] = useState<Record<string, string>>({});
  const [sort, setSort] = useState<{ key: string; dir: 1 | -1 } | null>(null);
  const [page, setPage] = useState(0);
  const [all, setAll] = useState(false);

  const filtered = useMemo(() => {
    const needle = qs.trim().toLowerCase();
    let out = rows.filter((r) => {
      for (const f of filters) if (fv[f.key] && String(r[f.key]) !== fv[f.key]) return false;
      if (!needle) return true;
      return columns.some((c) => String(r[c.key] ?? "").toLowerCase().includes(needle));
    });
    if (sort)
      out = [...out].sort((a, b) => {
        const x = a[sort.key], y = b[sort.key];
        if (typeof x === "number" && typeof y === "number") return (x - y) * sort.dir;
        return String(x ?? "").localeCompare(String(y ?? ""), lang) * sort.dir;
      });
    return out;
  }, [rows, qs, fv, sort, columns, filters, lang]);

  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const cur = Math.min(page, pages - 1);
  const view = all ? filtered : filtered.slice(cur * pageSize, cur * pageSize + pageSize);
  const sums = columns.filter((c) => c.sum).map((c) => ({ key: c.key, v: filtered.reduce((a, r) => a + Number(r[c.key] || 0), 0) }));

  useEffect(() => {
    const done = () => setAll(false);
    window.addEventListener("afterprint", done);
    return () => window.removeEventListener("afterprint", done);
  }, []);

  const CODE_KEYS = new Set(["doc_no", "code", "no", "lot_doc"]);
  const linkCol = columns.find((c) => CODE_KEYS.has(c.key) && c.type === "link" && c.href);
  const shown = columns.filter((c) => !CODE_KEYS.has(c.key) && !c.hide);
  const rowHref = (r: Row) => (linkCol?.href || "").replace(/\{(\w+)\}/g, (_, k) => String(r[k] ?? ""));
  const rowNo = (r: Row, n: number) => linkCol
    ? <Link href={rowHref(r)} className="num link-sky font-semibold hover:underline">{n}</Link>
    : <span className="num text-mute">{n}</span>;

  async function exportXlsx() {
    const X = await import("xlsx");
    const head = [t("col.n"), ...shown.map((c) => c.label)];
    const aoa = [head, ...filtered.map((r, i) => [i + 1, ...shown.map((c) => cell(c, r, true))])];
    if (sums.length) aoa.push([t("common.total"), ...shown.map((c) => (c.sum ? sums.find((s) => s.key === c.key)!.v : ""))]);
    const ws = X.utils.aoa_to_sheet(aoa);
    const wb = X.utils.book_new();
    if (lang !== "en") wb.Workbook = { Views: [{ RTL: true }] };
    X.utils.book_append_sheet(wb, ws, "Sheet1");
    X.writeFile(wb, `${exportName}-${new Date().toISOString().slice(0, 10)}.xlsx`);
  }
  function printAll() {
    setAll(true);
    setTimeout(() => window.print(), 120);
  }

  const titleCol = shown.find((c) => c.type !== "avatar" && c.type !== "badge" && c.type !== "action") ?? shown[0];
  const badgeCols = shown.filter((c) => c.type === "badge");
  const avatarCol = shown.find((c) => c.type === "avatar");
  const bodyCols = shown.filter((c) => c !== titleCol && c !== avatarCol && !c.hide && c.type !== "badge" && c.type !== "action" && c.type !== "editLink");
  const actionCols = shown.filter((c) => c.type === "action" || c.type === "editLink");
  const start = all ? 0 : cur * pageSize;

  return (
    <div>
      {!bare && (
        <div className="no-print mb-3 flex flex-wrap items-center gap-2">
          <div className="relative min-w-40 flex-1">
            <Search size={16} className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input className="input ps-9" placeholder={t("common.search")} value={qs} onChange={(e) => { setQs(e.target.value); setPage(0); }} />
          </div>
          {filters.map((f) => (
            <select key={f.key} className="input w-auto min-w-32" value={fv[f.key] || ""} onChange={(e) => { setFv({ ...fv, [f.key]: e.target.value }); setPage(0); }}>
              <option value="">{f.label}: {t("common.all")}</option>
              {f.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          ))}
          <button className="btn" onClick={exportXlsx} title="Excel"><Download size={16} /> <span className="hidden sm:inline">Excel</span></button>
          <button className="btn" onClick={printAll} title="PDF"><Printer size={16} /> <span className="hidden sm:inline">PDF / {t("common.print")}</span></button>
        </div>
      )}
      {title && (
        <div className="print-only print-report-header">
          <div className="print-title">{title}</div>
          <div className="print-meta">{new Date().toISOString().slice(0, 10)}</div>
        </div>
      )}

      {/* desktop table */}
      <div className="card report-table hidden overflow-x-auto md:block print:block">
        <table className="w-full border-collapse">
          <thead>
            <tr>
              <th className="th w-14">{t("col.n")}</th>
              {shown.map((c) => (
                <th key={c.key} className="th">
                  <button className="inline-flex items-center gap-1" onClick={() => setSort((s) => (s?.key === c.key ? { key: c.key, dir: (s.dir * -1) as 1 | -1 } : { key: c.key, dir: 1 }))}>
                    {c.label}
                    <ArrowDownUp size={11} className="no-print text-slate-400" />
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {view.map((r, i) => (
              <tr key={r.id ?? i} className="table-row-hover">
                <td className="td">{rowNo(r, start + i + 1)}</td>
                {shown.map((c) => <td key={c.key} className="td">{cell(c, r)}</td>)}
              </tr>
            ))}
            {!view.length && (
              <tr><td className="td py-10 text-center text-mute" colSpan={shown.length + 1}>{empty ?? t("common.empty")}</td></tr>
            )}
          </tbody>
          {sums.length > 0 && view.length > 0 && (
            <tfoot>
              <tr className="table-foot-row font-semibold">
                <td className="td">{t("common.total")}</td>
                {shown.map((c) => (
                  <td key={c.key} className="td">
                    {c.sum ? <span className="num">{fmt(sums.find((s) => s.key === c.key)!.v, c.type === "qty" ? 3 : 2)}</span> : ""}
                  </td>
                ))}
              </tr>
            </tfoot>
          )}
        </table>
      </div>

      {/* mobile cards */}
      <div className="space-y-2.5 md:hidden print:hidden">
        {view.map((r, i) => (
          <div key={r.id ?? i} className="card p-3.5">
            <div className="flex items-start justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                {linkCol
                  ? <Link href={rowHref(r)} className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-gradient-to-br from-sky-500 to-sky-700 text-xs font-bold text-white">{start + i + 1}</Link>
                  : <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-gradient-to-br from-sky-400 to-sky-600 text-xs font-bold text-white">{start + i + 1}</span>}
                {avatarCol && cell(avatarCol, r)}
                <div className="min-w-0 text-sm font-semibold text-[var(--app-ink)]">{titleCol ? cell(titleCol, r) : rowNo(r, start + i + 1)}</div>
              </div>
              <div className="flex flex-wrap justify-end gap-1">{badgeCols.map((c) => <span key={c.key}>{cell(c, r)}</span>)}</div>
            </div>
            <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1.5">
              {bodyCols.map((c) => (
                <div key={c.key} className="min-w-0">
                  <div className="text-[11px] text-mute">{c.label}</div>
                  <div className="truncate text-sm">{cell(c, r)}</div>
                </div>
              ))}
            </div>
            {actionCols.length > 0 && <div className="mt-2 flex gap-2">{actionCols.map((c) => <span key={c.key}>{cell(c, r)}</span>)}</div>}
          </div>
        ))}
        {!view.length && <div className="card py-10 text-center text-sm text-mute">{empty ?? t("common.empty")}</div>}
        {sums.length > 0 && view.length > 0 && (
          <div className="card table-foot-row flex flex-wrap gap-x-5 gap-y-1 p-3 text-sm font-semibold">
            {columns.filter((c) => c.sum).map((c) => (
              <span key={c.key}>{c.label}: <span className="num">{fmt(sums.find((s) => s.key === c.key)!.v, c.type === "qty" ? 3 : 2)}</span></span>
            ))}
          </div>
        )}
      </div>

      {!bare && pages > 1 && (
        <div className="no-print mt-3 flex items-center justify-between text-sm text-mute">
          <span>{filtered.length} {t("common.records")}</span>
          <div className="flex items-center gap-2">
            <button className="btn btn-sm" disabled={cur === 0} onClick={() => setPage(cur - 1)}>{lang !== "en" ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}</button>
            <span className="num">{cur + 1} / {pages}</span>
            <button className="btn btn-sm" disabled={cur >= pages - 1} onClick={() => setPage(cur + 1)}>{lang !== "en" ? <ChevronLeft size={14} /> : <ChevronRight size={14} />}</button>
          </div>
        </div>
      )}
    </div>
  );
}
