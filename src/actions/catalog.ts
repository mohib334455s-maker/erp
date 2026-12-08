"use server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import * as s from "@/db/schema";
import { AppError, nextDoc } from "@/lib/ledger";
import { guarded, hashPassword, nid, num, required } from "@/lib/server";
import { ROLES } from "@/lib/fmt";

type V = Record<string, any>;

export async function saveProduct(v: V) {
  return guarded("products", "product.save", async () => {
    const name = String(required(v.name)).trim();
    return db.transaction(async (t) => {
      let categoryId = nid(v.categoryId);
      if (v.newCategory?.trim()) {
        const nm = v.newCategory.trim();
        const ex = await t.select().from(s.categories).where(eq(s.categories.name, nm));
        categoryId = ex[0]?.id ?? (await t.insert(s.categories).values({ name: nm }).returning())[0].id;
      }
      const data = {
        name, categoryId, unit: v.unit || "piece", description: v.description || null,
        image: v.image || null, barcode: v.barcode?.trim() || null, sellPrice: num(v.sellPrice),
        minStock: num(v.minStock),
      };
      if (nid(v.id)) {
        await t.update(s.products).set({ ...data, code: String(required(v.code)).trim(), active: v.active !== false && v.active !== "false" }).where(eq(s.products.id, Number(v.id)));
        return { id: Number(v.id) };
      }
      const code = v.code?.trim() || (await nextDoc(t, "ITM"));
      const [p] = await t.insert(s.products).values({ ...data, code }).returning();
      return { id: p.id };
    });
  });
}

export async function deactivateProduct(id: number) {
  return guarded("products", "product.deactivate", async () => {
    await db.update(s.products).set({ active: false }).where(eq(s.products.id, id));
    return { id };
  });
}

export async function deactivateParty(id: number) {
  return guarded("parties", "party.deactivate", async () => {
    await db.update(s.parties).set({ active: false }).where(eq(s.parties.id, id));
    return { id };
  });
}

export async function saveParty(v: V) {
  return guarded("parties", "party.save", async () => {
    const name = String(required(v.name)).trim();
    const data = {
      type: v.type || "customer", name, phone: v.phone || null, address: v.address || null,
      country: v.country || null, notes: v.notes || null, image: v.image || null,
      creditLimit: Math.max(0, num(v.creditLimit)),
    };
    if (nid(v.id)) {
      await db.update(s.parties).set({ ...data, active: v.active !== false && v.active !== "false" }).where(eq(s.parties.id, Number(v.id)));
      return { id: Number(v.id) };
    }
    const [p] = await db.insert(s.parties).values(data).returning();
    return { id: p.id };
  });
}

export async function addFreightRate(v: V) {
  return guarded("settings", "freight.add", async () => {
    const productId = Number(required(nid(v.productId)));
    const rate = num(v.rate);
    if (rate < 0) throw new AppError("err.amount");
    const [r] = await db
      .insert(s.freightRates)
      .values({
        productId, rate, unit: v.unit || "per_unit", weightKg: num(v.weightKg) || 1, otherCost: num(v.otherCost),
        effectiveFrom: required(v.effectiveFrom), note: v.note || null,
      })
      .returning();
    return { id: r.id };
  });
}

export async function addRate(v: V) {
  return guarded("settings", "rate.add", async () => {
    const rate = num(v.rate);
    if (rate <= 0) throw new AppError("err.amount");
    const [r] = await db
      .insert(s.exchangeRates)
      .values({ currency: required(v.currency), rate, effectiveDate: required(v.effectiveDate), note: v.note || null })
      .returning();
    return { id: r.id };
  });
}

export async function saveCurrency(v: V) {
  return guarded("settings", "currency.save", async () => {
    const code = String(required(v.code)).trim().toUpperCase();
    await db
      .insert(s.currencies)
      .values({ code, name: required(v.name), symbol: v.symbol || code })
      .onConflictDoUpdate({ target: s.currencies.code, set: { name: v.name, symbol: v.symbol || code } });
    return { code };
  });
}

export async function toggleCurrency(v: { code: string; active: boolean }) {
  const { code, active } = v;
  return guarded("settings", "currency.toggle", async () => {
    await db.update(s.currencies).set({ active }).where(and(eq(s.currencies.code, code), eq(s.currencies.isBase, false)));
    return { code };
  });
}

export async function saveSettings(v: V) {
  return guarded("settings", "settings.save", async () => {
    const keys = ["bizName", "bizPhone", "bizAddress", "bizTaxId", "invoiceHeader", "invoiceFooter", "invoiceNote", "paperSize", "showSignature", "locked_to", "date_calendar"];
    for (const k of keys) {
      if (v[k] === undefined) continue;
      await db
        .insert(s.settings)
        .values({ key: k, value: String(v[k] ?? "") })
        .onConflictDoUpdate({ target: s.settings.key, set: { value: String(v[k] ?? "") } });
    }
    return { saved: true };
  });
}

export async function lockPeriod(v: V) {
  return guarded("settings", "period.lock", async () => {
    const locked = String(v.locked_to || "").trim().slice(0, 10);
    await db
      .insert(s.settings)
      .values({ key: "locked_to", value: locked })
      .onConflictDoUpdate({ target: s.settings.key, set: { value: locked } });
    return { locked_to: locked };
  });
}

export async function restoreBackup(v: V) {
  return guarded("settings", "backup.restore", async () => {
    const { restoreFromFile } = await import("@/lib/backup");
    return restoreFromFile(String(required(v.fileName)));
  });
}

export async function saveWarehouse(v: V) {
  return guarded("settings", "warehouse.save", async () => {
    const name = String(required(v.name)).trim();
    if (nid(v.id)) {
      await db.update(s.warehouses).set({ name, location: v.location || null }).where(eq(s.warehouses.id, Number(v.id)));
      return { id: Number(v.id) };
    }
    const [w] = await db.insert(s.warehouses).values({ name, location: v.location || null }).returning();
    return { id: w.id };
  });
}

export async function saveUser(v: V) {
  return guarded("users", "user.save", async (me) => {
    const role = ROLES.includes(v.role) ? v.role : "viewer";
    if (nid(v.id)) {
      const id = Number(v.id);
      if (id === me.id && (role !== "admin" || v.active === "false" || v.active === false)) throw new AppError("err.selfLock");
      const set: Record<string, unknown> = { name: required(v.name), role, active: !(v.active === "false" || v.active === false) };
      if (v.password) {
        if (String(v.password).length < 6) throw new AppError("err.weakCreds");
        set.passwordHash = hashPassword(v.password);
      }
      await db.update(s.users).set(set).where(eq(s.users.id, id));
      return { id };
    }
    const username = String(required(v.username)).trim().toLowerCase();
    if (username.length < 3 || String(v.password || "").length < 6) throw new AppError("err.weakCreds");
    const [u] = await db
      .insert(s.users)
      .values({ username, name: required(v.name), passwordHash: hashPassword(v.password), role })
      .returning();
    return { id: u.id };
  });
}
