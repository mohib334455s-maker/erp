import { notFound } from "next/navigation";
import { sql } from "drizzle-orm";
import { getT, guard, q } from "@/lib/server";
import { ActionButton, Badge, Card, KV, PageHeader, PrintButton, Stat } from "@/components/ui";
import DataTable from "@/components/DataTable";
import ReturnForm from "@/components/ReturnForm";
import { FormModal } from "@/components/Forms";
import { cancelExport, createPayment, updateExportStatus } from "@/actions/trading";
import { fmt } from "@/lib/fmt";

export const dynamic = "force-dynamic";

export default async function ExportDetail({ params }: { params: Promise<{ id: string }> }) {
  const { write } = await guard("exports");
  const { t } = await getT();
  const id = Number((await params).id);
  const [e] = await q(sql`select e.*, b.name buyer from export_orders e join parties b on b.id=e.buyer_id where e.id=${id}`);
  if (!e) notFound();
  const items = await q(sql`select x.id, p.name product, x.qty, x.unit_price_foreign price, x.line_foreign line, x.cogs, x.returned_qty from export_items x join products p on p.id=x.product_id where x.export_id=${id} order by x.id`);
  const remaining = Math.round((e.total_afn - (e.returned_total || 0) - e.received_afn) * 100) / 100;
  const rets = await q(sql`select id, doc_no, date, amount, refund, reason from export_returns where export_id=${id} order by id`);
  return (
    <div>
      <PageHeader title={e.buyer} sub={`${e.country ?? ""} · ${String(e.date).slice(0, 10)}`}>
        <PrintButton />
        {write && e.status === "active" && (
          <>
            {remaining > 0.004 && (
              <FormModal variant="teal" label={t("party.payment")} fields={[
                { name: "amount", label: t("col.amount"), type: "number", def: remaining, required: true },
                { name: "account", label: t("pay.account"), type: "select", options: [{ value: "cash", label: t("acc.cash") }, { value: "bank", label: t("acc.bank") }] },
                { name: "date", label: t("col.date"), type: "date", def: "today", required: true },
                { name: "note", label: t("col.notes"), def: e.doc_no },
              ]} action={createPayment} extra={{ partyId: e.buyer_id, exportId: id, kind: "receipt" }} />
            )}
            <ReturnForm
              exportId={id}
              items={items.map((i) => ({
                id: i.id, name: i.product,
                max: Math.round((i.qty - (i.returned_qty || 0)) * 1000) / 1000,
                price: i.price * e.rate,
              }))}
            />
            <FormModal variant="plain" label={t("exp.shipStatus")} fields={[
              { name: "shippingStatus", label: t("exp.shipStatus"), type: "select", def: e.shipping_status, options: ["preparing", "shipped", "arrived"].map((s) => ({ value: s, label: t("st." + s) })) },
              { name: "docsNote", label: t("exp.docs"), def: e.docs_note ?? "" },
            ]} action={updateExportStatus} extra={{ id }} resetOnSuccess={false} />
            <ActionButton action={cancelExport} arg={id} label={t("common.cancelDoc")} danger small={false} confirm={t("common.confirmCancel")} />
          </>
        )}
      </PageHeader>
      <div className="mb-4 flex gap-2"><Badge value={e.status} /><Badge value={e.shipping_status} /></div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label={`${t("col.total")} (${e.currency})`} value={fmt(e.total_foreign)} money={false} />
        <Stat label={t("col.total")} value={e.total_afn} />
        <Stat label={t("exp.costs")} value={e.transport_cost_afn + e.other_cost_afn} tone="amber" />
        <Stat label={t("exp.profitLoss")} value={e.profit} tone={e.profit >= 0 ? "green" : "red"} />
      </div>
      <Card className="mt-4">
        <KV items={[
          { k: t("exp.buyer"), v: e.buyer }, { k: t("col.country"), v: e.country }, { k: t("col.currency"), v: e.currency },
          { k: t("pur.rate"), v: <span className="num">{fmt(e.rate, 6)}</span> }, { k: t("exp.transport"), v: <span className="num">{fmt(e.transport_cost_afn)}</span> },
          { k: t("exp.otherCost"), v: <span className="num">{fmt(e.other_cost_afn)}</span> }, { k: t("exp.received"), v: <span className="num">{fmt(e.received_afn)}</span> },
          { k: t("col.remaining"), v: <span className="num">{fmt(remaining)}</span> }, { k: t("col.cogs"), v: <span className="num">{fmt(e.cogs)}</span> },
          { k: t("exp.docs"), v: e.docs_note }, { k: t("col.notes"), v: e.notes }, { k: t("col.user"), v: e.created_by },
        ]} />
      </Card>
      <h2 className="mb-2 mt-6 text-base font-bold text-navy">{t("doc.items")}</h2>
      <DataTable bare columns={[
        { key: "product", label: t("col.product") }, { key: "qty", label: t("col.qty"), type: "qty" },
        { key: "price", label: `${t("sale.unitPrice")} (${e.currency})`, type: "money" }, { key: "line", label: t("col.total"), type: "money", sum: true },
        { key: "cogs", label: t("col.cogs"), type: "money", sum: true },
      ]} rows={items} />
      {rets.length > 0 && (
        <>
          <h2 className="mb-2 mt-6 text-base font-bold text-navy">{t("exp.return")}</h2>
          <DataTable bare columns={[
            { key: "doc_no", label: t("col.doc") }, { key: "date", label: t("col.date"), type: "date" },
            { key: "amount", label: t("col.amount"), type: "money" }, { key: "refund", label: t("sale.refund"), type: "money" },
            { key: "reason", label: t("sale.reason") },
          ]} rows={rets} />
        </>
      )}
    </div>
  );
}
