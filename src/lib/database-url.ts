import type { PoolConfig } from "pg";

const URL_KEYS = [
  "DATABASE_URL",
  "POSTGRES_URL",
  "POSTGRES_URL_NON_POOLING",
  "POSTGRES_PRISMA_URL",
] as const;

/** First non-empty Postgres URL (Vercel Postgres often sets POSTGRES_URL only). */
export function resolveDatabaseUrl(): string | undefined {
  for (const key of URL_KEYS) {
    const v = process.env[key]?.trim();
    if (v) return v;
  }
  return undefined;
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