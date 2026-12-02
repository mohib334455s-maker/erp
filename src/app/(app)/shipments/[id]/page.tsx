import { notFound } from "next/navigation";
import { sql } from "drizzle-orm";
import { getT, guard, q } from "@/lib/server";
import { Badge, Card, KV, PageHeader, PrintButton, Stat } from "@/components/ui";
import DataTable from "@/components/DataTable";
import { FormModal } from "@/components/Forms";
import { createExpense, setShipmentStatus, updateShipmentInfo } from "@/actions/purchasing";
import { EXPENSE_CATS, SHIPMENT_STATUSES, fmt } from "@/lib/fmt";

export const dynamic = "force-dynamic";

export default async function ShipmentDetail({ params }: { params: Promise<{ id: string }> }) {
  const { write } = await guard("shipments");
  const { t } = await getT();
  const id = Number((await params).id);
  const [sh] = await q(sql`select sh.*, pa.name supplier from shipments sh left join parties pa on pa.id=sh.supplier_id where sh.id=${id}`);
  if (!sh) notFound();
  const lots = await q(sql`
    select i.id, pu.id purchase_id, pu.doc_no, pr.name product, i.qty, i.remaining_qty rem, i.goods_afn goods, i.freight_afn freight, i.other_afn other,
      i.fee_share_afn fee, i.allocated_afn allocated, i.total_cost total, i.unit_cost unit_cost
    from purchase_items i join purchases pu on pu.id=i.purchase_id join products pr on pr.id=i.product_id
    where pu.shipment_id=${id} and pu.status='active' order by i.id`);
  const exps = await q(sql`select id, doc_no, date, category, description, amount, paid_amount, auto, status from expenses where shipment_id=${id} order by id`);
  const hist = await q(sql`select id, status, note, user_name, to_char(at,'YYYY-MM-DD HH24:MI') at from shipment_history where shipment_id=${id} order by id desc`);
  const sum = (k: string) => lots.reduce((a, l) => a + l[k], 0);
  const manual = exps.filter((e) => e.status === "active" && !e.auto).reduce((a, e) => a + e.amount, 0);
  const idx = SHIPMENT_STATUSES.indexOf(sh.status);

  return (
    <div>
      <PageHeader title={sh.supplier || sh.country || t("nav.shipments")} sub={sh.country || ""}>
        <PrintButton />
        {write && (
          <>
            <FormModal variant="teal" label={t("ship.changeStatus")} action={setShipmentStatus} extra={{ id }} fields={[
              { name: "status", label: t("col.status"), type: "select", def: sh.status, options: SHIPMENT_STATUSES.map((s) => ({ value: s, label: t("st." + s) })) },
              { name: "note", label: t("col.notes") },
            ]} />
            <FormModal label={t("ship.addExpense")} variant="plain" action={createExpense} extra={{ scope: "shipment", shipmentId: id }} fields={[
              { name: "category", label: t("exp.category"), type: "select", options: EXPENSE_CATS.filter((c) => !["admin", "storage"].includes(c)).map((c) => ({ value: c, label: t("cat." + c) })) },
              { name: "amount", label: t("col.amount"), type: "number", required: true },
              { name: "paidAmount", label: t("col.paid"), type: "number", hint: t("exp.paidHint") },
              { name: "payAccount", label: t("pay.account"), type: "select", options: [{ value: "cash", label: t("acc.cash") }, { value: "bank", label: t("acc.bank") }] },
              { name: "date", label: t("col.date"), type: "date", def: "today", required: true },
              { name: "description", label: t("col.desc") },
            ]} />
            <FormModal label={t("common.edit")} variant="plain" action={updateShipmentInfo} extra={{ id }} resetOnSuccess={false} fields={[
              { name: "country", label: t("col.country"), def: sh.country ?? "" },
              { name: "shipDate", label: t("ship.shipDate"), type: "date", def: sh.ship_date ?? "" },
              { name: "arriveDate", label: t("ship.arriveDate"), type: "date", def: sh.arrive_date ?? "" },
              { name: "notes", label: t("col.notes"), type: "textarea", def: sh.notes ?? "" },
            ]} />
          </>
        )}
      </PageHeader>

      <Card className="mb-4">
        <div className="no-print mb-4 flex items-center gap-1 overflow-x-auto pb-1">
          {SHIPMENT_STATUSES.map((s, i) => (
            <div key={s} className="flex items-center gap-1">
              <span className={`whitespace-nowrap rounded-full px-3 py-1 text-[11px] font-medium ${i < idx ? "bg-teal-soft text-teal" : i === idx ? "bg-navy text-white" : "bg-navy-soft text-mute"}`}>{t("st." + s)}</span>
              {i < SHIPMENT_STATUSES.length - 1 && <span className="h-px w-3 bg-line" />}
            </div>
          ))}
        </div>
        <KV items={[
          { k: t("col.status"), v: <Badge value={sh.status} /> }, { k: t("ship.purchaseDate"), v: sh.purchase_date }, { k: t("ship.shipDate"), v: sh.ship_date },
          { k: t("ship.arriveDate"), v: sh.arrive_date }, { k: t("col.notes"), v: sh.notes },
        ]} />
      </Card>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Stat label={t("ship.goodsValue")} value={sum("goods")} />
        <Stat label={t("pur.freight")} value={sum("freight")} />
        <Stat label={t("ship.otherCosts")} value={sum("other") + sum("fee") + manual} />
        <Stat label={t("ship.totalCost")} value={sum("total")} tone="teal" />
        <Stat label={t("col.qty")} value={fmt(sum("qty"), 3)} money={false} />
      </div>

      <h2 className="mb-2 mt-6 text-base font-bold text-navy">{t("ship.contents")}</h2>
      <DataTable exportName={sh.no} title={sh.no} bare columns={[
        { key: "doc_no", label: t("col.doc"), type: "link", href: "/purchases/{purchase_id}" }, { key: "product", label: t("col.product") },
        { key: "qty", label: t("col.qty"), type: "qty", sum: true }, { key: "goods", label: t("ship.goodsValue"), type: "money", sum: true },
        { key: "freight", label: t("pur.freight"), type: "money", hide: true }, { key: "allocated", label: t("pur.allocated"), type: "money", hide: true },
        { key: "total", label: t("col.total"), type: "money", sum: true }, { key: "unit_cost", label: t("prod.landedCost"), type: "money" },
        { key: "rem", label: t("col.remaining"), type: "qty", hide: true },
      ]} rows={lots} />

      <div className="no-print">
        <h2 className="mb-2 mt-6 text-base font-bold text-navy">{t("nav.expenses")}</h2>
        <DataTable bare columns={[
          { key: "doc_no", label: t("col.doc") }, { key: "date", label: t("col.date"), type: "date" }, { key: "category", label: t("exp.category") },
          { key: "amount", label: t("col.amount"), type: "money" }, { key: "paid_amount", label: t("col.paid"), type: "money" }, { key: "status", label: t("col.status"), type: "badge" },
        ]} rows={exps.map((e) => ({ ...e, category: t("cat." + e.category) }))} />
        <h2 className="mb-2 mt-6 text-base font-bold text-navy">{t("ship.history")}</h2>
        <DataTable bare columns={[
          { key: "at", label: t("col.date") }, { key: "status", label: t("col.status"), type: "badge" }, { key: "note", label: t("col.notes") }, { key: "user_name", label: t("col.user") },
        ]} rows={hist} />
      </div>
    </div>
  );
}
