import { config } from "dotenv";
import { resolve } from "path";

config({ path: resolve(process.cwd(), ".env") });

const N = 10;
const TRANSIT = 3;
const BY = "نمایشی";

const FIRST = ["احمد", "محمد", "کریم", "نبی", "عبدالله", "فرید", "وحید", "نادر", "یوسف", "حامد", "سمیع", "جلال", "رهام", "سهیل", "کامران", "شهاب", "بهرام", "داود", "عثمان", "زکریا", "ایوب", "سلیمان"];
const LAST = ["احمدی", "کریمی", "محمدی", "حسینی", "رحیمی", "نوری", "صالحی", "قاسمی", "بارکزی", "پوپلزۍ", "احمدزی", "درانی", "غزنوی", "هراتی", "بلخی", "قندهاری", "جلالزی", "ستانکزی", "اسحاقزی", "علی‌زی", "خروټي", "مهمند"];
const CITIES = ["کابل", "هرات", "مزار", "قندهار", "جلال‌آباد", "غزنی", "بلخ", "خوست"];
const COUNTRIES = ["چین", "پاکستان", "ایران", "امارات", "ترکیه", "هند"];
const GOODS: [string, string][] = [
  ["برنج باسماتی", "bag"], ["روغن نباتی", "carton"], ["چای سبز", "kg"], ["شکر سفید", "bag"], ["آرد گندم", "bag"],
  ["نخود", "bag"], ["لوبیا", "bag"], ["روغن زیتون", "liter"], ["مصالحه", "kg"], ["شیر خشک", "carton"],
  ["صابون", "carton"], ["پارچه پنبه", "meter"], ["پارچه حریر", "meter"], ["کفش مردانه", "piece"], ["کفش زنانه", "piece"],
  ["موبایل ساده", "piece"], ["چارجر", "piece"], ["لامپ LED", "piece"], ["رنگ روغنی", "liter"], ["سیمان", "bag"],
  ["میخ و پیچ", "kg"], ["لوله پلاستیکی", "meter"],
];
const CATS = ["خوراکه", "نوشیدنی و روغن", "پارچه و پوشاک", "برقی", "ساختمانی"];

function day(back: number) {
  const d = new Date();
  d.setDate(d.getDate() - back);
  return d.toISOString().slice(0, 10);
}

async function main() {
  const { db } = await import("../src/db");
  const s = await import("../src/db/schema");
  const { eq, sql } = await import("drizzle-orm");
  const { A, CAT_ACCOUNT, consumeFifo, exchangeLines, nextDoc, payCode, post, receivePurchase } = await import("../src/lib/ledger");
  const { r2, r4 } = await import("../src/lib/fmt");

  await db.execute(sql`alter table parties add column if not exists image text`);

  const force = process.env.DEMO_FORCE === "1" || process.argv.includes("--force");
  const [flag] = await db.select().from(s.settings).where(eq(s.settings.key, "demo_pack"));
  if (flag && !force) {
    console.log("demo already loaded (use DEMO_FORCE=1 or --force to reload)");
    process.exit(0);
  }
  if (force && flag) {
    const { clearDemoData } = await import("./demo-clear");
    await clearDemoData();
  }
  const [wh] = await db.select().from(s.warehouses).where(eq(s.warehouses.isMain, true));
  if (!wh) throw new Error("انبار اصلی نیست؛ اول وارد سیستم شوید و راه‌اندازی را تمام کنید.");
  const accs = await db.select().from(s.accounts);
  if (!accs.length) throw new Error("حساب‌ها ساخته نشده‌اند.");

  let usd = (await db.select().from(s.currencies).where(eq(s.currencies.code, "USD")))[0];
  if (!usd) {
    await db.insert(s.currencies).values({ code: "USD", name: "دالر", symbol: "$", isBase: false, active: true });
  }
  const [rateRow] = await db.select().from(s.exchangeRates).where(eq(s.exchangeRates.currency, "USD"));
  const usdRate = rateRow?.rate || 70;
  if (!rateRow) {
    await db.insert(s.exchangeRates).values({ currency: "USD", rate: 70, effectiveDate: day(120), note: "نمایشی" });
  }

  await db.transaction(async (t) => {
    const catIds: number[] = [];
    for (const name of CATS) {
      const ex = await t.select().from(s.categories).where(eq(s.categories.name, name));
      catIds.push(ex[0]?.id ?? (await t.insert(s.categories).values({ name }).returning())[0].id);
    }
    const productIds: number[] = [];
    for (let i = 0; i < N; i++) {
      const [g, unit] = GOODS[i];
      const [p] = await t.insert(s.products).values({
        code: `DM-${String(i + 1).padStart(3, "0")}`,
        name: g,
        categoryId: catIds[i % catIds.length],
        unit,
        description: "قلم نمایشی",
        minStock: i % 5 === 0 ? 8 : 0,
      }).returning();
      productIds.push(p.id);
    }

    async function people(type: string, nameOf: (i: number) => string, country?: (i: number) => string) {
      const ids: number[] = [];
      for (let i = 0; i < N; i++) {
        const [p] = await t.insert(s.parties).values({
          type, name: nameOf(i), phone: `070${String(1000000 + i * 17).slice(0, 7)}`,
          address: CITIES[i % CITIES.length], country: country ? country(i) : "افغانستان", notes: "نمایشی",
        }).returning();
        ids.push(p.id);
      }
      return ids;
    }
    const customers = await people("customer", (i) => `${FIRST[i]} ${LAST[i]}`);
    const suppliers = await people("supplier", (i) => `تجارت‌خانه ${LAST[i]}`, (i) => COUNTRIES[i % COUNTRIES.length]);
    const exchangers = await people("exchanger", (i) => `صرافی ${FIRST[i]}`);
    const buyers = await people("foreign_buyer", (i) => `${LAST[i]} Trading`, () => "امارات");

    const costs: number[] = [];
    for (let i = 0; i < N; i++) {
      const date = day(80 - i);
      const foreign = i % 2 === 0;
      const currency = foreign ? "USD" : "AFN";
      const rate = foreign ? usdRate : 1;
      const qty = 60;
      const price = foreign ? r2(2 + (i % 6) * 0.5) : r2(180 + i * 12);
      const goods = r2(qty * price * rate);
      const unitCost = r4(goods / qty);
      costs.push(unitCost);
      const shipNo = await nextDoc(t, "SHP", date);
      const [sh] = await t.insert(s.shipments).values({
        no: shipNo, country: COUNTRIES[i % COUNTRIES.length], supplierId: suppliers[i],
        purchaseDate: date, shipDate: date, arriveDate: day(70 - i), status: "delivered", notes: "نمایشی",
      }).returning();
      await t.insert(s.shipmentHistory).values({ shipmentId: sh.id, status: "delivered", note: "نمایشی", userName: BY });
      const docNo = await nextDoc(t, "PUR", date);
      const [pur] = await t.insert(s.purchases).values({
        docNo, idemKey: `demo-pur-${i}`, shipmentId: sh.id, supplierId: suppliers[i],
        country: COUNTRIES[i % COUNTRIES.length], date, currency, rate,
        totalForeign: r4(qty * price), goodsAfn: goods, totalAfn: goods,
        paymentStatus: "unpaid", shippingStatus: "arrived", notes: "نمایشی", createdBy: BY,
      }).returning();
      await t.insert(s.purchaseItems).values({
        purchaseId: pur.id, productId: productIds[i], warehouseId: wh.id, qty,
        unitPriceForeign: price, unitPriceAfn: r4(price * rate), goodsAfn: goods,
        totalCost: goods, unitCost, remainingQty: 0,
      });
      await post(t, {
        date, memo: `Purchase ${docNo}`, refType: "purchase", refId: pur.id, by: BY,
        lines: [
          { code: A.transit, debit: goods },
          { code: A.ap, credit: goods, partyId: suppliers[i] },
        ],
      });
      if (i < N - TRANSIT) await receivePurchase(t, pur.id, BY, date);
      else {
        await t.update(s.shipments).set({ status: "in_transit" }).where(eq(s.shipments.id, sh.id));
        await t.update(s.purchases).set({ shippingStatus: "in_transit" }).where(eq(s.purchases.id, pur.id));
      }
    }

    const stocked = N - TRANSIT;
    for (let i = 0; i < N; i++) {
      const pi = i % stocked;
      const date = day(24 - (i % 20));
      const qty = 4;
      const price = r2(costs[pi] * 1.35);
      const total = r2(qty * price);
      const credit = i % 3 === 0;
      const paid = credit ? r2(total / 2) : total;
      const docNo = await nextDoc(t, "SAL", date);
      const [sale] = await t.insert(s.sales).values({
        docNo, idemKey: `demo-sal-${i}`, customerId: customers[i], date,
        subtotal: total, discount: 0, total, paid, method: credit ? "credit" : "cash",
        payAccount: i % 2 ? "bank" : "cash", notes: "نمایشی", createdBy: BY,
      }).returning();
      const [it] = await t.insert(s.saleItems).values({
        saleId: sale.id, productId: productIds[pi], qty, unitPrice: price, lineTotal: total,
      }).returning();
      const cogs = await consumeFifo(t, { productId: productIds[pi], qty, refType: "sale", itemId: it.id, refId: sale.id, date, by: BY });
      await t.update(s.saleItems).set({ cogs }).where(eq(s.saleItems.id, it.id));
      await t.update(s.sales).set({ cogs, profit: r2(total - cogs) }).where(eq(s.sales.id, sale.id));
      await post(t, {
        date, memo: `Sale ${docNo}`, refType: "sale", refId: sale.id, by: BY,
        lines: [
          { code: A.ar, debit: total, partyId: customers[i] },
          { code: A.sales, credit: total },
          { code: payCode(i % 2 ? "bank" : "cash"), debit: paid },
          { code: A.ar, credit: paid, partyId: customers[i] },
          { code: A.cogs, debit: cogs },
          { code: A.inv, credit: cogs },
        ],
      });
    }

    for (let i = 0; i < N; i++) {
      const pi = i % stocked;
      const date = day(18 - (i % 14));
      const qty = 2;
      const foreignPrice = r2((costs[pi] * 1.5) / usdRate);
      const totalForeign = r2(qty * foreignPrice);
      const totalAfn = r2(totalForeign * usdRate);
      const docNo = await nextDoc(t, "EXP-O", date);
      const [ex] = await t.insert(s.exportOrders).values({
        docNo, idemKey: `demo-exp-${i}`, date, country: "امارات", buyerId: buyers[i],
        currency: "USD", rate: usdRate, totalForeign, totalAfn, receivedAfn: totalAfn,
        payAccount: "bank", shippingStatus: i % 3 === 0 ? "preparing" : i % 3 === 1 ? "shipped" : "arrived",
        notes: "نمایشی", createdBy: BY,
      }).returning();
      const [it] = await t.insert(s.exportItems).values({
        exportId: ex.id, productId: productIds[pi], qty, unitPriceForeign: foreignPrice, lineForeign: totalForeign,
      }).returning();
      const cogs = await consumeFifo(t, { productId: productIds[pi], qty, refType: "export", itemId: it.id, refId: ex.id, date, by: BY });
      await t.update(s.exportItems).set({ cogs }).where(eq(s.exportItems.id, it.id));
      await t.update(s.exportOrders).set({ cogs, profit: r2(totalAfn - cogs) }).where(eq(s.exportOrders.id, ex.id));
      await post(t, {
        date, memo: `Export ${docNo}`, refType: "export", refId: ex.id, by: BY,
        lines: [
          { code: A.ar, debit: totalAfn, partyId: buyers[i] },
          { code: A.exportRev, credit: totalAfn },
          { code: A.bank, debit: totalAfn },
          { code: A.ar, credit: totalAfn, partyId: buyers[i] },
          { code: A.cogs, debit: cogs },
          { code: A.inv, credit: cogs },
        ],
      });
    }

    const cats = Object.keys(CAT_ACCOUNT);
    for (let i = 0; i < N; i++) {
      const date = day(30 - i);
      const amount = r2(1200 + i * 90);
      const category = cats[i % cats.length];
      const docNo = await nextDoc(t, "EXP", date);
      const [e] = await t.insert(s.expenses).values({
        docNo, idemKey: `demo-expen-${i}`, date, category, scope: "general",
        vendorId: suppliers[i], description: `مصرف نمایشی ${i + 1}`, amount, paidAmount: amount,
        payAccount: i % 2 ? "bank" : "cash", createdBy: BY,
      }).returning();
      await post(t, {
        date, memo: `Expense ${docNo}`, refType: "expense", refId: e.id, by: BY,
        lines: [
          { code: CAT_ACCOUNT[category], debit: amount },
          { code: payCode(i % 2 ? "bank" : "cash"), credit: amount },
        ],
      });
    }

    for (let i = 0; i < N; i++) {
      const date = day(15 - (i % 12));
      const paid = r2(8000 + i * 250);
      const docNo = await nextDoc(t, "EXC", date);
      const [x] = await t.insert(s.exchangeTx).values({
        docNo, idemKey: `demo-exc-${i}`, date, exchangerId: exchangers[i], supplierId: suppliers[i],
        toCurrency: "USD", rate: usdRate, paidAfn: paid, feeAfn: r2(paid * 0.01),
        differenceAfn: 0, payAccount: "cash", notes: "نمایشی",
      }).returning();
      const fee = r2(paid * 0.01);
      await post(t, {
        date, memo: `Exchange ${docNo}`, refType: "exchange", refId: x.id, by: BY,
        lines: exchangeLines({ paid, fee, remitted: 0, rate: usdRate, exchangerId: exchangers[i], payAccount: "cash", feeCode: A.fee }),
      });
    }

    const partnerIds: number[] = [];
    for (let i = 0; i < N; i++) {
      const [p] = await t.insert(s.partners).values({
        name: `دمو-شریک ${i + 1}`,
        phone: `0799${String(10000 + i)}`,
        active: true,
      }).returning();
      partnerIds.push(p.id);
      const date = day(10 - (i % 8));
      const amount = r2(25000 + i * 1500);
      const docNo = await nextDoc(t, "PTN", date);
      await t.insert(s.partnerTx).values({
        docNo,
        idemKey: `demo-partner-${i}`,
        date,
        partnerId: p.id,
        kind: "capital_in",
        amount,
        account: i % 2 ? "bank" : "cash",
        note: "سرمایه نمایشی",
      });
    }

    await t.insert(s.settings).values({ key: "demo_pack", value: "1" });
  });

  console.log("demo loaded:", N, "each in products, parties, purchases, sales, exports, expenses, exchange, partners;", TRANSIT, "shipments in transit");
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
