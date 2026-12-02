import Link from "next/link";
import { sql } from "drizzle-orm";
import { getT, guard, q } from "@/lib/server";
import { PageHeader, PageSection, Stat, StatGrid } from "@/components/ui";
import DataTable from "@/components/DataTable";
import DocWindow from "@/components/DocWindow";
import DocForm from "@/components/DocForm";
import { loadDocData } from "@/lib/docdata";
import { cancelPurchase, createPurchase } from "@/actions/purchasing";
import { crudCols } from "@/lib/crud-cols";
import { Plus } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function PurchasesPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const { write } = await guard("purchases");
  const { t } = await getT();
  const sp = await searchParams;
  const doc = write && sp.add === "1" ? await loadDocData("purchase") : null;
  const rows = await q(sql`
    select p.id, p.doc_no, p.date, pa.name supplier, sh.no shipment, p.currency, p.total_foreign::float8 total_foreign, p.rate::float8 rate,
      p.goods_afn::float8 goods, p.total_afn::float8 landed, p.payment_status, p.shipping_status, p.status, (p.status='active') can_cancel
    from purchases p join parties pa on pa.id=p.supplier_id join shipments sh on sh.id=p.shipment_id order by p.date desc, p.id desc`);
  const act = rows.filter((r) => r.status === "active");
  return (
    <div>
      <PageHeader title={t("nav.purchases")}>
        {write && <Link href="/purchases?add=1" className="btn btn-primary"><Plus size={16} /> {t("pur.new")}</Link>}
      </PageHeader>
      <PageSection className="!mt-0">
        <StatGrid>
          <Stat label={t("pur.goodsAfn")} value={act.reduce((a, r) => a + r.goods, 0)} tone="teal" />
          <Stat label={t("pur.landed")} value={act.reduce((a, r) => a + r.landed, 0)} tone="navy" />
          <Stat label={t("nav.purchases")} value={act.length} money={false} sub={t("st.active")} />
          <Stat label={t("pur.payStatus")} value={act.filter((r) => r.payment_status === "unpaid").length} money={false} tone="amber" sub={t("st.unpaid")} />
        </StatGrid>
      </PageSection>
      <PageSection title={t("nav.purchases")}>
      <DataTable exportName="purchases" title={t("nav.purchases")}
        filters={[
          { key: "payment_status", label: t("pur.payStatus"), options: ["unpaid", "partial", "paid"].map((v) => ({ value: v, label: t("st." + v) })) },
          { key: "status", label: t("col.status"), options: ["active", "cancelled"].map((v) => ({ value: v, label: t("st." + v) })) },
        ]}
        columns={[
          { key: "doc_no", label: t("col.doc"), type: "link", href: "/purchases/{id}" },
          { key: "date", label: t("col.date"), type: "date" },
          { key: "supplier", label: t("col.supplier") },
          { key: "shipment", label: t("col.shipment"), hide: true },
          { key: "currency", label: t("col.currency"), hide: true },
          { key: "total_foreign", label: t("pur.foreignTotal"), type: "money", hide: true },
          { key: "rate", label: t("col.rate"), type: "money", hide: true },
          { key: "goods", label: t("pur.goodsAfn"), type: "money", sum: true },
          { key: "landed", label: t("pur.landed"), type: "money", sum: true },
          { key: "payment_status", label: t("pur.payStatus"), type: "badge" },
          { key: "shipping_status", label: t("pur.shipStatus"), type: "badge" },
          { key: "status", label: t("col.status"), type: "badge" },
          ...(write ? crudCols(t, "/purchases/{id}", { action: cancelPurchase, confirm: t("common.confirmCancel") }) : []),
        ]}
        rows={rows} />
      </PageSection>
      {doc && (
        <DocWindow title={t("pur.new")} closeHref="/purchases">
          <DocForm mode="purchase" action={createPurchase} redirectBase="/purchases" {...doc} />
        </DocWindow>
      )}
    </div>
  );
}
