import { notFound } from "next/navigation";
import { sql } from "drizzle-orm";
import { getSettings, getT, guard, q } from "@/lib/server";
import { options } from "@/lib/queries";
import { buildReport, type Filters, type FilterKey } from "@/lib/reports";
import { PageHeader } from "@/components/ui";
import DataTable from "@/components/DataTable";
import { today, yearStart } from "@/lib/fmt";

export const dynamic = "force-dynamic";

export default async function ReportPage({ params, searchParams }: { params: Promise<{ type: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  await guard("reports");
  const { t, lang } = await getT();
  const st = await getSettings();
  const type = (await params).type;
  const sp = await searchParams;
  const f: Filters = { from: sp.from, to: sp.to, product: sp.product, customer: sp.customer, supplier: sp.supplier, shipment: sp.shipment, status: sp.status, account: sp.account };
  const rep = await buildReport(type, f, t, lang);
  if (!rep) notFound();

  const sel = (name: FilterKey, label: string, opts: { value: string | number; label: string }[]) => (
    <div key={name}>
      <label className="label">{label}</label>
      <select name={name} defaultValue={sp[name] ?? ""} className="input min-w-36">
        <option value="">{t("common.all")}</option>
        {opts.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </div>
  );
  const accounts = rep.filters.includes("account") ? await q<{ code: string; name: string; name_en: string }>(sql`select code, name, name_en from accounts order by code`) : [];
  const ctl: Record<FilterKey, () => React.ReactNode | Promise<React.ReactNode>> = {
    from: () => <div key="from"><label className="label">{t("rep.from")}</label><input type="date" name="from" defaultValue={sp.from ?? yearStart()} className="input" /></div>,
    to: () => <div key="to"><label className="label">{t("rep.to")}</label><input type="date" name="to" defaultValue={sp.to ?? today()} className="input" /></div>,
    product: async () => sel("product", t("col.product"), await options("products")),
    customer: async () => sel("customer", type === "exports" ? t("exp.buyer") : t("col.customer"), await options("parties", type === "exports" ? "foreign_buyer" : "customer")),
    supplier: async () => sel("supplier", t("col.supplier"), await options("parties", type === "creditors" ? undefined : "supplier")),
    shipment: async () => sel("shipment", t("col.shipment"), await options("shipments")),
    status: () => sel("status", t("col.status"), [{ value: "active", label: t("st.active") }, { value: "cancelled", label: t("st.cancelled") }]),
    account: () => sel("account", t("acct.account"), accounts.map((a) => ({ value: a.code, label: lang === "en" ? a.name_en : a.name }))),
  };
  const controls = await Promise.all(rep.filters.map((k) => ctl[k]()));
  const summary = rep.filters.filter((k) => sp[k]).map((k) => `${k}: ${sp[k]}`).join(" · ");

  return (
    <div>
      <PageHeader title={rep.title} />
      <form method="get" className="card no-print mb-4 flex flex-wrap items-end gap-3 p-4">
        {controls}
        <button className="btn btn-primary">{t("rep.apply")}</button>
        <a href={`/reports/${type}`} className="btn">{t("rep.reset")}</a>
      </form>
      <div className="print-only mb-4 text-center">
        <div className="text-lg font-bold">{st.bizName}</div>
        <div className="text-base font-semibold">{rep.title}</div>
        <div className="text-xs">{summary} · {new Date().toISOString().slice(0, 10)}</div>
      </div>
      <DataTable exportName={type} title={rep.title} pageSize={25} columns={rep.columns} rows={rep.rows.map((r, i) => ({ id: i, ...r }))} />
    </div>
  );
}
