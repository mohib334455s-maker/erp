import { sql } from "drizzle-orm";
import { getT, guard, q } from "@/lib/server";
import { stockByProduct } from "@/lib/queries";
import { Card, PageHeader, Stat, Tabs } from "@/components/ui";
import DataTable from "@/components/DataTable";
import { FormModal } from "@/components/Forms";
import { adjustStock, transferStock } from "@/actions/trading";
import { fmt } from "@/lib/fmt";

export const dynamic = "force-dynamic";

export default async function WarehousePage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const { write } = await guard("warehouse");
  const { t } = await getT();
  const tab = (await searchParams).tab === "movements" ? "movements" : "stock";
  const stock = await stockByProduct();
  const wh = (await q<{ name: string }>(sql`select name from warehouses where is_main limit 1`))[0];
  const warehouses = await q<{ id: number; name: string }>(sql`select id, name from warehouses where active order by is_main desc, id`);
  const lots = await q(sql`
    select i.id, pr.name product, w.name warehouse, pu.doc_no, pu.id purchase_id, pu.date, i.qty, i.remaining_qty rem, i.unit_cost cost, (i.remaining_qty*i.unit_cost)::float8 value
    from purchase_items i join purchases pu on pu.id=i.purchase_id join products pr on pr.id=i.product_id
    join warehouses w on w.id=i.warehouse_id
    where i.received and pu.status='active' order by pr.name, pu.date, i.id`);
  const movable = lots.filter((l) => Number(l.rem) > 0);
  const moves = tab === "movements"
    ? await q(sql`
      select m.id, m.date, pr.name product, w.name warehouse, m.type, m.qty::float8 qty, m.unit_cost::float8 cost, m.reason, m.ref_type, m.user_name, pu.doc_no lot_doc
      from stock_movements m join products pr on pr.id=m.product_id join warehouses w on w.id=m.warehouse_id
      left join purchase_items i on i.id=m.lot_id left join purchases pu on pu.id=i.purchase_id order by m.id desc limit 500`)
    : [];
  const rows = stock.map((p) => ({
    id: p.id, name: p.name, code: p.code, unit: t("unit." + p.unit), qty: p.qty, min: p.min_stock, value: p.value,
    state: p.qty <= 0 ? "out_of_stock" : p.min_stock > 0 && p.qty <= p.min_stock ? "low" : "in_stock",
  }));
  const low = rows.filter((r) => r.state !== "in_stock");
  return (
    <div>
      <PageHeader title={t("nav.warehouse")} sub={wh?.name}>
        {write && (
          <>
            <FormModal label={t("wh.adjust")} action={adjustStock} fields={[
              { name: "lotId", label: t("wh.lot"), type: "select", required: true, options: lots.map((l) => ({ value: l.id, label: `${l.product} — ${l.warehouse} — ${String(l.date).slice(0, 10)} (${fmt(l.rem, 3)})` })) },
              { name: "direction", label: t("col.type"), type: "select", options: [{ value: "out", label: t("wh.out") }, { value: "in", label: t("wh.in") }] },
              { name: "qty", label: t("col.qty"), type: "number", required: true },
              { name: "date", label: t("col.date"), type: "date", def: "today" },
              { name: "reason", label: t("wh.reason"), required: true, hint: t("wh.reasonHint") },
            ]} />
            {warehouses.length > 1 && movable.length > 0 && (
              <FormModal variant="teal" label={t("wh.transfer")} action={transferStock} fields={[
                { name: "lotId", label: t("wh.lot"), type: "select", required: true, options: movable.map((l) => ({ value: l.id, label: `${l.product} — ${l.warehouse} (${fmt(l.rem, 3)})` })) },
                { name: "toWarehouseId", label: t("wh.toWarehouse"), type: "select", required: true, options: warehouses.map((w) => ({ value: w.id, label: w.name })) },
                { name: "qty", label: t("col.qty"), type: "number", required: true },
                { name: "date", label: t("col.date"), type: "date", def: "today" },
              ]} />
            )}
          </>
        )}
      </PageHeader>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label={t("dash.inventoryValue")} value={stock.reduce((a, p) => a + p.value, 0)} />
        <Stat label={t("dash.itemsCount")} value={fmt(stock.reduce((a, p) => a + p.qty, 0), 3)} money={false} />
        <Stat label={t("dash.lowStock")} value={String(low.length)} money={false} tone={low.length ? "amber" : "green"} />
      </div>
      <div className="mt-4" />
      <Tabs active={tab} items={[{ key: "stock", href: "/warehouse", label: t("wh.stock") }, { key: "movements", href: "/warehouse?tab=movements", label: t("wh.movements") }]} />
      {tab === "stock" ? (
        <>
          <DataTable exportName="stock" title={t("rep.stock")}
            filters={[{ key: "state", label: t("col.status"), options: ["in_stock", "low", "out_of_stock"].map((v) => ({ value: v, label: t("st." + v) })) }]}
            columns={[
              { key: "name", label: t("col.product"), type: "link", href: "/products/{id}" }, { key: "code", label: t("prod.code"), hide: true },
              { key: "qty", label: t("col.stock"), type: "qty", sum: true }, { key: "unit", label: t("prod.unit"), hide: true },
              { key: "min", label: t("prod.minStock"), type: "qty", hide: true }, { key: "value", label: t("col.value"), type: "money", sum: true },
              { key: "state", label: t("col.status"), type: "badge" },
            ]} rows={rows} />
          <h2 className="mb-2 mt-6 text-base font-bold text-navy">{t("wh.byLot")}</h2>
          <DataTable exportName="stock-lots" columns={[
            { key: "product", label: t("col.product") }, { key: "warehouse", label: t("set.warehouse") },
            { key: "doc_no", label: t("col.doc"), type: "link", href: "/purchases/{purchase_id}" },
            { key: "date", label: t("col.date"), type: "date" }, { key: "qty", label: t("pur.origQty"), type: "qty", hide: true },
            { key: "rem", label: t("col.remaining"), type: "qty", sum: true }, { key: "cost", label: t("prod.landedCost"), type: "money" },
            { key: "value", label: t("col.value"), type: "money", sum: true },
          ]} rows={lots} />
        </>
      ) : (
        <DataTable exportName="movements" pageSize={20}
          filters={[{ key: "type", label: t("col.type"), options: ["in", "out", "return", "adjust_in", "adjust_out", "cancel"].map((v) => ({ value: v, label: t("mv." + v) })) }]}
          columns={[
            { key: "date", label: t("col.date"), type: "date" }, { key: "product", label: t("col.product") }, { key: "type", label: t("col.type") },
            { key: "qty", label: t("col.qty"), type: "qty" }, { key: "cost", label: t("prod.landedCost"), type: "money", hide: true },
            { key: "lot_doc", label: t("wh.lot"), hide: true }, { key: "reason", label: t("wh.reason") }, { key: "user_name", label: t("col.user"), hide: true },
          ]} rows={moves.map((m) => ({ ...m, type: t("mv." + m.type), reason: t("reason." + m.reason) === "reason." + m.reason ? m.reason : t("reason." + m.reason) }))} />
      )}
      <Card className="mt-4 text-xs text-mute">{t("wh.futureNote")}</Card>
    </div>
  );
}
