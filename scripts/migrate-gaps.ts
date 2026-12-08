/** @deprecated Use drizzle migrations (`npm run db:migrate`). Kept for one-off brownfield DBs created before Phase 4. */
import { config } from "dotenv";
import { resolve } from "path";
config({ path: resolve(process.cwd(), ".env") });

async function main() {
  const { db } = await import("../src/db");
  const { sql } = await import("drizzle-orm");
  const stmts = [
    `alter table parties add column if not exists credit_limit numeric(18,4) not null default 0`,
    `alter table products add column if not exists barcode text`,
    `alter table products add column if not exists sell_price numeric(18,4) not null default 0`,
    `alter table payments add column if not exists export_id integer references export_orders(id)`,
    `alter table export_items add column if not exists returned_qty numeric(18,3) not null default 0`,
    `alter table export_orders add column if not exists returned_total numeric(18,4) not null default 0`,
    `create table if not exists export_returns (
      id serial primary key,
      doc_no text not null unique,
      export_id integer not null references export_orders(id),
      date date not null,
      reason text,
      amount numeric(18,4) not null default 0,
      refund numeric(18,4) not null default 0,
      account text not null default 'cash',
      cogs_back numeric(18,4) not null default 0,
      created_at timestamp not null default now()
    )`,
    `create table if not exists export_return_items (
      id serial primary key,
      return_id integer not null references export_returns(id),
      export_item_id integer not null references export_items(id),
      qty numeric(18,3) not null default 0,
      amount numeric(18,4) not null default 0
    )`,
    `insert into settings(key, value) values ('locked_to', '') on conflict (key) do nothing`,
  ];
  for (const s of stmts) await db.execute(sql.raw(s));
  console.log("migrate-gaps: ok");
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
