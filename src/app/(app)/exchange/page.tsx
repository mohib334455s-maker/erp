import { sql } from "drizzle-orm";
import { getT, guard, q } from "@/lib/server";
import { options, partyNets } from "@/lib/queries";
import { Card, EntityTile, PageHeader, PageSection, Stat, StatGrid } from "@/components/ui";
import DataTable from "@/components/DataTable";
import { FormModal } from "@/components/Forms";
import { cancelExchangeTx, createExchangeTx } from "@/actions/purchasing";
import { crudCols } from "@/lib/crud-cols";
import { saveParty } from "@/actions/catalog";
import { fmt } from "@/lib/fmt";

export const dynamic = "force-dynamic";

export default async function ExchangePage() {
  const { write } = await guard("exchange");
  const { t } = await getT();
  const rows = await q(sql`
    select x.id, x.doc_no, x.date, ex.name exchanger, coalesce(su.name,'—') supplier, x.to_currency, x.rate::float8 rate, x.paid_afn::float8 paid,
      x.remitted_foreign::float8 remitted, x.fee_afn::float8 fee, x.difference_afn::float8 diff,
      case when x.remitted_foreign > 0 and x.paid_afn > 0 then ((x.paid_afn - x.fee_afn) / x.remitted_foreign)::float8 else null end eff_rate,
      x.receipt_no, x.status, (x.status='active' and x.purchase_id is null) can_cancel, pu.doc_no purchase, pu.id purchase_id
    from exchange_tx x join parties ex on ex.id=x.exchanger_id left join parties su on su.id=x.supplier_id left join purchases pu on pu.id=x.purchase_id
    order by x.date desc, x.id desc`);
  const act = rows.filter((r) => r.status === "active");
  const exchangers = await partyNets("exchanger");
  const cur = (await options("currencies")).filter((c) => c.value !== "AFN");
  return (
    <div>
      <PageHeader title={t("nav.exchange")}>
        {write && (
          <>
            <FormModal variant="plain" label={t("exch.newExchanger")} action={saveParty} extra={{ type: "exchanger" }} fields={[
              { name: "name", label: t("col.name"), required: true }, { name: "phone", label: t("party.phone") }, { name: "address", label: t("party.address") },
              { name: "image", label: t("party.photo"), type: "image" },
            ]} />
            <FormModal label={t("exch.new")} action={createExchangeTx} fields={[
              { name: "exchangerId", label: t("col.exchanger"), type: "select", required: true, options: await options("parties", "exchanger") },
              { name: "date", label: t("col.date"), type: "date", def: "today", required: true },
              { name: "paidAfn", label: t("exch.paidAfn"), type: "number" },
              { name: "toCurrency", label: t("exch.toCurrency"), type: "select", options: cur },
              { name: "rate", label: t("pur.rate"), type: "number", hint: t("exch.rateHint") },
              { name: "remittedForeign", label: t("exch.remitted"), type: "number" },
              { name: "supplierId", label: t("col.supplier"), type: "select", blank: true, options: await options("parties", "supplier"), hint: t("exch.supplierHint") },
              { name: "feeAfn", label: t("pur.fee"), type: "number" },
              { name: "receiptNo", label: t("pur.receiptNo") },
              { name: "payAccount", label: t("pay.account"), type: "select", options: [{ value: "cash", label: t("acc.cash") }, { value: "bank", label: t("acc.bank") }] },
              { name: "notes", label: t("col.notes"), type: "textarea" },
            ]} />
          </>
        )}
      </PageHeader>

      <PageSection className="!mt-0">
        <StatGrid>
          <Stat label={t("exch.totalPaid")} value={act.reduce((a, r) => a + r.paid, 0)} tone="teal" />
          <Stat label={t("exch.totalFee")} value={act.reduce((a, r) => a + r.fee, 0)} tone="amber" />
          <Stat label={t("exch.totalDiff")} value={act.reduce((a, r) => a + r.diff, 0)} tone="red" />
          <Stat label={t("exch.balance")} value={exchangers.reduce((a, e) => a + e.net, 0)} tone="navy" />
        </StatGrid>
      </PageSection>

      {exchangers.length > 0 && (
        <PageSection title={t("exch.balances")} className="page-section-tight">
          <Card glass className="!p-3 md:!p-4">
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {exchangers.map((e) => (
                <EntityTile
                  key={e.id}
                  href={`/parties/${e.id}`}
                  title={e.name}
                  image={e.image}
                  amount={e.net}
                  amountTone={e.net < -0.004 ? "red" : e.net > 0.004 ? "teal" : "ink"}
                  subtitle={`${t("party.balance")}: ${fmt(Math.abs(e.net))}`}
                />
              ))}
            </div>
          </Card>
        </PageSection>
      )}

      <PageSection title={t("exch.history")}>
        <DataTable exportName="exchange" title={t("nav.exchange")}
          filters={[{ key: "exchanger", label: t("col.exchanger"), options: [...new Set(rows.map((r) => r.exchanger))].map((v) => ({ value: v, label: v })) }]}
          columns={[
            { key: "doc_no", label: t("col.doc"), type: "link", href: "/exchange/{id}" },
            { key: "date", label: t("col.date"), type: "date" },
            { key: "exchanger", label: t("col.exchanger") },
            { key: "paid", label: t("exch.paidAfn"), type: "money", sum: true },
            { key: "remitted", label: t("exch.remitted"), type: "money", sum: true },
            { key: "fee", label: t("pur.fee"), type: "money", sum: true },
            { key: "status", label: t("col.status"), type: "badge" },
            { key: "supplier", label: t("col.supplier"), hide: true },
            { key: "purchase", label: t("nav.purchases"), hide: true },
            { key: "to_currency", label: t("col.currency"), hide: true },
            { key: "rate", label: t("pur.rate"), hide: true },
            { key: "eff_rate", label: t("exch.effRate"), hide: true },
            { key: "diff", label: t("exch.diff"), hide: true },
            { key: "receipt_no", label: t("pur.receiptNo"), hide: true },
            ...(write
              ? crudCols(t, "/exchange/{id}", {
                  action: cancelExchangeTx,
                  confirm: t("common.confirmCancel"),
                  showKey: "can_cancel",
                })
              : []),
          ]} rows={rows} />
      </PageSection>
    </div>
  );
}