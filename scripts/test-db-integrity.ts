import { config } from "dotenv";
import { resolve } from "path";
config({ path: resolve(process.cwd(), ".env") });

function assert(cond: unknown, msg: string) {
  if (!cond) throw new Error(msg);
}

async function scalar(query: string): Promise<number> {
  const { db } = await import("../src/db");
  const { sql } = await import("drizzle-orm");
  const r = await db.execute(sql.raw(query));
  const rows = (r as unknown as { rows?: { n: number | string }[] }).rows;
  return Number(rows?.[0]?.n ?? 0);
}

async function main() {
  const unbalanced = await scalar(`
    select count(*)::int n from (
      select entry_id, sum(debit)::numeric - sum(credit)::numeric diff
      from journal_lines group by entry_id
    ) t where abs(diff) > 0.01
  `);
  assert(unbalanced === 0, `unbalanced journal entries: ${unbalanced}`);

  const negRemain = await scalar(`select count(*)::int n from purchase_items where remaining_qty < -0.0001`);
  assert(negRemain === 0, `negative remaining_qty: ${negRemain}`);

  const dupIdem = await scalar(`
    select count(*)::int n from (
      select idem_key from sales where idem_key is not null group by idem_key having count(*) > 1
      union all
      select idem_key from purchases where idem_key is not null group by idem_key having count(*) > 1
      union all
      select idem_key from export_orders where idem_key is not null group by idem_key having count(*) > 1
    ) x
  `);
  assert(dupIdem === 0, `duplicate idem_key: ${dupIdem}`);

  const badStatus = await scalar(`
    select count(*)::int n from (
      select id from sales where status not in ('active','cancelled')
      union all select id from purchases where status not in ('active','cancelled')
      union all select id from export_orders where status not in ('active','cancelled')
      union all select id from expenses where status not in ('active','cancelled')
    ) x
  `);
  assert(badStatus === 0, `invalid commercial status: ${badStatus}`);

  console.log("test-db-integrity: ok");
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});