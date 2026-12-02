import fs from "fs";
import path from "path";
import { getTableName, is, sql } from "drizzle-orm";
import { PgTable } from "drizzle-orm/pg-core";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { AppError } from "@/lib/ledger";

const TABLE_ORDER = [
  "users",
  "settings",
  "counters",
  "audit_log",
  "currencies",
  "exchange_rates",
  "parties",
  "categories",
  "warehouses",
  "products",
  "freight_rates",
  "accounts",
  "shipments",
  "shipment_history",
  "purchases",
  "purchase_items",
  "exchange_tx",
  "expenses",
  "expense_allocs",
  "sales",
  "sale_items",
  "consumptions",
  "sale_returns",
  "sale_return_items",
  "export_orders",
  "export_items",
  "export_returns",
  "export_return_items",
  "stock_movements",
  "journal_entries",
  "journal_lines",
  "payments",
  "partners",
  "partner_tx",
  "split_sets",
  "split_items",
  "distributions",
  "distribution_items",
];

function tables() {
  const map = new Map<string, PgTable>();
  for (const v of Object.values(schema)) {
    if (is(v, PgTable)) map.set(getTableName(v), v);
  }
  return map;
}

export async function dumpAll() {
  const out: Record<string, unknown[]> = {};
  for (const [name, table] of tables()) {
    if (name === "sessions") continue;
    out[name] = await db.select().from(table);
  }
  return { version: 1, createdAt: new Date().toISOString(), tables: out };
}

export async function restoreAll(payload: { version?: number; tables?: Record<string, unknown[]> }) {
  if (!payload?.tables || typeof payload.tables !== "object") throw new AppError("err.backupInvalid");
  const map = tables();
  const names = TABLE_ORDER.filter((n) => map.has(n));
  await db.transaction(async (tx) => {
    await tx.execute(sql.raw(`TRUNCATE ${[...names, "sessions"].map((n) => `"${n}"`).join(", ")} RESTART IDENTITY CASCADE`));
    for (const name of names) {
      const rows = payload.tables![name];
      if (!Array.isArray(rows) || !rows.length) continue;
      const table = map.get(name)!;
      const chunk = 200;
      for (let i = 0; i < rows.length; i += chunk) {
        await tx.insert(table).values(rows.slice(i, i + chunk) as any);
      }
    }
  });
}

export async function restoreFromFile(fileName: string) {
  const safe = path.basename(fileName);
  if (!/^backup-[\w.-]+\.json$/.test(safe)) throw new AppError("err.backupInvalid");
  const file = path.join(process.cwd(), "backups", safe);
  if (!fs.existsSync(file)) throw new AppError("err.notFound");
  const data = JSON.parse(fs.readFileSync(file, "utf8"));
  await restoreAll(data);
  return { name: safe };
}

let running = false;
export async function autoBackup() {
  if (running) return;
  running = true;
  try {
    const dir = path.join(process.cwd(), "backups");
    fs.mkdirSync(dir, { recursive: true });
    const name = `backup-${new Date().toISOString().slice(0, 10)}.json`;
    const file = path.join(dir, name);
    if (fs.existsSync(file)) return;
    fs.writeFileSync(file, JSON.stringify(await dumpAll()));
    const files = fs.readdirSync(dir).filter((f) => f.startsWith("backup-")).sort();
    for (const f of files.slice(0, Math.max(0, files.length - 14))) fs.unlinkSync(path.join(dir, f));
  } catch (e) {
    console.error("auto backup failed", e);
  } finally {
    running = false;
  }
}

export function listBackups() {
  try {
    const dir = path.join(process.cwd(), "backups");
    return fs.readdirSync(dir).filter((f) => f.startsWith("backup-")).sort().reverse().map((f) => ({
      name: f, size: fs.statSync(path.join(dir, f)).size,
    }));
  } catch {
    return [];
  }
}
