import { db } from "@/db";
import * as s from "@/db/schema";
import { and, asc, desc, eq, gt, sql } from "drizzle-orm";
import { r2, r4 } from "./fmt";

export class AppError extends Error {
  constructor(public key: string, public detail?: string) {
    super(key);
  }
}
export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

export const A = {
  cash: "1010", bank: "1020", exch: "1030", ar: "1100", inv: "1200", transit: "1210",
  ap: "2010", accrued: "2030", partnerPay: "2100", charityPay: "2110",
  capital: "3010", capInc: "3020", expReserve: "3025", drawings: "3030", distrib: "3200",
  sales: "4000", salesRet: "4100", exportRev: "4200",
  cogs: "5000", fee: "5200", fx: "5300", invAdj: "5500", exportCost: "5460",
} as const;

export const CAT_ACCOUNT: Record<string, string> = {
  freight: "5400", customs: "5410", clearance: "5420", loading: "5430",
  exchange_fee: "5200", storage: "5440", admin: "5450", other: "5490",
};
export const payCode = (acc: string) => (acc === "bank" ? A.bank : A.cash);

export const SEED_ACCOUNTS: [string, string, string, string][] = [
  ["1010", "صندوق نقدی", "Cash box", "asset"],
  ["1020", "حساب بانکی", "Bank account", "asset"],
  ["1030", "حساب صرافی", "Exchanger accounts", "asset"],
  ["1100", "حساب‌های دریافتنی (مشتریان)", "Accounts receivable", "asset"],
  ["1200", "موجودی انبار", "Inventory", "asset"],
  ["1210", "اجناس در مسیر", "Goods in transit", "asset"],
  ["2010", "حساب‌های پرداختنی (فروشندگان)", "Accounts payable", "liability"],
  ["2030", "مصارف پرداخت‌نشده", "Accrued costs payable", "liability"],
  ["2100", "سهم شرکا (قابل پرداخت)", "Partner shares payable", "liability"],
  ["2110", "صدقه (قابل پرداخت)", "Charity payable", "liability"],
  ["3010", "سرمایه", "Capital", "equity"],
  ["3020", "افزایش سرمایه از سود", "Capital increase from profit", "equity"],
  ["3025", "تخصیص مصارف (۵٪)", "Expense reserve allocation", "equity"],
  ["3030", "برداشت شرکا", "Partner drawings", "equity"],
  ["3200", "تقسیم سود", "Profit distribution", "equity"],
  ["4000", "عواید فروش", "Sales revenue", "revenue"],
  ["4100", "برگشت از فروش", "Sales returns", "revenue"],
  ["4200", "عواید صادرات", "Export revenue", "revenue"],
  ["5000", "بهای تمام‌شده اجناس فروخته‌شده", "Cost of goods sold", "expense"],
  ["5200", "کارمزد صرافی", "Exchange fees", "expense"],
  ["5300", "اختلاف نرخ ارز", "FX difference", "expense"],
  ["5400", "کرایه انتقال", "Freight", "expense"],
  ["5410", "گمرک", "Customs", "expense"],
  ["5420", "هزینه ترخیص", "Clearance", "expense"],
  ["5430", "بارگیری و تخلیه", "Loading & unloading", "expense"],
  ["5440", "انبارداری", "Storage", "expense"],
  ["5450", "مصارف اداری", "Administrative", "expense"],
  ["5460", "مصارف صادرات", "Export costs", "expense"],
  ["5490", "سایر مصارف", "Other expenses", "expense"],
  ["5500", "تعدیل موجودی", "Inventory adjustment", "expense"],
];

export async function nextDoc(tx: Tx, prefix: string, date?: string) {
  const year = (date ?? new Date().toISOString()).slice(0, 4);
  const key = `${prefix}-${year}`;
  const [r] = await tx
    .insert(s.counters)
    .values({ key, value: 1 })
    .onConflictDoUpdate({ target: s.counters.key, set: { value: sql`${s.counters.value} + 1` } })
    .returning({ v: s.counters.value });
  return `${key}-${String(r.v).padStart(4, "0")}`;
}

/** Reject posting / cancelling into a closed accounting period. */
export async function assertOpenPeriod(tx: Tx, date: string) {
  const [row] = await tx.select().from(s.settings).where(eq(s.settings.key, "locked_to"));
  const locked = (row?.value || "").trim().slice(0, 10);
  if (locked && date.slice(0, 10) <= locked) throw new AppError("err.periodLocked", locked);
}

export type Line = { code: string; debit?: number; credit?: number; partyId?: number | null; partnerId?: number | null };

export async function post(
  tx: Tx,
  o: { date: string; memo: string; refType: string; refId: number; by: string; lines: Line[] },
) {
  await assertOpenPeriod(tx, o.date);
  const lines = o.lines
    .map((l) => {
      const net = r2((l.debit || 0) - (l.credit || 0));
      return { ...l, debit: net > 0 ? net : 0, credit: net < 0 ? -net : 0 };
    })
    .filter((l) => l.debit || l.credit);
  if (!lines.length) return;
  const d = r2(lines.reduce((a, l) => a + l.debit, 0));
  const c = r2(lines.reduce((a, l) => a + l.credit, 0));
  if (Math.abs(d - c) > 0.011) throw new Error(`Unbalanced journal ${o.refType}#${o.refId}: ${d} vs ${c}`);
  const accs = await tx.select().from(s.accounts);
  const map = new Map(accs.map((a) => [a.code, a.id]));
  const docNo = await nextDoc(tx, "JV", o.date);
  const [e] = await tx
    .insert(s.journalEntries)
    .values({ docNo, date: o.date, memo: o.memo, refType: o.refType, refId: o.refId, createdBy: o.by })
    .returning();
  await tx.insert(s.journalLines).values(
    lines.map((l) => {
      const accountId = map.get(l.code);
      if (!accountId) throw new Error(`Missing account ${l.code}`);
      return { entryId: e.id, accountId, partyId: l.partyId ?? null, partnerId: l.partnerId ?? null, debit: l.debit, credit: l.credit };
    }),
  );
}

export async function reverse(tx: Tx, refType: string, refId: number, by: string, date: string) {
  await assertOpenPeriod(tx, date);
  const ents = await tx
    .select()
    .from(s.journalEntries)
    .where(and(eq(s.journalEntries.refType, refType), eq(s.journalEntries.refId, refId), eq(s.journalEntries.reversed, false)));
  for (const e of ents) {
    const lines = await tx.select().from(s.journalLines).where(eq(s.journalLines.entryId, e.id));
    const docNo = await nextDoc(tx, "JV", date);
    const [n] = await tx
      .insert(s.journalEntries)
      .values({ docNo, date, memo: `Reversal of ${e.docNo}`, refType: e.refType, refId: e.refId, reversed: true, reversalOf: e.id, createdBy: by })
      .returning();
    if (lines.length)
      await tx.insert(s.journalLines).values(
        lines.map((l) => ({ entryId: n.id, accountId: l.accountId, partyId: l.partyId, partnerId: l.partnerId, debit: l.credit, credit: l.debit })),
      );
    await tx.update(s.journalEntries).set({ reversed: true }).where(eq(s.journalEntries.id, e.id));
  }
}

/* ───────── Stock engine ───────── */
export async function receivePurchase(tx: Tx, purchaseId: number, by: string, date: string) {
  const lots = await tx
    .select()
    .from(s.purchaseItems)
    .where(and(eq(s.purchaseItems.purchaseId, purchaseId), eq(s.purchaseItems.received, false)));
  if (!lots.length) return;
  let total = 0;
  for (const l of lots) {
    await tx
      .update(s.purchaseItems)
      .set({ received: true, remainingQty: l.qty, receivedAt: new Date() })
      .where(eq(s.purchaseItems.id, l.id));
    await tx.insert(s.stockMovements).values({
      date, warehouseId: l.warehouseId, productId: l.productId, lotId: l.id, type: "in", qty: l.qty,
      unitCost: l.unitCost, reason: "shipment_delivered", refType: "purchase", refId: purchaseId, userName: by,
    });
    total += l.totalCost;
  }
  await post(tx, {
    date, memo: "Goods received into warehouse", refType: "receipt", refId: purchaseId, by,
    lines: [{ code: A.inv, debit: total }, { code: A.transit, credit: total }],
  });
}

export async function consumeFifo(
  tx: Tx,
  o: { productId: number; qty: number; refType: "sale" | "export"; itemId: number; refId: number; date: string; by: string },
) {
  const lots = await tx
    .select({
      id: s.purchaseItems.id, rem: s.purchaseItems.remainingQty, cost: s.purchaseItems.unitCost, wh: s.purchaseItems.warehouseId,
    })
    .from(s.purchaseItems)
    .innerJoin(s.purchases, eq(s.purchases.id, s.purchaseItems.purchaseId))
    .where(
      and(
        eq(s.purchaseItems.productId, o.productId),
        eq(s.purchaseItems.received, true),
        gt(s.purchaseItems.remainingQty, 0),
        eq(s.purchases.status, "active"),
      ),
    )
    .orderBy(asc(s.purchases.date), asc(s.purchaseItems.id))
    .for("update", { of: s.purchaseItems });
  let need = o.qty;
  let cogs = 0;
  for (const l of lots) {
    if (need <= 0) break;
    const take = Math.min(l.rem, need);
    await tx.update(s.purchaseItems).set({ remainingQty: r4(l.rem - take) }).where(eq(s.purchaseItems.id, l.id));
    await tx.insert(s.consumptions).values({
      refType: o.refType, itemId: o.itemId, lotId: l.id, productId: o.productId, qty: take, unitCost: l.cost,
    });
    await tx.insert(s.stockMovements).values({
      date: o.date, warehouseId: l.wh, productId: o.productId, lotId: l.id, type: "out", qty: -take,
      unitCost: l.cost, reason: o.refType, refType: o.refType, refId: o.refId, userName: o.by,
    });
    cogs += take * l.cost;
    need = r4(need - take);
  }
  if (need > 0) {
    const [p] = await tx.select({ n: s.products.name }).from(s.products).where(eq(s.products.id, o.productId));
    throw new AppError("err.stock", p?.n);
  }
  return r2(cogs);
}

export async function restoreConsumptions(
  tx: Tx,
  o: { refType: "sale" | "export"; itemId: number; qty?: number; refId: number; date: string; by: string; reason: string },
) {
  const cons = await tx
    .select()
    .from(s.consumptions)
    .where(and(eq(s.consumptions.refType, o.refType), eq(s.consumptions.itemId, o.itemId)))
    .orderBy(desc(s.consumptions.id));
  let left = o.qty ?? Infinity;
  let back = 0;
  for (const c of cons) {
    const avail = r4(c.qty - c.returnedQty);
    if (avail <= 0 || left <= 0) continue;
    const x = Math.min(avail, left);
    const [lot] = await tx.select().from(s.purchaseItems).where(eq(s.purchaseItems.id, c.lotId)).for("update");
    await tx.update(s.purchaseItems).set({ remainingQty: r4(lot.remainingQty + x) }).where(eq(s.purchaseItems.id, lot.id));
    await tx.update(s.consumptions).set({ returnedQty: r4(c.returnedQty + x) }).where(eq(s.consumptions.id, c.id));
    await tx.insert(s.stockMovements).values({
      date: o.date, warehouseId: lot.warehouseId, productId: c.productId, lotId: lot.id, type: "return", qty: x,
      unitCost: c.unitCost, reason: o.reason, refType: o.refType, refId: o.refId, userName: o.by,
    });
    back += x * c.unitCost;
    left = r4(left - x);
  }
  return r2(back);
}

// Allocate a shipment-related expense over the shipment's lots (by goods value).
export async function allocateShipmentCost(tx: Tx, shipmentId: number, amount: number, expenseId: number) {
  const lots = await tx
    .select({ lot: s.purchaseItems })
    .from(s.purchaseItems)
    .innerJoin(s.purchases, eq(s.purchases.id, s.purchaseItems.purchaseId))
    .where(and(eq(s.purchases.shipmentId, shipmentId), eq(s.purchases.status, "active")))
    .for("update", { of: s.purchaseItems });
  if (!lots.length) throw new AppError("err.noLots");
  const totalW = lots.reduce((a, x) => a + x.lot.goodsAfn, 0) || lots.reduce((a, x) => a + x.lot.qty, 0);
  let left = amount;
  const out = { transit: 0, inv: 0, cogs: 0 };
  for (let i = 0; i < lots.length; i++) {
    const l = lots[i].lot;
    const w = totalW === 0 ? 0 : (lots.reduce((a, x) => a + x.lot.goodsAfn, 0) ? l.goodsAfn : l.qty) / totalW;
    const share = i === lots.length - 1 ? r2(left) : r2(amount * w);
    left = r2(left - share);
    const newTotal = r2(l.totalCost + share);
    await tx
      .update(s.purchaseItems)
      .set({ allocatedAfn: r2(l.allocatedAfn + share), totalCost: newTotal, unitCost: r4(newTotal / l.qty) })
      .where(eq(s.purchaseItems.id, l.id));
    await tx.insert(s.expenseAllocs).values({ expenseId, itemId: l.id, amount: share });
    if (!l.received) out.transit += share;
    else {
      const inv = r2((share * l.remainingQty) / l.qty);
      out.inv += inv;
      out.cogs += r2(share - inv);
    }
  }
  return { transit: r2(out.transit), inv: r2(out.inv), cogs: r2(out.cogs) };
}

export async function removeAllocations(tx: Tx, expenseId: number) {
  const al = await tx.select().from(s.expenseAllocs).where(eq(s.expenseAllocs.expenseId, expenseId));
  for (const a of al) {
    const [l] = await tx.select().from(s.purchaseItems).where(eq(s.purchaseItems.id, a.itemId));
    if (!l) continue;
    const nt = r2(Math.max(0, l.totalCost - a.amount));
    await tx
      .update(s.purchaseItems)
      .set({ allocatedAfn: r2(l.allocatedAfn - a.amount), totalCost: nt, unitCost: r4(nt / l.qty) })
      .where(eq(s.purchaseItems.id, l.id));
  }
}

// Exchanger journal lines shared by purchases and stand-alone exchange transactions
export function exchangeLines(o: {
  paid: number; fee: number; remitted: number; rate: number; exchangerId: number; supplierId?: number | null;
  payAccount: string; feeCode: string;
}): Line[] {
  const L: Line[] = [];
  if (o.paid > 0) {
    L.push({ code: A.exch, debit: o.paid, partyId: o.exchangerId });
    L.push({ code: payCode(o.payAccount), credit: o.paid });
  }
  if (o.fee > 0) {
    L.push({ code: o.feeCode, debit: o.fee });
    L.push({ code: A.exch, credit: o.fee, partyId: o.exchangerId });
  }
  if (o.remitted > 0) {
    const rv = r2(o.remitted * o.rate);
    L.push({ code: A.ap, debit: rv, partyId: o.supplierId ?? null });
    L.push({ code: A.exch, credit: rv, partyId: o.exchangerId });
    if (o.paid > 0) {
      const v = r2(o.paid - o.fee - rv);
      L.push({ code: A.fx, debit: v });
      L.push({ code: A.exch, credit: v, partyId: o.exchangerId });
    }
  }
  return L;
}
