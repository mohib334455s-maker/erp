import Link from "next/link";
import { notFound } from "next/navigation";
import { sql } from "drizzle-orm";
import { getSettings, getT, guard, q } from "@/lib/server";
import { ActionButton, Badge, KV, PageHeader, PrintButton } from "@/components/ui";
import { cancelExchangeTx } from "@/actions/purchasing";
import { fmt } from "@/lib/fmt";

export const dynamic = "force-dynamic";

export default async function ExchangeDetail({ params }: { params: Promise<{ id: string }> }) {
  const { write } = await guard("exchange");
  const { t } = await getT();
  const st = await getSettings();
  const id = Number((await params).id);
  const [x] = await q(sql`
    select x.*, ex.name exchanger, ex.phone exch_phone, su.name supplier, pu.doc_no purchase_doc, pu.id purchase_id
    from exchange_tx x
    join parties ex on ex.id=x.exchanger_id
    left join parties su on su.id=x.supplier_id
    left join purchases pu on pu.id=x.purchase_id
    where x.id=${id}`);
  if (!x) notFound();
  const eff =
    x.remitted_foreign > 0 && x.paid_afn > 0 ? (x.paid_afn - x.fee_afn) / x.remitted_foreign : null;
  const canCancel = x.status === "active" && !x.purchase_id;

  return (
    <div>
      <PageHeader title={x.doc_no} sub={`${x.exchanger} · ${String(x.date).slice(0, 10)}`}>
        <PrintButton label={t("exch.printReceipt")} />
        {write && canCancel && (
          <ActionButton action={cancelExchangeTx} arg={id} label={t("common.cancelDoc")} danger small={false} confirm={t("common.confirmCancel")} />
        )}
      </PageHeader>

      <div className="card doc-print-sheet mx-auto max-w-3xl p-5 md:p-8">
        <div className="doc-print-banner mb-5 flex items-start justify-between pb-4">
          <div className="flex items-start gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand-emblem.png" alt="" className="h-14 w-14 shrink-0 object-contain" />
            <div>
              <div className="text-lg font-bold text-navy">{st.bizName || "TradeERP"}</div>
              <div className="text-xs text-mute">{[st.bizPhone, st.bizAddress].filter(Boolean).join(" · ")}</div>
            </div>
          </div>
          <div className="text-end">
            <div className="text-sm font-bold">{t("exch.receipt")}</div>
            <div className="num text-xs text-mute">{String(x.date).slice(0, 10)}</div>
            <div className="mt-1"><Badge value={x.status} /></div>
          </div>
        </div>

        <KV items={[
          { k: t("col.exchanger"), v: x.exchanger },
          { k: t("party.phone"), v: x.exch_phone },
          { k: t("col.supplier"), v: x.supplier ?? "—" },
          { k: t("col.currency"), v: x.to_currency },
          { k: t("pur.rate"), v: <span className="num">{fmt(x.rate, 6)}</span> },
          { k: t("pur.receiptNo"), v: x.receipt_no ?? "—" },
          { k: t("pay.account"), v: t("acc." + x.pay_account) },
        ]} />

        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          <div className="rounded-lg border border-[var(--app-line)] bg-[var(--app-surface-2)] p-3">
            <div className="text-xs text-mute">{t("exch.paidAfn")}</div>
            <div className="num mt-1 text-xl font-semibold text-sky-800">{fmt(x.paid_afn)}</div>
          </div>
          <div className="rounded-lg border border-[var(--app-line)] bg-[var(--app-surface-2)] p-3">
            <div className="text-xs text-mute">{t("exch.remitted")}</div>
            <div className="num mt-1 text-xl font-semibold text-sky-800">{fmt(x.remitted_foreign)} {x.to_currency}</div>
          </div>
          <div className="rounded-lg border border-[var(--app-line)] bg-[var(--app-surface-2)] p-3">
            <div className="text-xs text-mute">{t("pur.fee")}</div>
            <div className="num mt-1 text-lg font-semibold">{fmt(x.fee_afn)}</div>
          </div>
          <div className="rounded-lg border border-[var(--app-line)] bg-[var(--app-surface-2)] p-3">
            <div className="text-xs text-mute">{t("exch.diff")}</div>
            <div className="num mt-1 text-lg font-semibold">{fmt(x.difference_afn)}</div>
          </div>
        </div>

        {eff != null && (
          <p className="mt-4 text-sm text-mute">
            {t("exch.effRate")}: <span className="num font-medium text-[var(--app-ink)]">{fmt(eff, 6)}</span>
          </p>
        )}

        {x.purchase_id && (
          <p className="mt-4 text-sm">
            {t("nav.purchases")}:{" "}
            <Link href={`/purchases/${x.purchase_id}`} className="link-sky font-medium">{x.purchase_doc}</Link>
          </p>
        )}

        {x.notes && <p className="mt-4 text-sm text-mute">{x.notes}</p>}
      </div>
    </div>
  );
}