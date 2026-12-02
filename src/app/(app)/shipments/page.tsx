import { sql } from "drizzle-orm";
import { getT, guard, q } from "@/lib/server";
import { options } from "@/lib/queries";
import { PageHeader } from "@/components/ui";
import DataTable from "@/components/DataTable";
import { FormModal } from "@/components/Forms";
import { createShipment } from "@/actions/purchasing";
import { crudCols } from "@/lib/crud-cols";
import { SHIPMENT_STATUSES } from "@/lib/fmt";

export const dynamic = "force-dynamic";

export default async function ShipmentsPage() {
  const { write } = await guard("shipments");
  const { t } = await getT();
  const rows = await q(sql`
    select sh.id, sh.no, sh.country, pa.name supplier, sh.purchase_date, sh.ship_date, sh.arrive_date, sh.status,
      coalesce(sum(i.total_cost),0)::float8 value
    from shipments sh left join parties pa on pa.id=sh.supplier_id
    left join purchases p on p.shipment_id=sh.id and p.status='active' left join purchase_items i on i.purchase_id=p.id
    group by sh.id, pa.name order by sh.id desc`);
  return (
    <div>
      <PageHeader title={t("nav.shipments")}>
        {write && <FormModal label={t("ship.new")} action={createShipment} redirect="/shipments/{id}" fields={[
          { name: "no", label: t("ship.no"), hint: t("ship.noHint") },
          { name: "country", label: t("col.country") },
          { name: "supplierId", label: t("col.supplier"), type: "select", blank: true, options: await options("parties", "supplier") },
          { name: "purchaseDate", label: t("ship.purchaseDate"), type: "date", def: "today" },
          { name: "shipDate", label: t("ship.shipDate"), type: "date" },
          { name: "arriveDate", label: t("ship.arriveDate"), type: "date" },
          { name: "notes", label: t("col.notes"), type: "textarea" },
        ]} />}
      </PageHeader>
      <DataTable exportName="shipments" title={t("nav.shipments")}
        filters={[{ key: "status", label: t("col.status"), options: SHIPMENT_STATUSES.map((v) => ({ value: v, label: t("st." + v) })) }]}
        columns={[
          { key: "no", label: t("ship.no"), type: "link", href: "/shipments/{id}" },
          { key: "country", label: t("col.country") },
          { key: "supplier", label: t("col.supplier"), hide: true },
          { key: "purchase_date", label: t("ship.purchaseDate"), type: "date", hide: true },
          { key: "ship_date", label: t("ship.shipDate"), type: "date", hide: true },
          { key: "arrive_date", label: t("ship.arriveDate"), type: "date", hide: true },
          { key: "value", label: t("ship.totalCost"), type: "money", sum: true },
          { key: "status", label: t("col.status"), type: "badge" },
          ...(write ? crudCols(t, "/shipments/{id}") : []),
        ]}
        rows={rows} />
    </div>
  );
}
