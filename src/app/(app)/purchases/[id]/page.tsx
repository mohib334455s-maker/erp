import Link from "next/link";
import { notFound } from "next/navigation";
import { sql } from "drizzle-orm";
import { getSettings, getT, guard, q } from "@/lib/server";
import { ActionButton, Badge, Card, KV, PageHeader, PrintButton, Stat } from "@/components/ui";
import DataTable from "@/components/DataTable";
import { FormModal } from "@/components/Forms";
import { cancelPurchase, updatePurchaseStatus } from "@/actions/purchasing";
import { fmt } from "@/lib/fmt";

export const dynamic = "force-dynamic";

export default async function PurchaseDetail({ params }: { params: Promise<{ id: string }> }) {
  const { write } = await guard("purchases");
  const { t } = await getT();
  const st = await getSettings();
  const id = Number((await params).id);
  const [p] = await q(sql`
    select p.*, pa.name supplier, ex.name exchanger, sh.no shipment_no, sh.status shipment_status
    from purchases p join parties pa on pa.id=p.supplier_id join shipments sh on sh.id=p.shipment_id left join parties ex on ex.id=p.exchanger_id where p.id=${id}`);
  if (!p) notFound();
  const items = await q(sql`
    select i.id, pr.name product, i.qty, i.unit_price_foreign price, i.unit_price_afn price_afn, i.goods_afn goods, i.freight_rate, i.freight_afn freight,
      i.other_afn other, i.fee_share_afn fee, i.allocated_afn allocated, i.total_cost total, i.unit_cost unit_cost, i.remaining_qty rem,
      case when i.received then 'received' else 'in_transit' end state
    from purchase_items i join products pr on pr.id=i.product_id where i.purchase_id=${id} order by i.id`);
  const exps = await q(sql`select id, doc_no, category, amount, paid_amount, status from expenses where purchase_id=${id} order by id`);
  const journal = await q(sql`
    select e.id, e.doc_no, e.date, e.memo, (select sum(debit) from journal_lines where entry_id=e.id)::float8 amount, e.reversed
    from journal_entries e where (e.ref_type='purchase' or e.ref_type='receipt') and e.ref_id=${id} order by e.id`);
  const diff = p.paid_to_exchanger_afn > 0 && p.remitted_foreign > 0 ? p.paid_to_exchanger_afn - p.fee_afn - p.remitted_foreign * p.rate : 0;
  const effRate = p.remitted_foreign > 0 && p.paid_to_exchanger_afn > 0 ? (p.paid_to_exchanger_afn - p.fee_afn) / p.remitted_foreign : 0;

  return (
    <div>
      <PageHeader title={p.supplier} sub={String(p.date).slice(0, 10)}>
        <PrintButton label={t("pur.printBill")} />
        {write && p.status === "active" && (
          <>
            <FormModal variant="plain" label={t("pur.shipStatus")} fields={[{ name: "shippingStatus", label: t("pur.shipStatus"), type: "select", def: p.shipping_status, options: ["not_shipped", "shipped", "arrived"].map((s) => ({ value: s, label: t("st." + s) })) }]} action={updatePurchaseStatus} extra={{ id }} resetOnSuccess={false} />
            <ActionButton action={cancelPurchase} arg={id} label={t("common.cancelDoc")} danger small={false} confirm={t("common.confirmCancel")} />
          </>
        )}
      </PageHeader>
      <div className="mb-4 flex flex-wrap gap-2 no-print"><Badge value={p.status} /><Badge value={p.payment_status} /><Badge value={p.shipping_status} /></div>

      <div className="card doc-print-sheet mx-auto max-w-3xl p-5 md:p-8">
        <div className="doc-print-banner mb-5 flex items-start justify-between pb-4">
          <div className="flex items-start gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand-emblem.png" alt="" className="h-14 w-14 shrink-0 object-contain" />
            <div>
              <div className="text-lg font-bold text-navy">{st.bizName || "آریا"}</div>
              <div className="text-xs text-mute">{[st.bizPhone, st.bizAddress, st.bizTaxId].filter(Boolean).join(" · ")}</div>
            </div>
          </div>
          <div className="text-end">
            <div className="text-sm font-bold">{t("pur.bill")}</div>
            <div className="num text-xs text-mute">{String(p.date).slice(0, 10)}</div>
            <div className="mt-1"><Badge value={p.status} /></div>
          </div>
        </div>
        <KV items={[
          { k: t("col.supplier"), v: p.supplier },
          { k: t("col.country"), v: p.country },
          { k: t("col.currency"), v: p.currency },
          { k: t("pur.rate"), v: <span className="num">{fmt(p.rate, 6)}</span> },
        ]} />
        <table className="mt-4 w-full text-sm">
          <thead><tr><th className="th">{t("col.product")}</th><th className="th">{t("col.qty")}</th><th className="th">{t("pur.unitPrice")}</th><th className="th">{t("col.total")}</th></tr></thead>
          <tbody>
            {items.map((i) => (
              <tr key={i.id}>
                <td className="td">{i.product}</td>
                <td className="td"><span className="num">{fmt(i.qty, 3)}</span></td>
                <td className="td"><span className="num">{fmt(i.price)}</span> {p.currency}</td>
                <td className="td"><span className="num">{fmt(i.goods)}</span> AFN</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="ms-auto mt-4 max-w-xs space-y-1.5 text-sm">
          <div className="flex justify-between"><span className="text-mute">{t("pur.goodsAfn")}</span><span className="num">{fmt(p.goods_afn)}</span></div>
          <div className="flex justify-between"><span className="text-mute">{t("pur.freightEst")}</span><span className="num">{fmt(p.freight_afn + p.other_afn)}</span></div>
          <div className="flex justify-between border-t border-line pt-1.5 font-bold text-navy"><span>{t("pur.landed")}</span><span className="num">{fmt(p.total_afn)} AFN</span></div>
        </div>
        {p.notes && <p className="mt-5 text-xs text-mute">{p.notes}</p>}
      </div>

      <div className="no-print mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label={`${t("pur.foreignTotal")} (${p.currency})`} value={fmt(p.total_foreign)} money={false} />
        <Stat label={t("pur.goodsAfn")} value={p.goods_afn} />
        <Stat label={t("pur.freightEst")} value={p.freight_afn + p.other_afn} />
        <Stat label={t("pur.landed")} value={p.total_afn} tone="teal" />
      </div>
      <Card className="no-print mt-4">
        <KV items={[
          { k: t("col.supplier"), v: p.supplier }, { k: t("col.country"), v: p.country },
          { k: t("col.shipment"), v: <Link className="text-teal" href={`/shipments/${p.shipment_id}`}>{p.shipment_no}</Link> },
          { k: t("col.currency"), v: p.currency }, { k: t("pur.rate"), v: <span className="num">{fmt(p.rate, 6)}</span> },
          { k: t("col.exchanger"), v: p.exchanger }, { k: t("pur.paidExchanger"), v: <span className="num">{fmt(p.paid_to_exchanger_afn)}</span> },
          { k: `${t("pur.remitted")} (${p.currency})`, v: <span className="num">{fmt(p.remitted_foreign)}</span> }, { k: t("pur.fee"), v: <span className="num">{fmt(p.fee_afn)}</span> },
          { k: t("pur.remitDate"), v: p.remit_date }, { k: t("pur.receiptNo"), v: p.remit_receipt_no },
          { k: t("exch.effRate"), v: effRate ? <span className="num">{fmt(effRate, 4)}</span> : null },
          { k: t("exch.diff"), v: diff ? <span className="num">{fmt(diff)}</span> : null }, { k: t("col.notes"), v: p.notes }, { k: t("col.user"), v: p.created_by },
        ]} />
      </Card>

      <h2 className="no-print mb-2 mt-6 text-base font-bold text-navy">{t("doc.items")}</h2>
      <div className="no-print"><DataTable exportName={p.doc_no} title={p.doc_no} bare columns={[
        { key: "product", label: t("col.product") }, { key: "qty", label: t("col.qty"), type: "qty" },
        { key: "price", label: `${t("pur.unitPrice")} (${p.currency})`, type: "money" }, { key: "goods", label: t("pur.goodsAfn"), type: "money", sum: true },
        { key: "freight_rate", label: t("freight.rate"), type: "money", hide: true }, { key: "freight", label: t("pur.freight"), type: "money" },
        { key: "other", label: t("freight.other"), type: "money", hide: true }, { key: "fee", label: t("pur.fee"), type: "money", hide: true },
        { key: "allocated", label: t("pur.allocated"), type: "money", hide: true },
        { key: "total", label: t("col.total"), type: "money", sum: true }, { key: "unit_cost", label: t("prod.landedCost"), type: "money" },
        { key: "rem", label: t("col.remaining"), type: "qty" }, { key: "state", label: t("col.status"), type: "badge" },
      ]} rows={items} /></div>

      {exps.length > 0 && (
        <>
          <h2 className="no-print mb-2 mt-6 text-base font-bold text-navy">{t("nav.expenses")}</h2>
          <div className="no-print"><DataTable bare columns={[
            { key: "doc_no", label: t("col.doc") }, { key: "category", label: t("exp.category") },
            { key: "amount", label: t("col.amount"), type: "money" }, { key: "paid_amount", label: t("col.paid"), type: "money" }, { key: "status", label: t("col.status"), type: "badge" },
          ]} rows={exps.map((e) => ({ ...e, category: t("cat." + e.category) }))} /></div>
        </>
      )}
      <h2 className="no-print mb-2 mt-6 text-base font-bold text-navy">{t("acct.journal")}</h2>
      <div className="no-print"><DataTable bare columns={[
        { key: "doc_no", label: t("col.doc") }, { key: "date", label: t("col.date"), type: "date" }, { key: "memo", label: t("col.desc") }, { key: "amount", label: t("col.amount"), type: "money" },
      ]} rows={journal} /></div>
    </div>
  );
}
