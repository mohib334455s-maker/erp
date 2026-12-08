import Link from "next/link";
import { sql } from "drizzle-orm";
import { getT, guard, q } from "@/lib/server";
import { bal, balances, options } from "@/lib/queries";
import { Card, PageHeader, PageSection, Stat, StatGrid } from "@/components/ui";
import DataTable from "@/components/DataTable";
import { FormModal } from "@/components/Forms";
import ManualJournalForm from "@/components/ManualJournalForm";
import { cancelPayment, createPayment } from "@/actions/trading";
import { crudCols } from "@/lib/crud-cols";

export const dynamic = "force-dynamic";

export default async function AccountingPage() {
  const { write } = await guard("accounting");
  const { t } = await getT();
  const b = await balances();
  const pays = await q(sql`
    select p.id, p.doc_no, p.date, p.party_id, pa.name party, p.kind, p.amount::float8 amount, p.account, p.status, (p.status='active') can_cancel
    from payments p join parties pa on pa.id=p.party_id order by p.date desc, p.id desc limit 100`);
  const entries = await q(sql`
    select e.id, e.doc_no, e.date, e.memo, e.ref_type, (select sum(debit) from journal_lines where entry_id=e.id)::float8 amount, e.reversed
    from journal_entries e order by e.id desc limit 60`);
  const accounts = await q<{ code: string; name: string; name_en: string }>(sql`select code, name, name_en from accounts order by code`);
  const links = [
    ["journal", "acct.journal"], ["ledger", "acct.ledger"], ["trial", "acct.trial"], ["income", "acct.income"], ["balance", "acct.balance"], ["cashflow", "rep.cashflow"],
  ];
  return (
    <div>
      <PageHeader title={t("nav.accounting")}>
        {write && (
          <>
            <FormModal label={t("party.payment")} action={createPayment} fields={[
              { name: "partyId", label: t("party.party"), type: "select", required: true, options: await options("parties") },
              { name: "kind", label: t("col.type"), type: "select", options: [{ value: "receipt", label: t("pay.receipt") }, { value: "payment", label: t("pay.payment") }] },
              { name: "amount", label: t("col.amount"), type: "number", required: true },
              { name: "account", label: t("pay.account"), type: "select", options: [{ value: "cash", label: t("acc.cash") }, { value: "bank", label: t("acc.bank") }] },
              { name: "date", label: t("col.date"), type: "date", def: "today", required: true },
              { name: "note", label: t("col.notes") },
            ]} />
            <ManualJournalForm accounts={accounts.map((a) => ({ code: a.code, name: `${a.code} — ${a.name}` }))} />
          </>
        )}
      </PageHeader>
      <PageSection className="!mt-0">
        <StatGrid>
          <Stat label={t("acc.cash")} value={bal(b, "1010")} />
          <Stat label={t("acc.bank")} value={bal(b, "1020")} />
          <Stat label={t("acc.exchangers")} value={bal(b, "1030")} />
          <Stat label={t("acct.receivable")} value={bal(b, "1100")} tone="amber" />
          <Stat label={t("acct.payable")} value={-(bal(b, "2010") + bal(b, "2030"))} tone="red" />
          <Stat label={t("dash.inventoryValue")} value={bal(b, "1200") + bal(b, "1210")} />
          <Stat label={t("acct.capitalAcc")} value={-bal(b, "3010") - bal(b, "3020") - bal(b, "3025")} tone="teal" />
          <Stat label={t("partners.drawings")} value={bal(b, "3030")} />
        </StatGrid>
      </PageSection>
      <Card title={t("acct.reports")} className="mt-4 border-sky-100 bg-gradient-to-br from-white to-sky-50/30">
        <div className="flex flex-wrap gap-2">
          {links.map(([k, label]) => <Link key={k} href={`/reports/${k}`} className="btn border-sky-200 text-sky-800 hover:bg-sky-50">{t(label)}</Link>)}
        </div>
      </Card>
      <PageSection title={t("acct.receipts")}>
      <DataTable exportName="payments" columns={[
        { key: "doc_no", label: t("col.doc") }, { key: "date", label: t("col.date"), type: "date" },
        { key: "party", label: t("party.party"), type: "link", href: "/parties/{party_id}" },
        { key: "kind", label: t("col.type") }, { key: "amount", label: t("col.amount"), type: "money" }, { key: "account", label: t("pay.account"), hide: true },
        { key: "status", label: t("col.status"), type: "badge" },
        ...(write
          ? crudCols(t, "/accounting", {
              action: cancelPayment,
              confirm: t("common.confirmCancel"),
              showKey: "can_cancel",
            }).filter((c) => c.type !== "editLink")
          : []),
      ]} rows={pays.map((p) => ({ ...p, kind: t("pay." + p.kind), account: t("acc." + p.account) }))} />
      </PageSection>
      <PageSection title={t("acct.journal")}>
      <DataTable exportName="journal" columns={[
        { key: "doc_no", label: t("col.doc") }, { key: "date", label: t("col.date"), type: "date" }, { key: "memo", label: t("col.desc") },
        { key: "ref_type", label: t("acct.source") }, { key: "amount", label: t("col.amount"), type: "money" },
      ]} rows={entries.map((e) => ({ ...e, ref_type: t("ref." + e.ref_type) }))} />
      </PageSection>
    </div>
  );
}
