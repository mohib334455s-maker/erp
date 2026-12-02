import { config } from "dotenv";
import { resolve } from "path";
config({ path: resolve(process.cwd(), ".env") });

function assert(cond: unknown, msg: string) {
  if (!cond) throw new Error(msg);
}

async function main() {
  const { r2, r4 } = await import("../src/lib/fmt");
  assert(Math.abs(r2(10.1 + 0.2) - 10.3) < 0.001, "r2 add");
  assert(typeof r4(1.23456) === "number", "r4 returns number");

  const { AppError, post, assertOpenPeriod, A } = await import("../src/lib/ledger");
  const { db } = await import("../src/db");
  const s = await import("../src/db/schema");
  const { eq, and, sql } = await import("drizzle-orm");

  const prev = (await db.select().from(s.settings).where(eq(s.settings.key, "locked_to")))[0]?.value ?? "";

  await db.insert(s.settings).values({ key: "locked_to", value: "2099-01-01" }).onConflictDoUpdate({
    target: s.settings.key, set: { value: "2099-01-01" },
  });

  let locked = false;
  await db.transaction(async (tx) => {
    try {
      await assertOpenPeriod(tx, "2099-01-01");
    } catch (e) {
      locked = e instanceof AppError && e.key === "err.periodLocked";
    }
  });
  assert(locked, "period lock should reject equal date");

  await db.insert(s.settings).values({ key: "locked_to", value: "" }).onConflictDoUpdate({
    target: s.settings.key, set: { value: "" },
  });

  let unbalanced = false;
  try {
    await db.transaction(async (tx) => {
      await post(tx, {
        date: "2099-06-01", memo: "test unbalanced", refType: "manual", refId: 999001, by: "test",
        lines: [{ code: A.cash, debit: 100 }, { code: A.bank, credit: 50 }],
      });
    });
  } catch (e: any) {
    unbalanced = String(e?.message || e).includes("Unbalanced");
  }
  assert(unbalanced, "unbalanced journal must throw");

  // balanced manual post + reverse cleanup
  await db.transaction(async (tx) => {
    await post(tx, {
      date: "2099-06-02", memo: "test balanced", refType: "manual", refId: 999002, by: "test",
      lines: [{ code: A.cash, debit: 25 }, { code: A.bank, credit: 25 }],
    });
  });
  const [entry] = await db.select().from(s.journalEntries).where(and(eq(s.journalEntries.refType, "manual"), eq(s.journalEntries.refId, 999002)));
  assert(!!entry, "balanced journal should insert");
  const lines = await db.select().from(s.journalLines).where(eq(s.journalLines.entryId, entry.id));
  const d = lines.reduce((a, l) => a + Number(l.debit), 0);
  const c = lines.reduce((a, l) => a + Number(l.credit), 0);
  assert(Math.abs(d - c) < 0.011, "posted lines must balance");

  await db.delete(s.journalLines).where(eq(s.journalLines.entryId, entry.id));
  await db.delete(s.journalEntries).where(eq(s.journalEntries.id, entry.id));

  // FIFO: remaining never negative on demo lots
  const bad = await db.execute(sql`select count(*)::int n from purchase_items where remaining_qty < -0.0001`);
  const n = Number((bad as any).rows?.[0]?.n ?? (bad as any)[0]?.n ?? 0);
  assert(n === 0, "no negative remaining qty");

  await db.insert(s.settings).values({ key: "locked_to", value: prev }).onConflictDoUpdate({
    target: s.settings.key, set: { value: prev },
  });

  console.log("test-core: ok");
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
