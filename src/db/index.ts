import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool, types } from "pg";
import { poolConfigForUrl, resolveDatabaseUrl } from "@/lib/database-url";

// numeric -> number, int8 -> number, date -> plain string (YYYY-MM-DD)
types.setTypeParser(1700, (v: string) => parseFloat(v));
types.setTypeParser(20, (v: string) => parseInt(v, 10));
types.setTypeParser(1082, (v: string) => v);

export type AppDb = NodePgDatabase;

const globalForDb = globalThis as typeof globalThis & {
  __arenaNextJsPostgresqlPool?: Pool;
  __arenaNextJsPostgresqlDb?: AppDb;
};

function requireDatabaseUrl(): string {
  const databaseUrl = resolveDatabaseUrl();
  if (!databaseUrl) {
    throw new Error("DATABASE_URL or POSTGRES_URL is required");
  }
  return databaseUrl;
}

function getPool(): Pool {
  if (!globalForDb.__arenaNextJsPostgresqlPool) {
    const url = requireDatabaseUrl();
    globalForDb.__arenaNextJsPostgresqlPool = new Pool(poolConfigForUrl(url));
  }
  return globalForDb.__arenaNextJsPostgresqlPool;
}

function getDrizzle(): AppDb {
  if (!globalForDb.__arenaNextJsPostgresqlDb) {
    globalForDb.__arenaNextJsPostgresqlDb = drizzle(getPool());
  }
  return globalForDb.__arenaNextJsPostgresqlDb;
}

/** Lazy DB handle — safe to import during `next build` (connects only on first query). */
export const db = new Proxy({} as AppDb, {
  get(_target, prop) {
    const instance = getDrizzle();
    const value = Reflect.get(instance, prop, instance) as unknown;
    return typeof value === "function" ? (value as (...a: unknown[]) => unknown).bind(instance) : value;
  },
});

export const pool = new Proxy({} as Pool, {
  get(_target, prop) {
    const instance = getPool();
    const value = (instance as unknown as Record<string | symbol, unknown>)[prop];
    return typeof value === "function" ? (value as (...a: unknown[]) => unknown).bind(instance) : value;
  },
});