"use server";
import { and, desc, eq, lte } from "drizzle-orm";
import { db } from "@/db";
import * as s from "@/db/schema";
import {
  A, AppError, CAT_ACCOUNT, allocateShipmentCost, exchangeLines, nextDoc, payCode, post, receivePurchase,
  removeAllocations, reverse, type Line, type Tx,
} from "@/lib/ledger";
import { guarded, nid, num, required } from "@/lib/server";
import { r2, r4, today, SHIPMENT_STATUSES } from "@/lib/fmt";

type V = Record<string, any>;
const DELIVERED = ["delivered", "completed"];

async function addHistory(t: Tx, shipmentId: number, status: string, note: string | null, by: string) {
  await t.insert(s.shipmentHistory).values({ shipmentId, status, note, userName: by });
}

export async function createPurchase(v: V) {
  return guarded("purchases", "purchase.create", async (u) =>
    db.transaction(async (t) => {
      const idem = String(required(v.idemKey));
      const ex = await t.select().from(s.purchases).where(eq(s.purchases.idemKey, idem));
      if (ex[0]) return { id: ex[0].id, docNo: ex[0].docNo };

      const date = String(required(v.date));
      const supplierId = Number(required(nid(v.supplierId)));
      const currency = String(required(v.currency));
      const rate = currency === "AFN" ? 1 : num(v.rate);
      if (rate <= 0) throw new AppError("err.rate");
      const items = ((v.items as V[]) || []).filter((i) => nid(i.productId) && num(i.qty) > 0);
      if (!items.length) throw new AppError("err.noItems");
      if (items.some((i) => num(i.unitPrice) < 0)) throw new AppError("err.amount");

      const paid = r2(num(v.paidToExchangerAfn));
      const fee = r2(num(v.feeAfn));
      const remitted = num(v.remittedForeign);
      const exchangerId = nid(v.exchangerId);
      if ((paid > 0 || fee > 0 || remitted > 0) && !exchangerId) throw new AppError("err.exchanger");
      const payAccount = v.payAccount === "bank" ? "bank" : "cash";

      // shipment (auto-create when none selected)
      let shipmentId = nid(v.shipmentId);
      let shipStatus = "registered";
      if (!shipmentId) {
        const no = await nextDoc(t, "SHP", date);
        const [sh] = await t
          .insert(s.shipments)
          .values({ no, country: v.country || null, supplierId, purchaseDate: date, status: "registered" })
          .returning();
        shipmentId = sh.id;
        await addHistory(t, sh.id, "registered", null, u.name);
      } else {
        const [sh] = await t.select().from(s.shipments).where(eq(s.shipments.id, shipmentId));
        if (!sh) throw new AppError("err.notFound");
        shipStatus = sh.status;
      }
      const [wh] = await t.select().from(s.warehouses).where(eq(s.warehouses.isMain, true));

      // line costing with snapshots
      const lines = [];
      for (const i of items) {
        const qty = num(i.qty);
        const price = num(i.unitPrice);
        const [fr] = await t
          .select()
          .from(s.freightRates)
          .where(and(eq(s.freightRates.productId, Number(i.productId)), lte(s.freightRates.effectiveFrom, date)))
          .orderBy(desc(s.freightRates.effectiveFrom), desc(s.freightRates.id))
          .limit(1);
        const goods = r2(qty * price * rate);
        const freight = fr ? r2(fr.rate * qty * (fr.unit === "per_kg" ? fr.weightKg : 1)) : 0;
        const other = fr ? r2(fr.otherCost * qty) : 0;
        lines.push({ i, qty, price, goods, freight, other, fr });
      }
      const goodsTotal = r2(lines.reduce((a, l) => a + l.goods, 0));
      let feeLeft = fee;
      const rows = lines.map((l, idx) => {
        const share = idx === lines.length - 1 ? feeLeft : goodsTotal > 0 ? r2((fee * l.goods) / goodsTotal) : r2(fee / lines.length);
        feeLeft = r2(feeLeft - share);
        const total = r2(l.goods + l.freight + l.other + share);
        return { ...l, share, total };
      });
      const freightTotal = r2(rows.reduce((a, r) => a + r.freight, 0));
      const otherTotal = r2(rows.reduce((a, r) => a + r.other, 0));
      const landed = r2(rows.reduce((a, r) => a + r.total, 0));
      const totalForeign = r4(rows.reduce((a, r) => a + r.qty * r.price, 0));
      const docNo = await nextDoc(t, "PUR", date);
      const paymentStatus = remitted >= totalForeign - 0.0001 && totalForeign > 0 ? "paid" : remitted > 0 ? "partial" : "unpaid";

      const [p] = await t
        .insert(s.purchases)
        .values({
          docNo, idemKey: idem, shipmentId, supplierId, country: v.country || null, date, currency, rate,
          totalForeign, goodsAfn: goodsTotal, freightAfn: freightTotal, otherAfn: otherTotal, feeAfn: fee, totalAfn: landed,
          exchangerId, paidToExchangerAfn: paid, remittedForeign: remitted, remitDate: v.remitDate || null,
          remitReceiptNo: v.remitReceiptNo || null, payAccount, paymentStatus,
          shippingStatus: v.shippingStatus || "not_shipped", notes: v.notes || null, createdBy: u.name,
        })
        .returning();

      await t.insert(s.purchaseItems).values(
        rows.map((r) => ({
          purchaseId: p.id, productId: Number(r.i.productId), warehouseId: wh.id, qty: r.qty,
          unitPriceForeign: r.price, unitPriceAfn: r4(r.price * rate), goodsAfn: r.goods,
          freightRate: r.fr?.rate ?? 0, freightUnit: r.fr?.unit ?? "per_unit", freightAfn: r.freight,
          otherAfn: r.other, feeShareAfn: r.share, totalCost: r.total, unitCost: r4(r.total / r.qty),
        })),
      );

      // auto expense records (one record per cost, never re-capitalised)
      for (const [cat, amount] of [["freight", freightTotal], ["other", otherTotal]] as const) {
        if (amount > 0)
          await t.insert(s.expenses).values({
            docNo: await nextDoc(t, "EXP", date), date, category: cat, scope: "shipment", shipmentId, purchaseId: p.id,
            description: `${docNo}`, amount, paidAmount: 0, auto: true, createdBy: u.name,
          });
      }

      const L: Line[] = [
        { code: A.transit, debit: goodsTotal + freightTotal + otherTotal },
        { code: A.ap, credit: goodsTotal, partyId: supplierId },
        { code: A.accrued, credit: freightTotal + otherTotal },
      ];
      if (exchangerId)
        L.push(...exchangeLines({ paid, fee, remitted, rate, exchangerId, supplierId, payAccount, feeCode: A.transit }));
      await post(t, { date, memo: `Purchase ${docNo}`, refType: "purchase", refId: p.id, by: u.name, lines: L });

      if (exchangerId && (paid > 0 || remitted > 0 || fee > 0)) {
        await t.insert(s.exchangeTx).values({
          docNo: await nextDoc(t, "EXC", date), date: v.remitDate || date, exchangerId, supplierId, purchaseId: p.id,
          toCurrency: currency, rate, paidAfn: paid, remittedForeign: remitted, feeAfn: fee,
          differenceAfn: paid > 0 && remitted > 0 ? r2(paid - fee - remitted * rate) : 0,
          receiptNo: v.remitReceiptNo || null, payAccount,
        });
      }
      if (DELIVERED.includes(shipStatus)) await receivePurchase(t, p.id, u.name, date);
      return { id: p.id, docNo };
    }),
  );
}

export async function cancelPurchase(id: number) {
  return guarded("purchases", "purchase.cancel", async (u) =>
    db.transaction(async (t) => {
      const [p] = await t.select().from(s.purchases).where(eq(s.purchases.id, id)).for("update");
      if (!p || p.status !== "active") throw new AppError("err.notFound");
      const lots = await t.select().from(s.purchaseItems).where(eq(s.purchaseItems.purchaseId, id)).for("update");
      if (lots.some((l) => l.received && l.remainingQty < l.qty)) throw new AppError("err.lotUsed");
      const ex = await t.select().from(s.expenses).where(and(eq(s.expenses.purchaseId, id), eq(s.expenses.status, "active")));
      if (ex.some((e) => e.paidAmount > 0)) throw new AppError("err.paidCosts");
      const d = today();
      await reverse(t, "receipt", id, u.name, d);
      await reverse(t, "purchase", id, u.name, d);
      for (const l of lots) {
        if (l.received && l.remainingQty > 0)
          await t.insert(s.stockMovements).values({
            date: d, warehouseId: l.warehouseId, productId: l.productId, lotId: l.id, type: "cancel", qty: -l.remainingQty,
            unitCost: l.unitCost, reason: "purchase_cancelled", refType: "purchase", refId: id, userName: u.name,
          });
        await t.update(s.purchaseItems).set({ remainingQty: 0 }).where(eq(s.purchaseItems.id, l.id));
      }
      await t.update(s.expenses).set({ status: "cancelled" }).where(eq(s.expenses.purchaseId, id));
      await t.update(s.exchangeTx).set({ status: "cancelled" }).where(eq(s.exchangeTx.purchaseId, id));
      await t.update(s.purchases).set({ status: "cancelled" }).where(eq(s.purchases.id, id));
      return { id };
    }),
  );
}

export async function updatePurchaseStatus(v: V) {
  return guarded("purchases", "purchase.status", async () => {
    await db
      .update(s.purchases)
      .set({ shippingStatus: String(required(v.shippingStatus)) })
      .where(eq(s.purchases.id, Number(v.id)));
    return { id: Number(v.id) };
  });
}

/* ───────── shipments ───────── */
export async function createShipment(v: V) {
  return guarded("shipments", "shipment.create", async (u) =>
    db.transaction(async (t) => {
      const date = v.purchaseDate || today();
      const no = (v.no || "").trim() || (await nextDoc(t, "SHP", date));
      const [sh] = await t
        .insert(s.shipments)
        .values({
          no, country: v.country || null, supplierId: nid(v.supplierId), purchaseDate: date,
          shipDate: v.shipDate || null, arriveDate: v.arriveDate || null, notes: v.notes || null,
        })
        .returning();
      await addHistory(t, sh.id, "registered", null, u.name);
      return { id: sh.id };
    }),
  );
}

export async function updateShipmentInfo(v: V) {
  return guarded("shipments", "shipment.update", async () => {
    await db
      .update(s.shipments)
      .set({ shipDate: v.shipDate || null, arriveDate: v.arriveDate || null, country: v.country || null, notes: v.notes || null })
      .where(eq(s.shipments.id, Number(v.id)));
    return { id: Number(v.id) };
  });
}

export async function setShipmentStatus(v: V) {
  return guarded("shipments", "shipment.status", async (u) =>
    db.transaction(async (t) => {
      const id = Number(v.id);
      const status = String(v.status);
      if (!(SHIPMENT_STATUSES as readonly string[]).includes(status)) throw new AppError("err.generic");
      const [sh] = await t.select().from(s.shipments).where(eq(s.shipments.id, id)).for("update");
      if (!sh) throw new AppError("err.notFound");
      if (DELIVERED.includes(sh.status) && !DELIVERED.includes(status)) throw new AppError("err.statusBack");
      const d = today();
      const set: Record<string, unknown> = { status };
      if (status === "shipped" && !sh.shipDate) set.shipDate = d;
      if (DELIVERED.includes(status) && !sh.arriveDate) set.arriveDate = d;
      await t.update(s.shipments).set(set).where(eq(s.shipments.id, id));
      await addHistory(t, id, status, v.note || null, u.name);
      if (DELIVERED.includes(status)) {
        const ps = await t.select().from(s.purchases).where(and(eq(s.purchases.shipmentId, id), eq(s.purchases.status, "active")));
        for (const p of ps) await receivePurchase(t, p.id, u.name, d);
      }
      return { id };
    }),
  );
}

/* ───────── expenses ───────── */
export async function createExpense(v: V) {
  return guarded("expenses", "expense.create", async (u) =>
    db.transaction(async (t) => {
      const idem = String(required(v.idemKey));
      const ex = await t.select().from(s.expenses).where(eq(s.expenses.idemKey, idem));
      if (ex[0]) return { id: ex[0].id, docNo: ex[0].docNo };
      const date = String(required(v.date));
      const amount = r2(num(v.amount));
      if (amount <= 0) throw new AppError("err.amount");
      const paid = Math.min(amount, r2(num(v.paidAmount === undefined || v.paidAmount === "" ? amount : v.paidAmount)));
      const unpaid = r2(amount - paid);
      const scope = v.scope === "shipment" ? "shipment" : "general";
      const category = String(required(v.category));
      const shipmentId = scope === "shipment" ? Number(required(nid(v.shipmentId))) : null;
      const vendorId = nid(v.vendorId);
      const payAccount = v.payAccount === "bank" ? "bank" : "cash";
      const docNo = await nextDoc(t, "EXP", date);
      const [e] = await t
        .insert(s.expenses)
        .values({
          docNo, idemKey: idem, date, category, scope, shipmentId, vendorId, description: v.description || null,
          amount, paidAmount: paid, payAccount, createdBy: u.name,
        })
        .returning();
      const L: Line[] = [];
      if (scope === "shipment") {
        const a = await allocateShipmentCost(t, shipmentId!, amount, e.id);
        L.push({ code: A.transit, debit: a.transit }, { code: A.inv, debit: a.inv }, { code: A.cogs, debit: a.cogs });
      } else {
        L.push({ code: CAT_ACCOUNT[category] || "5490", debit: amount });
      }
      L.push({ code: payCode(payAccount), credit: paid }, { code: A.accrued, credit: unpaid, partyId: vendorId });
      await post(t, { date, memo: `Expense ${docNo}`, refType: "expense", refId: e.id, by: u.name, lines: L });
      return { id: e.id, docNo };
    }),
  );
}

export async function payExpense(v: V) {
  return guarded("expenses", "expense.pay", async (u) =>
    db.transaction(async (t) => {
      const [e] = await t.select().from(s.expenses).where(eq(s.expenses.id, Number(v.id))).for("update");
      if (!e || e.status !== "active") throw new AppError("err.notFound");
      const amount = r2(num(v.amount));
      if (amount <= 0 || amount > r2(e.amount - e.paidAmount) + 0.001) throw new AppError("err.amount");
      const account = v.account === "bank" ? "bank" : "cash";
      const date = v.date || today();
      await t.update(s.expenses).set({ paidAmount: r2(e.paidAmount + amount) }).where(eq(s.expenses.id, e.id));
      await post(t, {
        date, memo: `Payment of ${e.docNo}`, refType: "expense_payment", refId: e.id, by: u.name,
        lines: [{ code: A.accrued, debit: amount, partyId: e.vendorId }, { code: payCode(account), credit: amount }],
      });
      return { id: e.id };
    }),
  );
}

export async function cancelExpense(id: number) {
  return guarded("expenses", "expense.cancel", async (u) =>
    db.transaction(async (t) => {
      const [e] = await t.select().from(s.expenses).where(eq(s.expenses.id, id)).for("update");
      if (!e || e.status !== "active") throw new AppError("err.notFound");
      if (e.auto) throw new AppError("err.autoExpense");
      const d = today();
      await reverse(t, "expense_payment", id, u.name, d);
      await reverse(t, "expense", id, u.name, d);
      if (e.scope === "shipment") await removeAllocations(t, id);
      await t.update(s.expenses).set({ status: "cancelled" }).where(eq(s.expenses.id, id));
      return { id };
    }),
  );
}

/* ───────── exchange (sarafi) ───────── */
export async function createExchangeTx(v: V) {
  return guarded("exchange", "exchange.create", async (u) =>
    db.transaction(async (t) => {
      const idem = String(required(v.idemKey));
      const ex = await t.select().from(s.exchangeTx).where(eq(s.exchangeTx.idemKey, idem));
      if (ex[0]) return { id: ex[0].id, docNo: ex[0].docNo };
      const date = String(required(v.date));
      const exchangerId = Number(required(nid(v.exchangerId)));
      const paid = r2(num(v.paidAfn));
      const fee = r2(num(v.feeAfn));
      const remitted = num(v.remittedForeign);
      const rate = num(v.rate);
      const supplierId = nid(v.supplierId);
      if (paid <= 0 && remitted <= 0 && fee <= 0) throw new AppError("err.amount");
      if (remitted > 0 && (!supplierId || rate <= 0)) throw new AppError("err.exchSupplier");
      const payAccount = v.payAccount === "bank" ? "bank" : "cash";
      const docNo = await nextDoc(t, "EXC", date);
      const [r] = await t
        .insert(s.exchangeTx)
        .values({
          docNo, idemKey: idem, date, exchangerId, supplierId, toCurrency: v.toCurrency || "USD", rate, paidAfn: paid,
          remittedForeign: remitted, feeAfn: fee, differenceAfn: paid > 0 && remitted > 0 ? r2(paid - fee - remitted * rate) : 0,
          receiptNo: v.receiptNo || null, payAccount, notes: v.notes || null,
        })
        .returning();
      await post(t, {
        date, memo: `Exchange ${docNo}`, refType: "exchange", refId: r.id, by: u.name,
        lines: exchangeLines({ paid, fee, remitted, rate, exchangerId, supplierId, payAccount, feeCode: A.fee }),
      });
      return { id: r.id, docNo };
    }),
  );
}

export async function cancelExchangeTx(id: number) {
  return guarded("exchange", "exchange.cancel", async (u) =>
    db.transaction(async (t) => {
      const [r] = await t.select().from(s.exchangeTx).where(eq(s.exchangeTx.id, id)).for("update");
      if (!r || r.status !== "active") throw new AppError("err.notFound");
      if (r.purchaseId) throw new AppError("err.linkedPurchase");
      await reverse(t, "exchange", id, u.name, today());
      await t.update(s.exchangeTx).set({ status: "cancelled" }).where(eq(s.exchangeTx.id, id));
      return { id };
    }),
  );
}
