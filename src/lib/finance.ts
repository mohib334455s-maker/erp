import { sql } from "drizzle-orm";
import { q } from "./server";

// Net profit from the general ledger (revenue - expenses) in a date range
export async function netProfit(from: string, to: string) {
  const r = await q<{ v: number }>(sql`
    select coalesce(sum(l.credit - l.debit),0)::float8 v
    from journal_lines l
    join accounts a on a.id = l.account_id
    join journal_entries e on e.id = l.entry_id
    where a.type in ('revenue','expense') and e.date >= ${from} and e.date <= ${to}`);
  return Math.round((r[0]?.v ?? 0) * 100) / 100;
}

export async function distributedTotal() {
  const r = await q<{ v: number }>(sql`select coalesce(sum(amount),0)::float8 v from distributions where status='final'`);
  return r[0]?.v ?? 0;
}

export async function splitSetFor(date: string) {
  const sets = await q<{ id: number; effective_from: string }>(
    sql`select id, effective_from from split_sets where effective_from <= ${date} order by effective_from desc, id desc limit 1`,
  );
  if (!sets[0]) return null;
  const items = await q<{ id: number; kind: string; partner_id: number | null; label: string; percent: number }>(
    sql`select id, kind, partner_id, label, percent from split_items where set_id=${sets[0].id} order by id`,
  );
  return { id: sets[0].id, effectiveFrom: sets[0].effective_from, items };
}
