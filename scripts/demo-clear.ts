import { config } from "dotenv";
import { resolve } from "path";

config({ path: resolve(process.cwd(), ".env") });

const DEMO_CATS = ["خوراکه", "نوشیدنی و روغن", "پارچه و پوشاک", "برقی", "ساختمانی"];

export async function clearDemoData() {
  const { db } = await import("../src/db");
  const { sql } = await import("drizzle-orm");

  const pur = sql`(select id from purchases where idem_key like 'demo-%')`;
  const sal = sql`(select id from sales where idem_key like 'demo-%')`;
  const exo = sql`(select id from export_orders where idem_key like 'demo-%')`;
  const exp = sql`(select id from expenses where idem_key like 'demo-%')`;
  const exc = sql`(select id from exchange_tx where idem_key like 'demo-%')`;
  const dmProd = sql`(select id from products where code like 'DM-%')`;
  const demoShip = sql`(select id from shipments where notes = 'نمایشی')`;
  const demoParty = sql`(select id from parties where notes = 'نمایشی')`;

  await db.transaction(async (tx) => {
    await tx.execute(sql`
      delete from consumptions where
        (ref_type = 'sale' and item_id in (select id from sale_items where sale_id in ${sal}))
        or (ref_type = 'export' and item_id in (select id from export_items where export_id in ${exo}))
        or lot_id in (select id from purchase_items where purchase_id in ${pur})`);

    await tx.execute(sql`delete from sale_return_items where return_id in (select id from sale_returns where sale_id in ${sal})`);
    await tx.execute(sql`delete from sale_returns where sale_id in ${sal}`);
    await tx.execute(sql`delete from export_return_items where return_id in (select id from export_returns where export_id in ${exo})`);
    await tx.execute(sql`delete from export_returns where export_id in ${exo}`);

    await tx.execute(sql`
      delete from journal_lines where entry_id in (
        select id from journal_entries where
          (ref_type = 'purchase' and ref_id in ${pur})
          or (ref_type = 'sale' and ref_id in ${sal})
          or (ref_type = 'export' and ref_id in ${exo})
          or (ref_type = 'expense' and ref_id in ${exp})
          or (ref_type = 'exchange' and ref_id in ${exc})
      )`);
    await tx.execute(sql`
      delete from journal_entries where
        (ref_type = 'purchase' and ref_id in ${pur})
        or (ref_type = 'sale' and ref_id in ${sal})
        or (ref_type = 'export' and ref_id in ${exo})
        or (ref_type = 'expense' and ref_id in ${exp})
        or (ref_type = 'exchange' and ref_id in ${exc})`);

    await tx.execute(sql`delete from expense_allocs where expense_id in ${exp}`);
    await tx.execute(sql`delete from sale_items where sale_id in ${sal}`);
    await tx.execute(sql`delete from sales where idem_key like 'demo-%'`);
    await tx.execute(sql`delete from export_items where export_id in ${exo}`);
    await tx.execute(sql`delete from export_orders where idem_key like 'demo-%'`);
    await tx.execute(sql`delete from expenses where idem_key like 'demo-%'`);
    await tx.execute(sql`delete from exchange_tx where idem_key like 'demo-%'`);

    await tx.execute(sql`delete from stock_movements where lot_id in (select id from purchase_items where purchase_id in ${pur})`);
    await tx.execute(sql`delete from stock_movements where product_id in ${dmProd}`);
    await tx.execute(sql`delete from purchase_items where purchase_id in ${pur}`);
    await tx.execute(sql`delete from purchases where idem_key like 'demo-%'`);
    await tx.execute(sql`delete from shipment_history where shipment_id in ${demoShip}`);
    await tx.execute(sql`delete from shipments where notes = 'نمایشی'`);
    await tx.execute(sql`delete from freight_rates where product_id in ${dmProd}`);
    await tx.execute(sql`delete from products where code like 'DM-%'`);
    await tx.execute(sql`delete from partner_tx where idem_key like 'demo-partner-%'`);
    await tx.execute(sql`delete from partners where name like 'دمو-%'`);
    await tx.execute(sql`delete from parties where notes = 'نمایشی'`);

    for (const name of DEMO_CATS) {
      await tx.execute(sql`
        delete from categories where name = ${name}
        and not exists (select 1 from products where category_id = categories.id)`);
    }

    await tx.execute(sql`delete from settings where key = 'demo_pack'`);
  });
}

async function main() {
  await clearDemoData();
  console.log("demo cleared");
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});