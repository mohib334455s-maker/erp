import { sql } from "drizzle-orm";
import { getT, guard, q } from "@/lib/server";
import { options } from "@/lib/queries";
import { Card, PageHeader, PageSection, Stat, StatGrid } from "@/components/ui";
import DataTable from "@/components/DataTable";
import { FormModal } from "@/components/Forms";
import { cancelExpense, createExpense, payExpense } from "@/actions/purchasing";
import { crudCols } from "@/lib/crud-cols";
import { EXPENSE_CATS, monthStart } from "@/lib/fmt";

export const dynamic = "force-dynamic";

export default async function ExpensesPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const { write } = await guard("expenses");
  const { t } = await getT();
  const sp = await searchParams;
  const rows = await q(sql`
    select e.id, e.doc_no, e.date, e.category, e.scope, coalesce(ps.name,'—') shipment, coalesce(v.name,'—') vendor, e.description,
      e.amount::float8 amount, e.paid_amount::float8 paid, (e.amount - e.paid_amount)::float8 remaining, e.auto, e.status,
      (e.status='active' and not e.auto) can_cancel
    from expenses e left join shipments sh on sh.id=e.shipment_id left join parties ps on ps.id=sh.supplier_id left join parties v on v.id=e.vendor_id order by e.date desc, e.id desc`);
  const act = rows.filter((r) => r.status === "active");
  const month = act.filter((r) => r.date >= monthStart());
  const unpaid = act.filter((r) => r.remaining > 0.004).map((r) => ({ value: r.id, label: `${String(r.date).slice(0, 10)} — ${t("cat." + r.category)} (${r.remaining})` }));
  const catOpts = EXPENSE_CATS.map((c) => ({ value: c, label: t("cat." + c) }));
  const acct = [{ value: "cash", label: t("acc.cash") }, { value: "bank", label: t("acc.bank") }];
  return (
    <div>
      <PageHeader title={t("nav.expenses")}>
        {write && (
          <>
            {unpaid.length > 0 && (
              <FormModal variant="plain" label={t("exp.payRemaining")} action={payExpense} fields={[
                { name: "id", label: t("exp.expense"), type: "select", options: unpaid },
                { name: "amount", label: t("col.amount"), type: "number", required: true },
                { name: "account", label: t("pay.account"), type: "select", options: acct },
                { name: "date", label: t("col.date"), type: "date", def: "today" },
              ]} />
            )}
            <FormModal label={t("exp.new")} autoOpen={sp.new === "1"} action={createExpense} fields={[
              { name: "scope", label: t("exp.scope"), type: "select", options: [{ value: "general", label: t("exp.general") }, { value: "shipment", label: t("exp.shipmentScope") }], hint: t("exp.scopeHint") },
              { name: "shipmentId", label: t("col.shipment"), type: "select", blank: true, options: await options("shipments"), hint: t("exp.shipmentHint") },
              { name: "category", label: t("exp.category"), type: "select", options: catOpts },
              { name: "amount", label: t("col.amount"), type: "number", required: true },
              { name: "paidAmount", label: t("col.paid"), type: "number", hint: t("exp.paidHint") },
              { name: "payAccount", label: t("pay.account"), type: "select", options: acct },
              { name: "vendorId", label: t("exp.vendor"), type: "select", blank: true, options: await options("parties") },
              { name: "date", label: t("col.date"), type: "date", def: "today", required: true },
              { name: "description", label: t("col.desc"), type: "textarea" },
            ]} />
          </>
        )}
      </PageHeader>
      <PageSection className="!mt-0">
        <StatGrid>
          <Stat label={t("dash.monthExpenses")} value={month.reduce((a, r) => a + r.amount, 0)} />
          <Stat label={t("exp.generalTotal")} value={act.filter((r) => r.scope === "general").reduce((a, r) => a + r.amount, 0)} tone="amber" />
          <Stat label={t("exp.shipmentTotal")} value={act.filter((r) => r.scope === "shipment").reduce((a, r) => a + r.amount, 0)} tone="teal" />
          <Stat label={t("exp.unpaid")} value={act.reduce((a, r) => a + r.remaining, 0)} tone="red" />
        </StatGrid>
      </PageSection>
      <Card className="mt-4 text-xs text-mute">{t("exp.noDouble")}</Card>
      <PageSection title={t("nav.expenses")}>
        <DataTable exportName="expenses" title={t("nav.expenses")}
          filters={[
            { key: "scope", label: t("exp.scope"), options: [{ value: "general", label: t("exp.general") }, { value: "shipment", label: t("exp.shipmentScope") }] },
            { key: "status", label: t("col.status"), options: ["active", "cancelled"].map((v) => ({ value: v, label: t("st." + v) })) },
          ]}
          columns={[
            { key: "doc_no", label: t("col.doc") }, { key: "date", label: t("col.date"), type: "date" }, { key: "category", label: t("exp.category") },
            { key: "scope", label: t("exp.scope"), hide: true }, { key: "shipment", label: t("col.shipment"), hide: true },
            { key: "vendor", label: t("exp.vendor"), hide: true },
            { key: "amount", label: t("col.amount"), type: "money", sum: true }, { key: "paid", label: t("col.paid"), type: "money", sum: true },
            { key: "remaining", label: t("col.remaining"), type: "money", sum: true }, { key: "status", label: t("col.status"), type: "badge" },
            ...(write
              ? crudCols(t, "/expenses", {
                  action: cancelExpense,
                  confirm: t("common.confirmCancel"),
                  showKey: "can_cancel",
                }).filter((c) => c.type !== "editLink")
              : []),
          ]}
          rows={rows.map((r) => ({ ...r, category: t("cat." + r.category), scope: t(r.scope === "general" ? "exp.general" : "exp.shipmentScope") }))} />
      </PageSection>
    </div>
  );
}
