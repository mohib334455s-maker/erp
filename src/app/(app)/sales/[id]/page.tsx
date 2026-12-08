import { notFound } from "next/navigation";
import { sql } from "drizzle-orm";
import { getSettings, getT, guard, q } from "@/lib/server";
import { ActionButton, Badge, Card, KV, PageHeader, PrintButton, Stat } from "@/components/ui";
import DataTable from "@/components/DataTable";
import ReturnForm from "@/components/ReturnForm";
import { FormModal } from "@/components/Forms";
import { cancelSale, createPayment } from "@/actions/trading";
import { fmt } from "@/lib/fmt";

export const dynamic = "force-dynamic";

export default async function SaleDetail({ params }: { params: Promise<{ id: string }> }) {
  const { write } = await guard("sales");
  const { t } = await getT();
  const st = await getSettings();
  const id = Number((await params).id);
  const [s] = await q(sql`select s.*, c.name customer, c.phone from sales s left join parties c on c.id=s.customer_id where s.id=${id}`);
  if (!s) notFound();
  const items = await q(sql`select i.id, p.name product, p.unit, i.qty, i.unit_price, i.line_total, i.cogs, i.returned_qty from sale_items i join products p on p.id=i.product_id where i.sale_id=${id} order by i.id`);
  const rets = await q(sql`select id, doc_no, date, amount, refund, reason from sale_returns where sale_id=${id} order by id`);
  const lots = await q(sql`
    select c.id, p.name product, pu.doc_no, c.qty, c.unit_cost, (c.qty*c.unit_cost)::float8 cost
    from consumptions c join purchase_items i on i.id=c.lot_id join purchases pu on pu.id=i.purchase_id join products p on p.id=c.product_id
    where c.ref_type='sale' and c.item_id in (select id from sale_items where sale_id=${id}) order by c.id`);
  const remaining = Math.round((s.total - s.returned_total - s.paid) * 100) / 100;
  const text = `${st.bizName || ""}\n${s.doc_no} — ${s.date}\n${items.map((i) => `${i.product} × ${fmt(i.qty, 3)} = ${fmt(i.line_total)}`).join("\n")}\n${t("col.total")}: ${fmt(s.total)} AFN\n${t("col.paid")}: ${fmt(s.paid)}\n${t("col.remaining")}: ${fmt(remaining)}`;

  return (
    <div>
      <PageHeader title={s.customer ?? t("sale.walkIn")} sub={String(s.date).slice(0, 10)}>
        <PrintButton label={t("sale.printReceipt")} />
        <a className="btn no-print" target="_blank" rel="noreferrer" href={`https://wa.me/${(s.phone || "").replace(/\D/g, "")}?text=${encodeURIComponent(text)}`}>{t("sale.send")}</a>
        {write && s.status === "active" && (
          <>
            {s.customer_id && remaining > 0.004 && (
              <FormModal variant="teal" label={t("party.payment")} fields={[
                { name: "amount", label: t("col.amount"), type: "number", def: remaining, required: true },
                { name: "account", label: t("pay.account"), type: "select", options: [{ value: "cash", label: t("acc.cash") }, { value: "bank", label: t("acc.bank") }] },
                { name: "date", label: t("col.date"), type: "date", def: "today", required: true },
              ]} action={createPayment} extra={{ partyId: s.customer_id, saleId: id, kind: "receipt" }} />
            )}
            <ReturnForm saleId={id} hasCustomer={!!s.customer_id} items={items.map((i) => ({ id: i.id, name: i.product, max: Math.round((i.qty - i.returned_qty) * 1000) / 1000, price: i.unit_price }))} />
            <ActionButton action={cancelSale} arg={id} label={t("common.cancelDoc")} danger small={false} confirm={t("common.confirmCancel")} />
          </>
        )}
      </PageHeader>

      {/* printable receipt */}
      <div className="card doc-print-sheet mx-auto max-w-3xl p-5 md:p-8">
        <div className="doc-print-banner mb-5 flex items-start justify-between pb-4">
          <div className="flex items-start gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand-emblem.png" alt="" className="h-14 w-14 shrink-0 object-contain" />
            <div>
            <div className="text-lg font-bold text-navy">{st.bizName || "آریا"}</div>
            <div className="text-xs text-mute">{[st.bizPhone, st.bizAddress, st.bizTaxId].filter(Boolean).join(" · ")}</div>
            {st.invoiceHeader && <div className="mt-1 text-xs">{st.invoiceHeader}</div>}
            </div>
          </div>
          <div className="text-end">
            <div className="text-sm font-bold">{t("sale.receipt")}</div>
            <div className="num text-xs text-mute">{String(s.date).slice(0, 10)}</div>
            <div className="mt-1"><Badge value={s.status} /></div>
          </div>
        </div>
        <KV items={[{ k: t("col.customer"), v: s.customer ?? t("sale.walkIn") }, { k: t("party.phone"), v: s.phone }, { k: t("sale.method"), v: t("sale." + s.method) }]} />
        <table className="mt-4 w-full text-sm">
          <thead><tr><th className="th">{t("col.product")}</th><th className="th">{t("col.qty")}</th><th className="th">{t("sale.unitPrice")}</th><th className="th">{t("col.total")}</th></tr></thead>
          <tbody>
            {items.map((i) => (
              <tr key={i.id}><td className="td">{i.product}</td><td className="td"><span className="num">{fmt(i.qty, 3)}</span> {t("unit." + i.unit)}{i.returned_qty > 0 && <span className="ms-1 text-xs text-red-500">(−{fmt(i.returned_qty, 3)})</span>}</td><td className="td"><span className="num">{fmt(i.unit_price)}</span></td><td className="td"><span className="num">{fmt(i.line_total)}</span></td></tr>
            ))}
          </tbody>
        </table>
        <div className="ms-auto mt-4 max-w-xs space-y-1.5 text-sm">
          <div className="flex justify-between"><span className="text-mute">{t("sale.subtotal")}</span><span className="num">{fmt(s.subtotal)}</span></div>
          {s.discount > 0 && <div className="flex justify-between"><span className="text-mute">{t("sale.discount")}</span><span className="num">−{fmt(s.discount)}</span></div>}
          {s.returned_total > 0 && <div className="flex justify-between"><span className="text-mute">{t("sale.returns")}</span><span className="num">−{fmt(s.returned_total)}</span></div>}
          <div className="flex justify-between border-t border-line pt-1.5 font-bold text-navy"><span>{t("col.total")}</span><span className="num">{fmt(s.total - s.returned_total)} AFN</span></div>
          <div className="flex justify-between"><span className="text-mute">{t("col.paid")}</span><span className="num">{fmt(s.paid)}</span></div>
          <div className="flex justify-between font-semibold"><span>{t("col.remaining")}</span><span className="num">{fmt(remaining)}</span></div>
        </div>
        {st.invoiceNote && <p className="mt-5 text-xs text-mute">{st.invoiceNote}</p>}
        {st.showSignature === "1" && <div className="mt-10 flex justify-between text-xs text-mute"><span>{t("print.sellerSign")}</span><span>{t("print.buyerSign")}</span></div>}
        {st.invoiceFooter && <p className="mt-4 border-t border-line pt-3 text-center text-xs text-mute">{st.invoiceFooter}</p>}
      </div>

      <div className="no-print mt-6 grid gap-4 lg:grid-cols-3">
        <Stat label={t("col.profit")} value={s.profit} tone={s.profit >= 0 ? "green" : "red"} />
        <Stat label={t("col.cogs")} value={s.cogs} />
        <Stat label={t("sale.returns")} value={s.returned_total} tone="red" />
      </div>
      <div className="no-print">
        <h2 className="mb-2 mt-6 text-base font-bold text-navy">{t("sale.fifoTrace")}</h2>
        <DataTable bare columns={[
          { key: "product", label: t("col.product") }, { key: "doc_no", label: t("sale.fromPurchase") }, { key: "qty", label: t("col.qty"), type: "qty" },
          { key: "unit_cost", label: t("prod.landedCost"), type: "money" }, { key: "cost", label: t("col.cogs"), type: "money", sum: true },
        ]} rows={lots} />
        {rets.length > 0 && (
          <>
            <h2 className="mb-2 mt-6 text-base font-bold text-navy">{t("sale.returns")}</h2>
            <DataTable bare columns={[
              { key: "doc_no", label: t("col.doc") }, { key: "date", label: t("col.date"), type: "date" }, { key: "amount", label: t("col.amount"), type: "money" },
              { key: "refund", label: t("sale.refund"), type: "money" }, { key: "reason", label: t("sale.reason") },
            ]} rows={rets} />
          </>
        )}
        <Card className="mt-4"><div className="text-xs text-mute">{s.notes}</div></Card>
      </div>
    </div>
  );
}
