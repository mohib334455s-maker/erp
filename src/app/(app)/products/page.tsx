import { sql } from "drizzle-orm";
import { getT, guard, q } from "@/lib/server";
import { stockByProduct } from "@/lib/queries";
import { PageHeader } from "@/components/ui";
import DataTable from "@/components/DataTable";
import { FormModal, type Field } from "@/components/Forms";
import { deactivateProduct, saveProduct } from "@/actions/catalog";
import { crudCols } from "@/lib/crud-cols";
import { UNITS } from "@/lib/fmt";

export const dynamic = "force-dynamic";

export async function productFields(t: (k: string) => string): Promise<Field[]> {
  const cats = await q<{ id: number; name: string }>(sql`select id, name from categories order by name`);
  return [
    { name: "name", label: t("col.name"), required: true },
    { name: "code", label: t("prod.code"), hint: t("prod.codeHint") },
    { name: "barcode", label: t("prod.barcode") },
    { name: "categoryId", label: t("prod.category"), type: "select", blank: true, options: cats.map((c) => ({ value: c.id, label: c.name })) },
    { name: "newCategory", label: t("prod.newCategory") },
    { name: "unit", label: t("prod.unit"), type: "select", options: UNITS.map((u) => ({ value: u, label: t("unit." + u) })) },
    { name: "sellPrice", label: t("prod.sellPrice"), type: "number", def: 0 },
    { name: "minStock", label: t("prod.minStock"), type: "number", def: 0 },
    { name: "description", label: t("prod.description"), type: "textarea" },
    { name: "image", label: t("prod.image"), type: "image" },
  ];
}

export default async function ProductsPage() {
  const { write } = await guard("products");
  const { t } = await getT();
  const stock = await stockByProduct();
  const avg = await q<{ product_id: number; avg: number }>(sql`select product_id, (sum(total_cost)/nullif(sum(qty),0))::float8 avg from purchase_items i join purchases p on p.id=i.purchase_id where p.status='active' group by product_id`);
  const rows = stock.map((p) => ({
    id: p.id, code: p.code, name: p.name, category: p.category, unit: t("unit." + p.unit), qty: p.qty, value: p.value,
    avg: avg.find((a) => a.product_id === p.id)?.avg ?? 0, min: p.min_stock,
    state: p.qty <= 0 ? "out_of_stock" : p.min_stock > 0 && p.qty <= p.min_stock ? "low" : "in_stock",
    can_delete: p.qty <= 0,
  }));
  return (
    <div>
      <PageHeader title={t("nav.products")}>
        {write && <FormModal label={t("prod.new")} fields={await productFields(t)} action={saveProduct} />}
      </PageHeader>
      <DataTable exportName="products" title={t("nav.products")}
        filters={[{ key: "state", label: t("col.status"), options: ["in_stock", "low", "out_of_stock"].map((v) => ({ value: v, label: t("st." + v) })) }]}
        columns={[
          { key: "name", label: t("col.name"), type: "link", href: "/products/{id}" },
          { key: "code", label: t("prod.code") },
          { key: "category", label: t("prod.category"), hide: true },
          { key: "unit", label: t("prod.unit"), hide: true },
          { key: "qty", label: t("col.stock"), type: "qty", sum: true },
          { key: "avg", label: t("prod.avgCost"), type: "money" },
          { key: "value", label: t("col.value"), type: "money", sum: true },
          { key: "state", label: t("col.status"), type: "badge" },
          ...(write ? crudCols(t, "/products/{id}", undefined, { action: deactivateProduct, confirm: t("common.confirmDelete"), showKey: "can_delete" }) : []),
        ]}
        rows={rows} />
    </div>
  );
}
