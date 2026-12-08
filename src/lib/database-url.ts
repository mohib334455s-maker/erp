import type { PoolConfig } from "pg";

/** Pooled URL for runtime (Neon / Vercel). */
const RUNTIME_URL_KEYS = [
  "DATABASE_URL",
  "POSTGRES_URL",
  "POSTGRES_PRISMA_URL",
  "NEON_DATABASE_URL",
] as const;

/** Direct connection — required for Drizzle migrations (pgBouncer pooled URLs can fail on DDL). */
const MIGRATE_URL_KEYS = [
  "DATABASE_URL_UNPOOLED",
  "POSTGRES_URL_NON_POOLING",
  "DATABASE_URL",
  "POSTGRES_URL",
  "NEON_DATABASE_URL",
] as const;

/** For /api/health — which env keys exist (no secret values). */
export const DATABASE_ENV_KEYS = [
  "DATABASE_URL",
  "DATABASE_URL_UNPOOLED",
  "POSTGRES_URL",
  "POSTGRES_URL_NON_POOLING",
  "POSTGRES_PRISMA_URL",
  "NEON_DATABASE_URL",
  "PGHOST",
  "PGHOST_UNPOOLED",
  "PGUSER",
  "PGPASSWORD",
  "PGDATABASE",
  "POSTGRES_HOST",
  "POSTGRES_USER",
  "POSTGRES_PASSWORD",
  "POSTGRES_DATABASE",
  "FRONTEND_ONLY",
] as const;

function firstEnv(keys: readonly string[]): string | undefined {
  for (const key of keys) {
    const v = process.env[key]?.trim();
    if (v) return v;
  }
  return undefined;
}

function buildUrlFromParts(unpooled: boolean): string | undefined {
  const host = unpooled
    ? process.env.PGHOST_UNPOOLED?.trim() || process.env.POSTGRES_HOST?.trim()
    : process.env.PGHOST?.trim() || process.env.POSTGRES_HOST?.trim();
  const user = process.env.PGUSER?.trim() || process.env.POSTGRES_USER?.trim();
  const password = process.env.PGPASSWORD?.trim() || process.env.POSTGRES_PASSWORD?.trim();
  const database = process.env.PGDATABASE?.trim() || process.env.POSTGRES_DATABASE?.trim();
  if (!host || !user || !password || !database) return undefined;
  const ssl = process.env.VERCEL || /neon\.|sslmode=require/i.test(host) ? "?sslmode=require" : "";
  return `postgresql://${encodeURIComponent(user)}:${encodeURIComponent(password)}@${host}/${database}${ssl}`;
}

/** App queries at runtime (prefer pooled). */
export function resolveDatabaseUrl(): string | undefined {
  return firstEnv(RUNTIME_URL_KEYS) ?? buildUrlFromParts(false);
}

/** Migrations and one-off scripts (prefer unpooled Neon URL). */
export function resolveMigrateDatabaseUrl(): string | undefined {
  return firstEnv(MIGRATE_URL_KEYS) ?? buildUrlFromParts(true) ?? resolveDatabaseUrl();
}

export function databaseEnvPresent(): Record<string, boolean> {
  return Object.fromEntries(
    DATABASE_ENV_KEYS.map((k) => [k, !!(process.env[k]?.trim())]),
  );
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