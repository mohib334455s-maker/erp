import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import crypto from "crypto";
import { cache } from "react";
import { and, eq, gt, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import * as s from "@/db/schema";
import { AppError, type Tx } from "./ledger";
import { canRead, canWrite, type Lang, type Mod } from "./fmt";
import { DICT } from "./dict";
import { isFrontendOnly, PREVIEW_SETTINGS, PREVIEW_USER } from "./frontend-only";

export type User = { id: number; username: string; name: string; role: string };
export type Res<T = unknown> = { ok: true; data: T } | { ok: false; error: string; detail?: string };

/* ───────── passwords & sessions ───────── */
export function hashPassword(pw: string) {
  const salt = crypto.randomBytes(16).toString("hex");
  const h = crypto.scryptSync(pw, salt, 64).toString("hex");
  return `scrypt$${salt}$${h}`;
}
export function verifyPassword(pw: string, stored: string) {
  const [, salt, h] = stored.split("$");
  if (!salt || !h) return false;
  const c = crypto.scryptSync(pw, salt, 64);
  const b = Buffer.from(h, "hex");
  return b.length === c.length && crypto.timingSafeEqual(b, c);
}
const sha = (t: string) => crypto.createHash("sha256").update(t).digest("hex");

export async function startSession(userId: number) {
  if (isFrontendOnly()) return;
  const token = crypto.randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 24 * 14);
  await db.insert(s.sessions).values({ id: sha(token), userId, expiresAt });
  (await cookies()).set("sid", token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
    secure: process.env.COOKIE_SECURE === "true" || (!!process.env.VERCEL && process.env.COOKIE_SECURE !== "false"),
  });
}
export async function endSession() {
  if (isFrontendOnly()) {
    (await cookies()).delete("sid");
    return;
  }
  const jar = await cookies();
  const t = jar.get("sid")?.value;
  if (t) await db.delete(s.sessions).where(eq(s.sessions.id, sha(t)));
  jar.delete("sid");
}

export const getUser = cache(async (): Promise<User | null> => {
  if (isFrontendOnly()) return PREVIEW_USER;
  const t = (await cookies()).get("sid")?.value;
  if (!t) return null;
  const r = await db
    .select({ id: s.users.id, username: s.users.username, name: s.users.name, role: s.users.role })
    .from(s.sessions)
    .innerJoin(s.users, eq(s.users.id, s.sessions.userId))
    .where(and(eq(s.sessions.id, sha(t)), gt(s.sessions.expiresAt, new Date()), eq(s.users.active, true)))
    .limit(1);
  return r[0] ?? null;
});

export async function requireUser() {
  const u = await getUser();
  if (!u) redirect("/login");
  return u;
}
// page guard
export async function guard(mod: Mod) {
  const u = await requireUser();
  if (!canRead(u.role, mod)) redirect("/");
  return { user: u, write: canWrite(u.role, mod) };
}

/* ───────── language ───────── */
export async function getLang(): Promise<Lang> {
  const v = (await cookies()).get("lang")?.value;
  if (v === "en" || v === "ps") return v;
  return "fa";
}
export function makeT(lang: Lang) {
  const i = lang === "en" ? 2 : lang === "ps" ? 1 : 0;
  return (k: string) => DICT[k]?.[i] ?? DICT[k]?.[0] ?? k;
}
export async function getT() {
  const lang = await getLang();
  return { t: makeT(lang), lang };
}

/* ───────── guarded actions ───────── */
export async function audit(u: { id: number; name: string } | null, action: string, detail?: unknown) {
  if (isFrontendOnly()) return;
  await db.insert(s.auditLog).values({
    userId: u?.id ?? null, userName: u?.name ?? null, action, details: detail === undefined ? null : JSON.stringify(detail).slice(0, 2000),
  });
}

export async function guarded<T>(mod: Mod, action: string, fn: (u: User) => Promise<T>): Promise<Res<T>> {
  try {
    const u = await getUser();
    if (!u) throw new AppError("err.auth");
    if (!canWrite(u.role, mod)) throw new AppError("err.denied");
    const data = await fn(u);
    await audit(u, action, data);
    revalidatePath("/", "layout");
    return { ok: true, data };
  } catch (e) {
    if (e instanceof AppError) return { ok: false, error: e.key, detail: e.detail };
    const msg = e instanceof Error ? e.message : String(e);
    if (/unique|duplicate/i.test(msg)) return { ok: false, error: "err.duplicate", detail: msg.slice(0, 160) };
    console.error(e);
    return { ok: false, error: "err.generic", detail: msg.slice(0, 200) };
  }
}

export async function tx<T>(fn: (t: Tx) => Promise<T>) {
  const max = 3;
  for (let attempt = 0; attempt < max; attempt++) {
    try {
      return await db.transaction(fn);
    } catch (e: unknown) {
      const code = (e as { code?: string })?.code;
      if (code === "40001" && attempt < max - 1) continue;
      throw e;
    }
  }
  throw new Error("tx: unreachable");
}

/* ───────── query helpers ───────── */
export async function q<T = Record<string, any>>(query: SQL): Promise<T[]> {
  if (isFrontendOnly()) return [];
  const r = await db.execute(query);
  return r.rows as T[];
}
export const rawSql = sql;

export async function getSettings() {
  if (isFrontendOnly()) return { ...PREVIEW_SETTINGS };
  const rows = await db.select().from(s.settings);
  return Object.fromEntries(rows.map((r) => [r.key, r.value])) as Record<string, string>;
}

export async function latestRate(currency: string, onDate?: string) {
  if (currency === "AFN") return 1;
  const d = onDate ?? new Date().toISOString().slice(0, 10);
  const r = await q<{ rate: number }>(
    sql`select rate from exchange_rates where currency=${currency} and effective_date<=${d} order by effective_date desc, id desc limit 1`,
  );
  return r[0]?.rate ?? 0;
}

export function required<T>(v: T | null | undefined, key = "err.required"): T {
  if (v === null || v === undefined || (typeof v === "string" && !v.trim())) throw new AppError(key);
  return v;
}
export const num = (v: unknown) => {
  const n = Number(v);
  return isFinite(n) ? n : 0;
};
export const nid = (v: unknown): number | null => {
  const n = Number(v);
  return v === "" || v === null || v === undefined || !isFinite(n) || n <= 0 ? null : n;
};
