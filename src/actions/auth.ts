"use server";
import { cookies } from "next/headers";
import { count, eq } from "drizzle-orm";
import { db } from "@/db";
import * as s from "@/db/schema";
import { AppError, SEED_ACCOUNTS } from "@/lib/ledger";
import { endSession, hashPassword, startSession, verifyPassword, audit, type Res } from "@/lib/server";
import { today } from "@/lib/fmt";

export async function setupAction(v: { name: string; username: string; password: string; biz: string }): Promise<Res<null>> {
  try {
    const [c] = await db.select({ n: count() }).from(s.users);
    if (c.n > 0) throw new AppError("err.setupDone");
    const username = (v.username || "").trim().toLowerCase();
    if (username.length < 3 || (v.password || "").length < 6 || !v.name?.trim()) throw new AppError("err.weakCreds");
    const uid = await db.transaction(async (t) => {
      const [u] = await t
        .insert(s.users)
        .values({ username, name: v.name.trim(), passwordHash: hashPassword(v.password), role: "admin" })
        .returning();
      await t.insert(s.accounts).values(SEED_ACCOUNTS.map(([code, name, nameEn, type]) => ({ code, name, nameEn, type })));
      await t.insert(s.currencies).values([
        { code: "AFN", name: "افغانی", symbol: "؋", isBase: true },
        { code: "IRT", name: "تومان", symbol: "T" },
        { code: "USD", name: "دالر", symbol: "$" },
        { code: "EUR", name: "یورو", symbol: "€" },
        { code: "AED", name: "درهم", symbol: "AED" },
        { code: "PKR", name: "روپیه پاکستانی", symbol: "Rs" },
        { code: "CNY", name: "یوان", symbol: "¥" },
      ]);
      await t.insert(s.warehouses).values({ name: "انبار اصلی", location: "", isMain: true });
      const ps = await t.insert(s.partners).values([{ name: "شریک اول" }, { name: "شریک دوم" }]).returning();
      const [set] = await t.insert(s.splitSets).values({ effectiveFrom: "2000-01-01", note: "initial" }).returning();
      await t.insert(s.splitItems).values([
        { setId: set.id, kind: "partner", partnerId: ps[0].id, label: ps[0].name, percent: 35 },
        { setId: set.id, kind: "partner", partnerId: ps[1].id, label: ps[1].name, percent: 35 },
        { setId: set.id, kind: "capital", label: "capital", percent: 20 },
        { setId: set.id, kind: "expense", label: "expense", percent: 5 },
        { setId: set.id, kind: "charity", label: "charity", percent: 5 },
      ]);
      await t.insert(s.settings).values([
        { key: "bizName", value: v.biz?.trim() || "" },
        { key: "invoiceFooter", value: "" },
        { key: "lastBackup", value: today() + "T00:00:00.000Z" },
      ]);
      return u.id;
    });
    await startSession(uid);
    await audit({ id: uid, name: v.name }, "setup");
    return { ok: true, data: null };
  } catch (e) {
    if (e instanceof AppError) return { ok: false, error: e.key };
    console.error(e);
    return { ok: false, error: "err.generic", detail: e instanceof Error ? e.message : "" };
  }
}

export async function loginAction(v: { username: string; password: string }): Promise<Res<null>> {
  const [u] = await db.select().from(s.users).where(eq(s.users.username, (v.username || "").trim().toLowerCase()));
  if (!u || !u.active || !verifyPassword(v.password || "", u.passwordHash)) {
    await new Promise((r) => setTimeout(r, 400));
    return { ok: false, error: "err.login" };
  }
  await startSession(u.id);
  await audit(u, "login");
  return { ok: true, data: null };
}

export async function logoutAction() {
  await endSession();
}

export async function setLangAction(lang: "fa" | "ps" | "en") {
  (await cookies()).set("lang", lang, { path: "/", maxAge: 60 * 60 * 24 * 365 });
}
