import { sql } from "drizzle-orm";
import { getT, guard, q } from "@/lib/server";
import { netProfit, distributedTotal, splitSetFor } from "@/lib/finance";
import { Card, PageHeader, PageSection, Stat, StatGrid } from "@/components/ui";
import { crudCols } from "@/lib/crud-cols";
import DataTable from "@/components/DataTable";
import { FormModal } from "@/components/Forms";
import SplitForm from "@/components/SplitForm";
import { cancelDistribution, cancelPartnerTx, createPartnerTx, finalizeDistribution, savePartner } from "@/actions/finance";
import { monthStart, today, yearStart } from "@/lib/fmt";

export const dynamic = "force-dynamic";

export default async function PartnersPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const { write } = await guard("partners");
  const { t } = await getT();
  const sp = await searchParams;
  const from = sp.from || yearStart();
  const to = sp.to || today();
  void monthStart;
  const partners = await q<{ id: number; name: string }>(sql`select id, name from partners where active order by id`);
  const stats = await q(sql`
    select p.id, p.name,
      coalesce((select sum(di.amount) from distribution_items di join distributions d on d.id=di.dist_id where di.partner_id=p.id and d.status='final'),0)::float8 allocated,
      coalesce((select sum(amount) from partner_tx where partner_id=p.id and kind='share_payment' and status='active'),0)::float8 paid,
      coalesce((select sum(amount) from partner_tx where partner_id=p.id and kind='drawing' and status='active'),0)::float8 drawings,
      coalesce((select sum(amount) from partner_tx where partner_id=p.id and kind='capital_in' and status='active'),0)::float8 capital
    from partners p where p.active order by p.id`);
  const kinds = await q(sql`
    select di.kind, coalesce(sum(di.amount),0)::float8 amount from distribution_items di join distributions d on d.id=di.dist_id where d.status='final' group by di.kind`);
  const kindSum = (k: string) => kinds.find((x) => x.kind === k)?.amount ?? 0;
  const charityPaid = (await q<{ v: number }>(sql`select coalesce(sum(amount),0)::float8 v from partner_tx where kind='charity_payment' and status='active'`))[0]?.v ?? 0;
  const capitalIn = (await q<{ v: number }>(sql`select coalesce(sum(amount),0)::float8 v from partner_tx where kind='capital_in' and status='active'`))[0]?.v ?? 0;

  const periodProfit = await netProfit(from, to);
  const undistributed = Math.round(((await netProfit("0001-01-01", to)) - (await distributedTotal())) * 100) / 100;
  const set = await splitSetFor(today());
  const suggested = Math.max(0, Math.min(periodProfit, undistributed));
  const dists = await q(sql`select id, doc_no, date, period_from, period_to, net_profit::float8 net_profit, amount::float8 amount, status from distributions order by id desc`);
  const dItems = await q(sql`select di.id, d.doc_no, d.date, di.label, di.kind, di.percent::float8 percent, di.amount::float8 amount from distribution_items di join distributions d on d.id=di.dist_id where d.status='final' order by d.id desc, di.id`);
  const txs = await q(sql`select x.id, x.doc_no, x.date, coalesce(p.name,'—') partner, x.kind, x.amount::float8 amount, x.account, x.note, x.status, (x.status='active') can_cancel from partner_tx x left join partners p on p.id=x.partner_id order by x.id desc`);
  const label = (i: { kind: string; label: string } | Record<string, any>) => (i.kind === "partner" ? String(i.label) : t("split." + i.kind));
  const partnerOpts = partners.map((p) => ({ value: p.id, label: p.name }));
  const acct = [{ value: "cash", label: t("acc.cash") }, { value: "bank", label: t("acc.bank") }];

  return (
    <div>
      <PageHeader title={t("nav.partners")}>
        {write && (
          <>
            <FormModal variant="plain" label={t("partners.newPartner")} action={savePartner} fields={[{ name: "name", label: t("col.name"), required: true }, { name: "phone", label: t("party.phone") }]} />
            <FormModal label={t("partners.tx")} action={createPartnerTx} fields={[
              { name: "kind", label: t("col.type"), type: "select", options: ["share_payment", "drawing", "capital_in", "charity_payment"].map((k) => ({ value: k, label: t("ptx." + k) })) },
              { name: "partnerId", label: t("partners.partner"), type: "select", blank: true, options: partnerOpts, hint: t("partners.partnerHint") },
              { name: "amount", label: t("col.amount"), type: "number", required: true },
              { name: "account", label: t("pay.account"), type: "select", options: acct },
              { name: "date", label: t("col.date"), type: "date", def: "today", required: true },
              { name: "note", label: t("col.notes") },
            ]} />
          </>
        )}
      </PageHeader>

      <PageSection className="!mt-0">
        <StatGrid>
          <Stat label={t("partners.capitalInc")} value={kindSum("capital")} tone="teal" sub={`${t("partners.contributed")}: ${capitalIn.toLocaleString("en-US")}`} />
          <Stat label={t("partners.expReserve")} value={kindSum("expense")} />
          <Stat label={t("partners.charityAllocated")} value={kindSum("charity")} />
          <Stat label={t("partners.charityBalance")} value={kindSum("charity") - charityPaid} tone="amber" sub={`${t("partners.charityPaid")}: ${charityPaid.toLocaleString("en-US")}`} />
        </StatGrid>
      </PageSection>

      <PageSection title={t("partners.shares")}>
      <DataTable bare columns={[
        { key: "name", label: t("partners.partner") }, { key: "allocated", label: t("partners.allocated"), type: "money", sum: true },
        { key: "paid", label: t("partners.paid"), type: "money", sum: true }, { key: "payable", label: t("partners.payable"), type: "money", sum: true },
        { key: "drawings", label: t("partners.drawings"), type: "money", sum: true }, { key: "capital", label: t("partners.contributed"), type: "money", sum: true },
      ]} rows={stats.map((s) => ({ ...s, payable: Math.round((s.allocated - s.paid) * 100) / 100 }))} />
      </PageSection>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Card title={t("partners.split")}>
          {set && (
            <>
              <p className="mb-3 text-xs text-mute">{t("split.effective")}: <span className="num">{set.effectiveFrom}</span></p>
              <div className="mb-4 space-y-1.5">
                {set.items.map((i) => (
                  <div key={i.id} className="flex items-center justify-between rounded-lg bg-[var(--app-soft)] px-3 py-2 text-sm">
                    <span className="text-[var(--app-ink)]">{label(i)}</span><span className="num font-bold text-[var(--app-ink)]">{i.percent}%</span>
                  </div>
                ))}
              </div>
              {write && <SplitForm items={set.items.map((i) => ({ kind: i.kind, partnerId: i.partner_id, label: i.label, percent: i.percent }))} />}
            </>
          )}
        </Card>

        <Card title={t("partners.distribute")}>
          <form className="mb-4 flex flex-wrap items-end gap-2" method="get">
            <div><label className="label">{t("rep.from")}</label><input type="date" name="from" defaultValue={from} className="input" /></div>
            <div><label className="label">{t("rep.to")}</label><input type="date" name="to" defaultValue={to} className="input" /></div>
            <button className="btn">{t("partners.calc")}</button>
          </form>
          <div className="space-y-1.5 text-sm">
            <div className="flex justify-between"><span className="text-mute">{t("partners.periodProfit")}</span><span className="num font-bold">{periodProfit.toLocaleString("en-US")}</span></div>
            <div className="flex justify-between"><span className="text-mute">{t("partners.undistributed")}</span><span className="num font-bold">{undistributed.toLocaleString("en-US")}</span></div>
          </div>
          {set && suggested > 0 && (
            <div className="mt-3 space-y-1 rounded-xl border border-line p-3 text-xs">
              {set.items.map((i) => <div key={i.id} className="flex justify-between"><span>{label(i)} ({i.percent}%)</span><span className="num">{(Math.round(suggested * i.percent) / 100).toLocaleString("en-US")}</span></div>)}
            </div>
          )}
          {write && (
            <div className="mt-3">
              <FormModal label={t("partners.finalize")} variant="teal" action={finalizeDistribution} extra={{ periodFrom: from, periodTo: to }} fields={[
                { name: "amount", label: t("partners.amountToDistribute"), type: "number", def: suggested, required: true },
                { name: "date", label: t("col.date"), type: "date", def: "today", required: true },
                { name: "note", label: t("col.notes") },
              ]} />
            </div>
          )}
        </Card>
      </div>

      <PageSection title={t("partners.history")}>
      <DataTable exportName="distributions" columns={[
        { key: "doc_no", label: t("col.doc") }, { key: "date", label: t("col.date"), type: "date" }, { key: "period_from", label: t("rep.from"), type: "date", hide: true },
        { key: "period_to", label: t("rep.to"), type: "date", hide: true }, { key: "net_profit", label: t("partners.periodProfit"), type: "money" },
        { key: "amount", label: t("col.amount"), type: "money" }, { key: "status", label: t("col.status"), type: "badge" },
        ...(write
          ? crudCols(t, "/partners", {
              action: cancelDistribution,
              confirm: t("common.confirmCancel"),
              showKey: "can_cancel",
            }).filter((c) => c.type !== "editLink")
          : []),
      ]} rows={dists.map((d) => ({ ...d, can_cancel: d.status === "final" }))} />
      </PageSection>
      <PageSection title={t("partners.items")}>
      <DataTable exportName="distribution-items" columns={[
        { key: "doc_no", label: t("col.doc") }, { key: "date", label: t("col.date"), type: "date" }, { key: "label", label: t("col.name") },
        { key: "percent", label: "%", type: "money" }, { key: "amount", label: t("col.amount"), type: "money", sum: true },
      ]} rows={dItems.map((i) => ({ ...i, label: label(i) }))} />
      </PageSection>
      <PageSection title={t("partners.txs")}>
      <DataTable exportName="partner-tx" columns={[
        { key: "doc_no", label: t("col.doc") }, { key: "date", label: t("col.date"), type: "date" }, { key: "partner", label: t("partners.partner") }, { key: "kind", label: t("col.type") },
        { key: "amount", label: t("col.amount"), type: "money", sum: true }, { key: "status", label: t("col.status"), type: "badge" },
        ...(write
          ? crudCols(t, "/partners", {
              action: cancelPartnerTx,
              confirm: t("common.confirmCancel"),
              showKey: "can_cancel",
            }).filter((c) => c.type !== "editLink")
          : []),
      ]} rows={txs.map((x) => ({ ...x, kind: t("ptx." + x.kind) }))} />
      </PageSection>
    </div>
  );
}
