import Link from "next/link";
import { sql } from "drizzle-orm";
import { Plus } from "lucide-react";
import { getT, guard, q } from "@/lib/server";
import { PageHeader, PageSection, Stat, StatGrid } from "@/components/ui";
import DataTable from "@/components/DataTable";
import DocWindow from "@/components/DocWindow";
import DocForm from "@/components/DocForm";
import { loadDocData } from "@/lib/docdata";
import { cancelSale, createSale } from "@/actions/trading";
import { crudCols } from "@/lib/crud-cols";

export const dynamic = "force-dynamic";

export default async function SalesPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const { write } = await guard("sales");
  const { t } = await getT();
  const sp = await searchParams;
  const adding = write && sp.add === "1";
  const doc = adding ? await loadDocData("sale") : null;
  const rows = await q(sql`
    select s.id, s.doc_no, s.date, coalesce(c.name, '—') customer, s.total::float8 total, s.discount::float8 discount, s.paid::float8 paid,
      (s.total - s.returned_total - s.paid)::float8 remaining, s.profit::float8 profit, s.method, s.status, (s.status='active') can_cancel
    from sales s left join parties c on c.id=s.customer_id order by s.date desc, s.id desc`);
  const act = rows.filter((r) => r.status === "active");
  return (
    <div>
      <PageHeader title={t("nav.sales")}>
        {write && <Link href="/sales?add=1" className="btn btn-primary"><Plus size={16} /> {t("sale.new")}</Link>}
      </PageHeader>
      <PageSection className="!mt-0">
        <StatGrid>
          <Stat label={t("col.total")} value={act.reduce((a, r) => a + r.total, 0)} tone="teal" />
          <Stat label={t("col.paid")} value={act.reduce((a, r) => a + r.paid, 0)} tone="green" />
          <Stat label={t("col.remaining")} value={act.reduce((a, r) => a + r.remaining, 0)} tone="amber" />
          <Stat label={t("col.profit")} value={act.reduce((a, r) => a + r.profit, 0)} tone="navy" />
        </StatGrid>
      </PageSection>
      <PageSection title={t("nav.sales")}>
      <DataTable exportName="sales" title={t("nav.sales")}
        filters={[
          { key: "method", label: t("sale.method"), options: ["cash", "credit"].map((v) => ({ value: v, label: t("sale." + v) })) },
          { key: "status", label: t("col.status"), options: ["active", "cancelled"].map((v) => ({ value: v, label: t("st." + v) })) },
        ]}
        columns={[
          { key: "doc_no", label: t("col.doc"), type: "link", href: "/sales/{id}" },
          { key: "date", label: t("col.date"), type: "date" },
          { key: "customer", label: t("col.customer") },
          { key: "total", label: t("col.total"), type: "money", sum: true },
          { key: "paid", label: t("col.paid"), type: "money", sum: true },
          { key: "remaining", label: t("col.remaining"), type: "money", sum: true },
          { key: "status", label: t("col.status"), type: "badge" },
          ...(write ? crudCols(t, "/sales/{id}", { action: cancelSale, confirm: t("common.confirmCancel") }) : []),
        ]}
        rows={rows} />
      </PageSection>
      {doc && (
        <DocWindow title={t("sale.new")} closeHref="/sales">
          <DocForm mode="sale" action={createSale} redirectBase="/sales" {...doc} />
        </DocWindow>
      )}
    </div>
  );
}
