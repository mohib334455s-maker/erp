"use server";
import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import * as s from "@/db/schema";
import { A, AppError, consumeFifo, nextDoc, payCode, post, restoreConsumptions, reverse, type Line } from "@/lib/ledger";
import { guarded, nid, num, required } from "@/lib/server";
import { r2, r4, today } from "@/lib/fmt";

type V = Record<string, any>;

/* ───────── sales ───────── */
export async function createSale(v: V) {
  return guarded("sales", "sale.create", async (u) =>
    db.transaction(async (t) => {
      const idem = String(required(v.idemKey));
      const ex = await t.select().from(s.sales).where(eq(s.sales.idemKey, idem));
      if (ex[0]) return { id: ex[0].id, docNo: ex[0].docNo };
      const date = String(required(v.date));
      const customerId = nid(v.customerId);
      const method = v.method === "credit" ? "credit" : "cash";
      const payAccount = v.payAccount === "bank" ? "bank" : "cash";
      const items = ((v.items as V[]) || []).filter((i) => nid(i.productId) && num(i.qty) > 0);
      if (!items.length) throw new AppError("err.noItems");
      if (items.some((i) => num(i.unitPrice) < 0)) throw new AppError("err.amount");
      const subtotal = r2(items.reduce((a, i) => a + r2(num(i.qty) * num(i.unitPrice)), 0));
      const discount = r2(num(v.discount));
      if (discount < 0 || discount > subtotal) throw new AppError("err.amount");
      const total = r2(subtotal - discount);
      const paid = method === "cash" ? total : r2(num(v.paid));
      if (paid < 0 || paid > total) throw new AppError("err.amount");
      if (!customerId && paid < total) throw new AppError("err.customerRequired");
      const credit = r2(total - paid);
      if (customerId && credit > 0.004) {
        const [party] = await t.select().from(s.parties).where(eq(s.parties.id, customerId));
        const limit = Number(party?.creditLimit || 0);
        if (limit > 0) {
          const [row] = await t
            .select({
              net: sql<number>`coalesce(sum(${s.journalLines.debit} - ${s.journalLines.credit}),0)::float8`,
            })
            .from(s.journalLines)
            .where(
              and(
                eq(s.journalLines.partyId, customerId),
                sql`${s.journalLines.accountId} in (select id from accounts where code in ('1100','2010','1030','2030'))`,
              ),
            );
          if (r2((row?.net || 0) + credit) > limit + 0.004) throw new AppError("err.creditLimit", String(limit));
        }
      }

      const docNo = await nextDoc(t, "SAL", date);
      const [sale] = await t
        .insert(s.sales)
        .values({
          docNo, idemKey: idem, customerId, date, subtotal, discount, total, paid, method, payAccount,
          notes: v.notes || null, createdBy: u.name,
        })
        .returning();
      let cogs = 0;
      for (const i of items) {
        const qty = num(i.qty);
        const price = num(i.unitPrice);
        const [it] = await t
          .insert(s.saleItems)
          .values({ saleId: sale.id, productId: Number(i.productId), qty, unitPrice: price, lineTotal: r2(qty * price) })
          .returning();
        const c = await consumeFifo(t, { productId: it.productId, qty, refType: "sale", itemId: it.id, refId: sale.id, date, by: u.name });
        await t.update(s.saleItems).set({ cogs: c }).where(eq(s.saleItems.id, it.id));
        cogs = r2(cogs + c);
      }
      await t.update(s.sales).set({ cogs, profit: r2(total - cogs) }).where(eq(s.sales.id, sale.id));
      const L: Line[] = customerId
        ? [
            { code: A.ar, debit: total, partyId: customerId },
            { code: A.sales, credit: total },
            { code: payCode(payAccount), debit: paid },
            { code: A.ar, credit: paid, partyId: customerId },
          ]
        : [{ code: payCode(payAccount), debit: total }, { code: A.sales, credit: total }];
      L.push({ code: A.cogs, debit: cogs }, { code: A.inv, credit: cogs });
      await post(t, { date, memo: `Sale ${docNo}`, refType: "sale", refId: sale.id, by: u.name, lines: L });
      return { id: sale.id, docNo };
    }),
  );
}

export async function createSaleReturn(v: V) {
  return guarded("sales", "sale.return", async (u) =>
    db.transaction(async (t) => {
      const [sale] = await t.select().from(s.sales).where(eq(s.sales.id, Number(v.saleId))).for("update");
      if (!sale || sale.status !== "active") throw new AppError("err.notFound");
      const date = v.date || today();
      const lines = ((v.items as V[]) || []).filter((i) => num(i.qty) > 0);
      if (!lines.length) throw new AppError("err.noItems");
      const ratio = sale.subtotal > 0 ? sale.total / sale.subtotal : 1;
      const docNo = await nextDoc(t, "RET", date);
      const [ret] = await t
        .insert(s.saleReturns)
        .values({ docNo, saleId: sale.id, date, reason: v.reason || null, account: v.account === "bank" ? "bank" : "cash" })
        .returning();
      let amount = 0;
      let cogsBack = 0;
      for (const l of lines) {
        const [it] = await t.select().from(s.saleItems).where(and(eq(s.saleItems.id, Number(l.saleItemId)), eq(s.saleItems.saleId, sale.id))).for("update");
        const qty = num(l.qty);
        if (!it || qty > r4(it.qty - it.returnedQty) + 0.0001) throw new AppError("err.returnQty");
        const amt = r2(qty * it.unitPrice * ratio);
        const cb = await restoreConsumptions(t, { refType: "sale", itemId: it.id, qty, refId: ret.id, date, by: u.name, reason: "sale_return" });
        await t.update(s.saleItems).set({ returnedQty: r4(it.returnedQty + qty), cogs: r2(it.cogs - cb) }).where(eq(s.saleItems.id, it.id));
        await t.insert(s.saleReturnItems).values({ returnId: ret.id, saleItemId: it.id, qty, amount: amt });
        amount = r2(amount + amt);
        cogsBack = r2(cogsBack + cb);
      }
      let refund = r2(num(v.refund));
      if (!sale.customerId) refund = amount;
      if (refund < 0 || refund > amount) throw new AppError("err.amount");
      await t.update(s.saleReturns).set({ amount, refund, cogsBack }).where(eq(s.saleReturns.id, ret.id));
      const newCogs = r2(sale.cogs - cogsBack);
      const newReturned = r2(sale.returnedTotal + amount);
      await t.update(s.sales).set({ returnedTotal: newReturned, cogs: newCogs, profit: r2(sale.total - newReturned - newCogs) }).where(eq(s.sales.id, sale.id));
      const L: Line[] = [{ code: A.salesRet, debit: amount }];
      if (sale.customerId) {
        L.push({ code: A.ar, credit: amount, partyId: sale.customerId });
        L.push({ code: A.ar, debit: refund, partyId: sale.customerId }, { code: payCode(ret.account), credit: refund });
      } else L.push({ code: payCode(ret.account), credit: amount });
      L.push({ code: A.inv, debit: cogsBack }, { code: A.cogs, credit: cogsBack });
      await post(t, { date, memo: `Sale return ${docNo}`, refType: "sale_return", refId: ret.id, by: u.name, lines: L });
      return { id: ret.id, docNo };
    }),
  );
}

export async function cancelSale(id: number) {
  return guarded("sales", "sale.cancel", async (u) =>
    db.transaction(async (t) => {
      const [sale] = await t.select().from(s.sales).where(eq(s.sales.id, id)).for("update");
      if (!sale || sale.status !== "active") throw new AppError("err.notFound");
      if (sale.returnedTotal > 0) throw new AppError("err.hasReturns");
      const pays = await t.select().from(s.payments).where(and(eq(s.payments.saleId, id), eq(s.payments.status, "active")));
      if (pays.length) throw new AppError("err.hasPayments");
      const d = today();
      const items = await t.select().from(s.saleItems).where(eq(s.saleItems.saleId, id));
      for (const it of items) await restoreConsumptions(t, { refType: "sale", itemId: it.id, refId: id, date: d, by: u.name, reason: "sale_cancelled" });
      await reverse(t, "sale", id, u.name, d);
      await t.update(s.sales).set({ status: "cancelled" }).where(eq(s.sales.id, id));
      return { id };
    }),
  );
}

/* ───────── exports ───────── */
export async function createExport(v: V) {
  return guarded("exports", "export.create", async (u) =>
    db.transaction(async (t) => {
      const idem = String(required(v.idemKey));
      const ex = await t.select().from(s.exportOrders).where(eq(s.exportOrders.idemKey, idem));
      if (ex[0]) return { id: ex[0].id, docNo: ex[0].docNo };
      const date = String(required(v.date));
      const buyerId = Number(required(nid(v.buyerId)));
      const currency = String(required(v.currency));
      const rate = currency === "AFN" ? 1 : num(v.rate);
      if (rate <= 0) throw new AppError("err.rate");
      const items = ((v.items as V[]) || []).filter((i) => nid(i.productId) && num(i.qty) > 0);
      if (!items.length) throw new AppError("err.noItems");
      const totalForeign = r2(items.reduce((a, i) => a + num(i.qty) * num(i.unitPrice), 0));
      const totalAfn = r2(totalForeign * rate);
      const received = r2(num(v.receivedAfn));
      if (received < 0 || received > totalAfn) throw new AppError("err.amount");
      const transport = r2(num(v.transportCostAfn));
      const other = r2(num(v.otherCostAfn));
      const payAccount = v.payAccount === "bank" ? "bank" : "cash";
      const docNo = await nextDoc(t, "EXP-O", date);
      const [ex1] = await t
        .insert(s.exportOrders)
        .values({
          docNo, idemKey: idem, date, country: v.country || null, buyerId, currency, rate, totalForeign, totalAfn,
          receivedAfn: received, transportCostAfn: transport, otherCostAfn: other, payAccount,
          shippingStatus: v.shippingStatus || "preparing", docsNote: v.docsNote || null, notes: v.notes || null, createdBy: u.name,
        })
        .returning();
      let cogs = 0;
      for (const i of items) {
        const qty = num(i.qty);
        const price = num(i.unitPrice);
        const [it] = await t
          .insert(s.exportItems)
          .values({ exportId: ex1.id, productId: Number(i.productId), qty, unitPriceForeign: price, lineForeign: r2(qty * price) })
          .returning();
        const c = await consumeFifo(t, { productId: it.productId, qty, refType: "export", itemId: it.id, refId: ex1.id, date, by: u.name });
        await t.update(s.exportItems).set({ cogs: c }).where(eq(s.exportItems.id, it.id));
        cogs = r2(cogs + c);
      }
      const costs = r2(transport + other);
      await t.update(s.exportOrders).set({ cogs, profit: r2(totalAfn - cogs - costs) }).where(eq(s.exportOrders.id, ex1.id));
      const L: Line[] = [
        { code: A.ar, debit: totalAfn, partyId: buyerId },
        { code: A.exportRev, credit: totalAfn },
        { code: payCode(payAccount), debit: received },
        { code: A.ar, credit: received, partyId: buyerId },
        { code: A.exportCost, debit: costs },
        { code: payCode(payAccount), credit: costs },
        { code: A.cogs, debit: cogs },
        { code: A.inv, credit: cogs },
      ];
      await post(t, { date, memo: `Export ${docNo}`, refType: "export", refId: ex1.id, by: u.name, lines: L });
      return { id: ex1.id, docNo };
    }),
  );
}

export async function updateExportStatus(v: V) {
  return guarded("exports", "export.status", async () => {
    await db
      .update(s.exportOrders)
      .set({ shippingStatus: String(required(v.shippingStatus)), docsNote: v.docsNote ?? undefined })
      .where(eq(s.exportOrders.id, Number(v.id)));
    return { id: Number(v.id) };
  });
}

export async function cancelExport(id: number) {
  return guarded("exports", "export.cancel", async (u) =>
    db.transaction(async (t) => {
      const [e] = await t.select().from(s.exportOrders).where(eq(s.exportOrders.id, id)).for("update");
      if (!e || e.status !== "active") throw new AppError("err.notFound");
      if (Number(e.returnedTotal || 0) > 0) throw new AppError("err.hasReturns");
      const linked = await t.select().from(s.payments).where(and(eq(s.payments.exportId, id), eq(s.payments.status, "active")));
      if (linked.length) throw new AppError("err.hasPayments");
      const d = today();
      const items = await t.select().from(s.exportItems).where(eq(s.exportItems.exportId, id));
      for (const it of items) await restoreConsumptions(t, { refType: "export", itemId: it.id, refId: id, date: d, by: u.name, reason: "export_cancelled" });
      await reverse(t, "export", id, u.name, d);
      await t.update(s.exportOrders).set({ status: "cancelled" }).where(eq(s.exportOrders.id, id));
      return { id };
    }),
  );
}

export async function createExportReturn(v: V) {
  return guarded("exports", "export.return", async (u) =>
    db.transaction(async (t) => {
      const [ex] = await t.select().from(s.exportOrders).where(eq(s.exportOrders.id, Number(v.exportId))).for("update");
      if (!ex || ex.status !== "active") throw new AppError("err.notFound");
      const date = v.date || today();
      const lines = ((v.items as V[]) || []).filter((i) => num(i.qty) > 0);
      if (!lines.length) throw new AppError("err.noItems");
      const docNo = await nextDoc(t, "EXP-R", date);
      const [ret] = await t
        .insert(s.exportReturns)
        .values({ docNo, exportId: ex.id, date, reason: v.reason || null, account: v.account === "bank" ? "bank" : "cash" })
        .returning();
      let amount = 0;
      let cogsBack = 0;
      for (const l of lines) {
        const [it] = await t.select().from(s.exportItems).where(and(eq(s.exportItems.id, Number(l.exportItemId)), eq(s.exportItems.exportId, ex.id))).for("update");
        const qty = num(l.qty);
        if (!it || qty > r4(it.qty - it.returnedQty) + 0.0001) throw new AppError("err.returnQty");
        const lineShare = it.qty > 0 ? qty / it.qty : 0;
        const amt = r2(it.lineForeign * lineShare * ex.rate);
        const cb = await restoreConsumptions(t, { refType: "export", itemId: it.id, qty, refId: ret.id, date, by: u.name, reason: "export_return" });
        await t.update(s.exportItems).set({ returnedQty: r4(it.returnedQty + qty), cogs: r2(it.cogs - cb) }).where(eq(s.exportItems.id, it.id));
        await t.insert(s.exportReturnItems).values({ returnId: ret.id, exportItemId: it.id, qty, amount: amt });
        amount = r2(amount + amt);
        cogsBack = r2(cogsBack + cb);
      }
      let refund = r2(num(v.refund));
      if (refund < 0 || refund > amount) throw new AppError("err.amount");
      await t.update(s.exportReturns).set({ amount, refund, cogsBack }).where(eq(s.exportReturns.id, ret.id));
      const newCogs = r2(ex.cogs - cogsBack);
      const newReturned = r2(ex.returnedTotal + amount);
      const costs = r2(ex.transportCostAfn + ex.otherCostAfn);
      await t.update(s.exportOrders).set({
        returnedTotal: newReturned, cogs: newCogs, profit: r2(ex.totalAfn - newReturned - newCogs - costs),
      }).where(eq(s.exportOrders.id, ex.id));
      const L: Line[] = [
        { code: A.exportRev, debit: amount },
        { code: A.ar, credit: amount, partyId: ex.buyerId },
        { code: A.ar, debit: refund, partyId: ex.buyerId },
        { code: payCode(ret.account), credit: refund },
        { code: A.inv, debit: cogsBack },
        { code: A.cogs, credit: cogsBack },
      ];
      await post(t, { date, memo: `Export return ${docNo}`, refType: "export_return", refId: ret.id, by: u.name, lines: L });
      return { id: ret.id, docNo };
    }),
  );
}

/* ───────── receipts & payments ───────── */
export async function createPayment(v: V) {
  return guarded("parties", "payment.create", async (u) =>
    db.transaction(async (t) => {
      const idem = String(required(v.idemKey));
      const ex = await t.select().from(s.payments).where(eq(s.payments.idemKey, idem));
      if (ex[0]) return { id: ex[0].id, docNo: ex[0].docNo };
      const date = String(required(v.date));
      const kind = v.kind === "payment" ? "payment" : "receipt";
      const partyId = Number(required(nid(v.partyId)));
      const amount = r2(num(v.amount));
      if (amount <= 0) throw new AppError("err.amount");
      const account = v.account === "bank" ? "bank" : "cash";
      const [party] = await t.select().from(s.parties).where(eq(s.parties.id, partyId));
      if (!party) throw new AppError("err.notFound");
      const saleId = nid(v.saleId);
      const exportId = nid(v.exportId);
      if (saleId && exportId) throw new AppError("err.generic");
      if (saleId) {
        const [sale] = await t.select().from(s.sales).where(eq(s.sales.id, saleId)).for("update");
        if (!sale || sale.status !== "active" || kind !== "receipt" || sale.customerId !== partyId) throw new AppError("err.notFound");
        if (amount > r2(sale.total - sale.returnedTotal - sale.paid) + 0.001) throw new AppError("err.amount");
        await t.update(s.sales).set({ paid: r2(sale.paid + amount) }).where(eq(s.sales.id, saleId));
      }
      if (exportId) {
        const [ex] = await t.select().from(s.exportOrders).where(eq(s.exportOrders.id, exportId)).for("update");
        if (!ex || ex.status !== "active" || kind !== "receipt" || ex.buyerId !== partyId) throw new AppError("err.notFound");
        const due = r2(ex.totalAfn - ex.returnedTotal - ex.receivedAfn);
        if (amount > due + 0.001) throw new AppError("err.amount");
        await t.update(s.exportOrders).set({ receivedAfn: r2(ex.receivedAfn + amount) }).where(eq(s.exportOrders.id, exportId));
      }
      const docNo = await nextDoc(t, kind === "receipt" ? "RCV" : "PAY", date);
      const [p] = await t
        .insert(s.payments)
        .values({ docNo, idemKey: idem, date, kind, partyId, amount, account, saleId, exportId, method: v.method || null, note: v.note || null, createdBy: u.name })
        .returning();
      const code = party.type === "customer" || party.type === "foreign_buyer" ? A.ar : party.type === "exchanger" ? A.exch : A.ap;
      const L: Line[] =
        kind === "receipt"
          ? [{ code: payCode(account), debit: amount }, { code, credit: amount, partyId }]
          : [{ code, debit: amount, partyId }, { code: payCode(account), credit: amount }];
      await post(t, { date, memo: `${kind === "receipt" ? "Receipt" : "Payment"} ${docNo}`, refType: "payment", refId: p.id, by: u.name, lines: L });
      return { id: p.id, docNo };
    }),
  );
}

export async function cancelPayment(id: number) {
  return guarded("parties", "payment.cancel", async (u) =>
    db.transaction(async (t) => {
      const [p] = await t.select().from(s.payments).where(eq(s.payments.id, id)).for("update");
      if (!p || p.status !== "active") throw new AppError("err.notFound");
      if (p.saleId) {
        const [sale] = await t.select().from(s.sales).where(eq(s.sales.id, p.saleId));
        if (sale) await t.update(s.sales).set({ paid: r2(Math.max(0, sale.paid - p.amount)) }).where(eq(s.sales.id, sale.id));
      }
      if (p.exportId) {
        const [ex] = await t.select().from(s.exportOrders).where(eq(s.exportOrders.id, p.exportId));
        if (ex) await t.update(s.exportOrders).set({ receivedAfn: r2(Math.max(0, ex.receivedAfn - p.amount)) }).where(eq(s.exportOrders.id, ex.id));
      }
      await reverse(t, "payment", id, u.name, today());
      await t.update(s.payments).set({ status: "cancelled" }).where(eq(s.payments.id, id));
      return { id };
    }),
  );
}

/* ───────── stock adjustments ───────── */
export async function adjustStock(v: V) {
  return guarded("warehouse", "stock.adjust", async (u) =>
    db.transaction(async (t) => {
      const [lot] = await t.select().from(s.purchaseItems).where(eq(s.purchaseItems.id, Number(required(nid(v.lotId))))).for("update");
      if (!lot || !lot.received) throw new AppError("err.notFound");
      const qty = r4(num(v.qty));
      if (qty <= 0) throw new AppError("err.amount");
      const dir = v.direction === "in" ? "in" : "out";
      const reason = String(required(v.reason));
      if (dir === "out" && qty > lot.remainingQty) throw new AppError("err.stock");
      const date = v.date || today();
      await t.update(s.purchaseItems).set({ remainingQty: r4(lot.remainingQty + (dir === "in" ? qty : -qty)) }).where(eq(s.purchaseItems.id, lot.id));
      const [m] = await t
        .insert(s.stockMovements)
        .values({
          date, warehouseId: lot.warehouseId, productId: lot.productId, lotId: lot.id, type: dir === "in" ? "adjust_in" : "adjust_out",
          qty: dir === "in" ? qty : -qty, unitCost: lot.unitCost, reason, refType: "adjust", userName: u.name,
        })
        .returning();
      const value = r2(qty * lot.unitCost);
      await post(t, {
        date, memo: `Stock adjustment: ${reason}`, refType: "adjust", refId: m.id, by: u.name,
        lines: dir === "in" ? [{ code: A.inv, debit: value }, { code: A.invAdj, credit: value }] : [{ code: A.invAdj, debit: value }, { code: A.inv, credit: value }],
      });
      return { id: m.id };
    }),
  );
}

/** Move remaining qty of a lot to another warehouse (no P&L impact). */
export async function transferStock(v: V) {
  return guarded("warehouse", "stock.transfer", async (u) =>
    db.transaction(async (t) => {
      const [lot] = await t.select().from(s.purchaseItems).where(eq(s.purchaseItems.id, Number(required(nid(v.lotId))))).for("update");
      if (!lot || !lot.received) throw new AppError("err.notFound");
      const toWh = Number(required(nid(v.toWarehouseId)));
      if (toWh === lot.warehouseId) throw new AppError("err.generic");
      const [wh] = await t.select().from(s.warehouses).where(and(eq(s.warehouses.id, toWh), eq(s.warehouses.active, true)));
      if (!wh) throw new AppError("err.notFound");
      const qty = r4(num(v.qty));
      if (qty <= 0 || qty > lot.remainingQty + 0.0001) throw new AppError("err.stock");
      const date = v.date || today();
      let destLotId = lot.id;
      if (r4(qty) >= r4(lot.remainingQty)) {
        await t.update(s.purchaseItems).set({ warehouseId: toWh }).where(eq(s.purchaseItems.id, lot.id));
      } else {
        const share = lot.qty > 0 ? qty / lot.qty : 0;
        const [nw] = await t
          .insert(s.purchaseItems)
          .values({
            purchaseId: lot.purchaseId, productId: lot.productId, warehouseId: toWh, qty,
            unitPriceForeign: lot.unitPriceForeign, unitPriceAfn: lot.unitPriceAfn,
            goodsAfn: r2(lot.goodsAfn * share), freightRate: lot.freightRate, freightUnit: lot.freightUnit,
            freightAfn: r2(lot.freightAfn * share), otherAfn: r2(lot.otherAfn * share), feeShareAfn: r2(lot.feeShareAfn * share),
            allocatedAfn: r2(lot.allocatedAfn * share), totalCost: r2(lot.unitCost * qty), unitCost: lot.unitCost,
            remainingQty: qty, received: true, receivedAt: new Date(),
          })
          .returning();
        await t.update(s.purchaseItems).set({
          remainingQty: r4(lot.remainingQty - qty),
        }).where(eq(s.purchaseItems.id, lot.id));
        destLotId = nw.id;
      }
      await t.insert(s.stockMovements).values([
        {
          date, warehouseId: lot.warehouseId, productId: lot.productId, lotId: lot.id, type: "out", qty: -qty,
          unitCost: lot.unitCost, reason: "warehouse_transfer", refType: "transfer", refId: destLotId, userName: u.name,
        },
        {
          date, warehouseId: toWh, productId: lot.productId, lotId: destLotId, type: "in", qty,
          unitCost: lot.unitCost, reason: "warehouse_transfer", refType: "transfer", refId: destLotId, userName: u.name,
        },
      ]);
      return { id: destLotId };
    }),
  );
}
