import type { PoolConfig } from "pg";

/** Pooled URL for runtime (Neon / Vercel). */
const RUNTIME_URL_KEYS = [
  "DATABASE_URL",
  "POSTGRES_URL",
  "POSTGRES_PRISMA_URL",
] as const;

/** Direct connection — required for Drizzle migrations (pgBouncer pooled URLs can fail on DDL). */
const MIGRATE_URL_KEYS = [
  "DATABASE_URL_UNPOOLED",
  "POSTGRES_URL_NON_POOLING",
  "DATABASE_URL",
  "POSTGRES_URL",
] as const;

function firstEnv(keys: readonly string[]): string | undefined {
  for (const key of keys) {
    const v = process.env[key]?.trim();
    if (v) return v;
  }
  return undefined;
}

/** App queries at runtime (prefer pooled). */
export function resolveDatabaseUrl(): string | undefined {
  return firstEnv(RUNTIME_URL_KEYS);
}

/** Migrations and one-off scripts (prefer unpooled Neon URL). */
export function resolveMigrateDatabaseUrl(): string | undefined {
  return firstEnv(MIGRATE_URL_KEYS);
}

export function poolConfigForUrl(url: string): PoolConfig {
  const cloud = /neon\.|supabase\.|vercel-storage|\.rds\.|sslmode=require/i.test(url);
  return {
    connectionString: url,
    max: process.env.VERCEL ? 8 : 20,
    idleTimeoutMillis: 15_000,
    connectionTimeoutMillis: 15_000,
    ...(cloud ? { ssl: { rejectUnauthorized: false } } : {}),
  };
}