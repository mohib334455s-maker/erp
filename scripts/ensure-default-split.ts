/**
 * Ensures two partners and 35/35/20/5/5 profit split on existing databases (idempotent).
 */
import { eq } from "drizzle-orm";
import { db } from "../src/db";
import * as s from "../src/db/schema";

async function main() {
  const partners = await db.select().from(s.partners).where(eq(s.partners.active, true)).orderBy(s.partners.id);
  let p1 = partners[0];
  let p2 = partners[1];
  if (!p1) {
    const [row] = await db.insert(s.partners).values({ name: "شریک اول" }).returning();
    p1 = row;
  }
  if (!p2) {
    const [row] = await db.insert(s.partners).values({ name: "شریک دوم" }).returning();
    p2 = row;
  }
  const sets = await db.select().from(s.splitSets).orderBy(s.splitSets.effectiveFrom);
  const latest = sets[sets.length - 1];
  if (latest) {
    const items = await db.select().from(s.splitItems).where(eq(s.splitItems.setId, latest.id));
    const sum = items.reduce((a, i) => a + Number(i.percent), 0);
    if (items.length >= 5 && Math.abs(sum - 100) < 0.01) {
      console.log("Split already configured:", items.map((i) => `${i.kind}:${i.percent}`).join(", "));
      return;
    }
  }
  const [set] = await db.insert(s.splitSets).values({ effectiveFrom: new Date().toISOString().slice(0, 10), note: "default 35/35/20/5/5" }).returning();
  await db.insert(s.splitItems).values([
    { setId: set.id, kind: "partner", partnerId: p1.id, label: p1.name, percent: 35 },
    { setId: set.id, kind: "partner", partnerId: p2.id, label: p2.name, percent: 35 },
    { setId: set.id, kind: "capital", label: "capital", percent: 20 },
    { setId: set.id, kind: "expense", label: "expense", percent: 5 },
    { setId: set.id, kind: "charity", label: "charity", percent: 5 },
  ]);
  console.log("Applied default partner split 35/35/20/5/5");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});