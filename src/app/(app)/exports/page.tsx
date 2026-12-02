import Link from "next/link";
import { sql } from "drizzle-orm";
import { Plus } from "lucide-react";
import { getT, guard, q } from "@/lib/server";
import { PageHeader, PageSection, Stat, StatGrid } from "@/components/ui";
import DataTable from "@/components/DataTable";
import DocWindow from "@/components/DocWindow";
import DocForm from "@/components/DocForm";
import { loadDocData } from "@/lib/docdata";
import { cancelExport, createExport } from "@/actions/trading";
import { crudCols } from "@/lib/crud-cols";

export const dynamic = "force-dynamic";

export default async function ExportsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const { write } = await guard("exports");
  const { t } = await getT();
  const sp = await searchParams;
  const doc = write && sp.add === "1" ? await loadDocData("export") : null;
  const rows = await q(sql`
    select e.id, e.doc_no, e.date, e.country, b.name buyer, e.currency, e.total_foreign::float8 foreign_total, e.total_afn::float8 total,
      e.received_afn::float8 received, (e.transport_cost_afn + e.other_cost_afn)::float8 costs, e.profit::float8 profit, e.shipping_status, e.status, (e.status='active') can_cancel
    from export_orders e join parties b on b.id=e.buyer_id order by e.date desc, e.id desc`);
  const act = rows.filter((r) => r.status === "active");
  return (
    <div>
      <PageHeader title={t("nav.exports")}>
        {write && <Link href="/exports?add=1" className="btn btn-primary"><Plus size={16} /> {t("exp.new")}</Link>}
      </PageHeader>
      <PageSection className="!mt-0">
        <StatGrid>
          <Stat label={t("col.total")} value={act.reduce((a, r) => a + r.total, 0)} tone="teal" />
          <Stat label={t("exp.costs")} value={act.reduce((a, r) => a + r.costs, 0)} tone="amber" />
          <Stat label={t("col.profit")} value={act.reduce((a, r) => a + r.profit, 0)} tone="green" />
          <Stat label={t("col.paid")} value={act.reduce((a, r) => a + r.received, 0)} tone="navy" />
        </StatGrid>
      </PageSection>
      <PageSection title={t("nav.exports")}>
      <DataTable exportName="exports" title={t("nav.exports")}
        filters={[{ key: "shipping_status", label: t("exp.shipStatus"), options: ["preparing", "shipped", "arrived"].map((v) => ({ value: v, label: t("st." + v) })) }]}
        columns={[
          { key: "doc_no", label: t("col.doc"), type: "link", href: "/exports/{id}" },
          { key: "date", label: t("col.date"), type: "date" },
          { key: "buyer", label: t("exp.buyer") },
          { key: "country", label: t("col.country"), hide: true },
          { key: "currency", label: t("col.currency"), hide: true },
          { key: "total", label: t("col.total"), type: "money", sum: true },
          { key: "costs", label: t("exp.costs"), type: "money", sum: true, hide: true },
          { key: "profit", label: t("col.profit"), type: "money", sum: true },
          { key: "shipping_status", label: t("exp.shipStatus"), type: "badge" },
          { key: "status", label: t("col.status"), type: "badge" },
          ...(write ? crudCols(t, "/exports/{id}", { action: cancelExport, confirm: t("common.confirmCancel") }) : []),
        ]}
        rows={rows} />
      </PageSection>
      {doc && (
        <DocWindow title={t("exp.new")} closeHref="/exports">
          <DocForm mode="export" action={createExport} redirectBase="/exports" {...doc} />
        </DocWindow>
      )}
    </div>
  );
}
