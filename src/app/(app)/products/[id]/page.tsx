import { notFound } from "next/navigation";
import { sql } from "drizzle-orm";
import { getT, guard, q } from "@/lib/server";
import { Card, KV, PageHeader, Badge, Stat } from "@/components/ui";
import DataTable from "@/components/DataTable";
import { FormModal } from "@/components/Forms";
import { saveProduct } from "@/actions/catalog";
import { productFields } from "../page";
import { fmt } from "@/lib/fmt";

export const dynamic = "force-dynamic";

export default async function ProductDetail({ params }: { params: Promise<{ id: string }> }) {
  const { write } = await guard("products");
  const { t } = await getT();
  const id = Number((await params).id);
  const [p] = await q(sql`select p.*, p.min_stock::float8 min_stock_n, c.name category from products p left join categories c on c.id=p.category_id where p.id=${id}`);
  if (!p) notFound();
  const lots = await q(sql`
    select i.id, pu.id purchase_id, pu.doc_no, pu.date, pa.name supplier, sh.no shipment, i.qty, i.remaining_qty rem,
      i.unit_price_foreign price, pu.currency, pu.rate, i.freight_afn / nullif(i.qty,0) freight_unit, i.unit_cost cost,
      case when pu.status='cancelled' then 'cancelled' when i.received then 'received' else 'in_transit' end state
    from purchase_items i join purchases pu on pu.id=i.purchase_id join parties pa on pa.id=pu.supplier_id
    join shipments sh on sh.id=pu.shipment_id where i.product_id=${id} order by pu.date desc, i.id desc`);
  const sold = await q(sql`
    select * from (
      select s.id, 'sales' kind, s.doc_no, s.date, coalesce(c.name,'—') party, si.qty, si.unit_price price, 'AFN' currency, si.cogs,
        (si.line_total * case when s.subtotal > 0 then s.total / s.subtotal else 1 end - si.cogs) profit
      from sale_items si
      join sales s on s.id=si.sale_id left join parties c on c.id=s.customer_id where si.product_id=${id} and s.status='active'
      union all
      select e.id, 'exports', e.doc_no, e.date, b.name, x.qty, x.unit_price_foreign, e.currency, x.cogs, x.line_foreign*e.rate - x.cogs
      from export_items x join export_orders e on e.id=x.export_id join parties b on b.id=e.buyer_id where x.product_id=${id} and e.status='active'
    ) z order by date desc, doc_no desc limit 100`);
  const fr = await q(sql`select id, rate, unit, weight_kg, other_cost, effective_from from freight_rates where product_id=${id} order by effective_from desc, id desc`);
  const live = lots.filter((l) => l.state === "received");
  const qty = live.reduce((a, l) => a + l.rem, 0);
  const value = live.reduce((a, l) => a + l.rem * l.cost, 0);
  const active = lots.filter((l) => l.state !== "cancelled");
  const allQty = active.reduce((a, l) => a + l.qty, 0);
  const allAvg = allQty ? active.reduce((a, l) => a + l.qty * l.cost, 0) / allQty : 0;
  const fields = await productFields(t);
  const def: Record<string, any> = {
    ...p, minStock: p.min_stock_n, categoryId: p.category_id ?? "",
    barcode: p.barcode ?? "", sellPrice: p.sell_price ?? 0,
  };

  return (
    <div>
      <PageHeader title={p.name} sub={t("unit." + p.unit)}>
        {write && (
          <FormModal variant="plain" label={t("common.edit")} fields={fields.map((f) => ({ ...f, def: f.name === "image" ? p.image ?? "" : def[f.name] ?? "" }))}
            action={saveProduct} extra={{ id, active: true }} resetOnSuccess={false} />
        )}
      </PageHeader>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label={t("col.stock")} value={fmt(qty, 3)} money={false} sub={t("unit." + p.unit)} />
        <Stat label={t("col.value")} value={value} />
        <Stat label={t("prod.avgStockCost")} value={qty ? value / qty : 0} tone="teal" />
        <Stat label={t("prod.avgCost")} value={allAvg} />
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <KV items={[
            { k: t("prod.category"), v: p.category }, { k: t("prod.unit"), v: t("unit." + p.unit) }, { k: t("prod.minStock"), v: <span className="num">{fmt(p.min_stock_n, 3)}</span> },
            { k: t("prod.description"), v: p.description },
          ]} />
        </Card>
        <Card>{p.image ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={p.image} alt="" className="mx-auto max-h-40 rounded-xl object-contain" /> : <div className="py-8 text-center text-sm text-mute">—</div>}</Card>
      </div>

      <h2 className="mb-2 mt-6 text-base font-bold text-navy">{t("prod.lots")}</h2>
      <p className="mb-2 text-xs text-mute">{t("prod.lotsHint")}</p>
      <DataTable exportName="lots" pageSize={8} columns={[
        { key: "doc_no", label: t("col.doc"), type: "link", href: "/purchases/{purchase_id}" },
        { key: "date", label: t("col.date"), type: "date" },
        { key: "supplier", label: t("col.supplier"), hide: true },
        { key: "shipment", label: t("col.shipment"), hide: true },
        { key: "qty", label: t("col.qty"), type: "qty" },
        { key: "rem", label: t("col.remaining"), type: "qty" },
        { key: "price", label: t("pur.unitPrice"), type: "money" },
        { key: "currency", label: t("col.currency"), hide: true },
        { key: "rate", label: t("col.rate"), type: "money", hide: true },
        { key: "freight_unit", label: t("prod.freightUnit"), type: "money", hide: true },
        { key: "cost", label: t("prod.landedCost"), type: "money" },
        { key: "state", label: t("col.status"), type: "badge" },
      ]} rows={lots} />

      <h2 className="mb-2 mt-6 text-base font-bold text-navy">{t("prod.salesHistory")}</h2>
      <DataTable exportName="sales-history" pageSize={8} columns={[
        { key: "doc_no", label: t("col.doc") }, { key: "date", label: t("col.date"), type: "date" },
        { key: "party", label: t("col.customer") }, { key: "qty", label: t("col.qty"), type: "qty" },
        { key: "price", label: t("sale.unitPrice"), type: "money" }, { key: "currency", label: t("col.currency"), hide: true },
        { key: "cogs", label: t("col.cogs"), type: "money", hide: true }, { key: "profit", label: t("col.profit"), type: "money" },
      ]} rows={sold.map((r, i) => ({ ...r, id: i }))} />

      {fr.length > 0 && (
        <>
          <h2 className="mb-2 mt-6 text-base font-bold text-navy">{t("freight.history")}</h2>
          <DataTable bare columns={[
            { key: "effective_from", label: t("freight.from"), type: "date" }, { key: "rate", label: t("freight.rate"), type: "money" },
            { key: "unit", label: t("freight.unit") }, { key: "other_cost", label: t("freight.other"), type: "money" },
          ]} rows={fr.map((r) => ({ ...r, unit: t("freight." + r.unit) }))} />
        </>
      )}
      <div className="hidden"><Badge value="active" /></div>
    </div>
  );
}
