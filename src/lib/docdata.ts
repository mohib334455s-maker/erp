import { sql } from "drizzle-orm";
import { q } from "./server";
import { options, stockByProduct } from "./queries";
import type { ProductInfo } from "@/components/DocForm";

export async function loadDocData(mode: "purchase" | "sale" | "export") {
  const stock = await stockByProduct();
  const last = await q<{ product_id: number; price: number }>(sql`
    select distinct on (si.product_id) si.product_id, si.unit_price::float8 price from sale_items si join sales s on s.id=si.sale_id
    where s.status='active' order by si.product_id, s.date desc, si.id desc`);
  const fr = await q<{ product_id: number; rate: number; unit: string; weight_kg: number; other_cost: number }>(sql`
    select distinct on (product_id) product_id, rate::float8, unit, weight_kg::float8, other_cost::float8 from freight_rates
    where effective_from <= current_date order by product_id, effective_from desc, id desc`);
  const products: ProductInfo[] = stock.map((p) => {
    const f = fr.find((x) => x.product_id === p.id);
    return {
      id: p.id, name: p.name, unit: p.unit, stock: p.qty, lastPrice: last.find((l) => l.product_id === p.id)?.price ?? 0,
      freight: f ? { rate: f.rate, unit: f.unit, weightKg: f.weight_kg, other: f.other_cost } : undefined,
    };
  });
  const cp = await q<{ customer_id: number; product_id: number; price: number }>(sql`
    select distinct on (s.customer_id, si.product_id) s.customer_id, si.product_id, si.unit_price::float8 price
    from sale_items si join sales s on s.id=si.sale_id where s.status='active' and s.customer_id is not null
    order by s.customer_id, si.product_id, s.date desc, si.id desc`);
  const customerPrices: Record<string, number> = {};
  for (const c of cp) customerPrices[`${c.customer_id}:${c.product_id}`] = c.price;
  const cur = await q<{ code: string; name: string; rate: number | null }>(sql`
    select c.code, c.name, (select rate::float8 from exchange_rates r where r.currency=c.code order by effective_date desc, id desc limit 1) rate
    from currencies c where c.active order by c.is_base desc, c.code`);
  const currencies = cur.map((c) => ({ code: c.code, label: `${c.code} — ${c.name}`, rate: c.code === "AFN" ? 1 : c.rate ?? 0 }));
  const partyType = mode === "purchase" ? "supplier" : mode === "sale" ? "customer" : "foreign_buyer";
  return {
    products, customerPrices, currencies,
    parties: await options("parties", partyType),
    exchangers: mode === "purchase" ? await options("parties", "exchanger") : [],
    shipments: mode === "purchase" ? await options("shipments") : [],
  };
}
