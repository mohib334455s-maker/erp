import { sql } from "drizzle-orm";
import { q } from "./server";

export type Bal = { code: string; name: string; name_en: string; type: string; debit: number; credit: number };

export async function balances(from = "0001-01-01", to = "9999-12-31") {
  return q<Bal>(sql`
    select a.code, a.name, a.name_en, a.type,
      coalesce(sum(x.debit),0)::float8 debit, coalesce(sum(x.credit),0)::float8 credit
    from accounts a
    left join (
      select l.account_id, l.debit, l.credit from journal_lines l
      join journal_entries e on e.id = l.entry_id where e.date >= ${from} and e.date <= ${to}
    ) x on x.account_id = a.id
    group by a.id order by a.code`);
}

export const bal = (b: Bal[], code: string) => {
  const r = b.find((x) => x.code === code);
  return r ? r.debit - r.credit : 0;
};

export async function partyNets(type?: string) {
  return q<{ id: number; name: string; type: string; phone: string | null; image: string | null; net: number }>(sql`
    select p.id, p.name, p.type, p.phone, p.image, coalesce(sum(l.debit - l.credit),0)::float8 net
    from parties p
    left join journal_lines l on l.party_id = p.id
      and l.account_id in (select id from accounts where code in ('1100','2010','1030','2030'))
    where p.active ${type ? sql`and p.type = ${type}` : sql`and true`}
    group by p.id order by p.name`);
}

export async function stockByProduct() {
  return q<{ id: number; code: string; name: string; unit: string; min_stock: number; qty: number; value: number; image: string | null; category: string | null }>(sql`
    select p.id, p.code, p.name, p.unit, p.min_stock::float8 min_stock, p.image, c.name category,
      coalesce(sum(i.remaining_qty) filter (where i.received),0)::float8 qty,
      coalesce(sum(i.remaining_qty * i.unit_cost) filter (where i.received),0)::float8 value
    from products p
    left join categories c on c.id = p.category_id
    left join purchase_items i on i.product_id = p.id
    where p.active
    group by p.id, c.name order by p.name`);
}

export async function options(kind: "products" | "parties" | "shipments" | "currencies", type?: string) {
  if (kind === "products") return (await q<{ id: number; name: string }>(sql`select id, name from products where active order by name`)).map((r) => ({ value: r.id, label: r.name }));
  if (kind === "shipments") return (await q<{ id: number; label: string }>(sql`select sh.id, trim(both ' — ' from concat_ws(' — ', nullif(pa.name,''), nullif(sh.country,''), to_char(sh.purchase_date,'YYYY-MM-DD'))) label from shipments sh left join parties pa on pa.id=sh.supplier_id order by sh.id desc`)).map((r) => ({ value: r.id, label: r.label || "—" }));
  if (kind === "currencies") return (await q<{ code: string; name: string }>(sql`select code, name from currencies where active order by is_base desc, code`)).map((r) => ({ value: r.code, label: `${r.code} — ${r.name}` }));
  const rows = await q<{ id: number; name: string }>(type ? sql`select id, name from parties where active and type = ${type} order by name` : sql`select id, name from parties where active order by name`);
  return rows.map((r) => ({ value: r.id, label: r.name }));
}
