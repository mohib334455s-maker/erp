/**
 * One-time: mark migrations as applied when the DB was created via `db:push`
 * and already matches schema.ts (no DDL from 0000_baseline should run).
 *
 * Usage: tsx scripts/db-stamp-baseline.ts [--all]
 *   default: stamps 0000_baseline only
 *   --all: stamps 0000 + 0001 (constraints/indexes not applied — run migrate after if needed)
 */
import { config } from "dotenv";
import { resolve } from "path";
import { readFileSync } from "fs";
import { createHash } from "crypto";
import { Pool } from "pg";

config({ path: resolve(process.cwd(), ".env") });

const journal = JSON.parse(
  readFileSync(resolve(process.cwd(), "drizzle/meta/_journal.json"), "utf8"),
) as { entries: { tag: string; when: number }[] };

function hashFile(rel: string) {
  const body = readFileSync(resolve(process.cwd(), rel), "utf8");
  return createHash("sha256").update(body).digest("hex");
}

async function main() {
  const all = process.argv.includes("--all");
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error("DATABASE_URL is required");
    process.exit(1);
  }
  const pool = new Pool({ connectionString: url });
  await pool.query(`CREATE SCHEMA IF NOT EXISTS drizzle`);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS drizzle.__drizzle_migrations (
      id SERIAL PRIMARY KEY,
      hash text NOT NULL,
      created_at bigint
    )
  `);
  const tags = all ? journal.entries.map((e) => e.tag) : ["0000_baseline"];
  for (const tag of tags) {
    const entry = journal.entries.find((e) => e.tag === tag);
    if (!entry) throw new Error(`unknown tag ${tag}`);
    const file = `drizzle/${tag}.sql`;
    const h = hashFile(file);
    const exists = await pool.query(`SELECT 1 FROM drizzle.__drizzle_migrations WHERE hash = $1`, [h]);
    if (exists.rowCount) {
      console.log(`skip (already stamped): ${tag}`);
      continue;
    }
    await pool.query(`INSERT INTO drizzle.__drizzle_migrations (hash, created_at) VALUES ($1, $2)`, [
      h,
      entry.when,
    ]);
    console.log(`stamped: ${tag}`);
  }
  await pool.end();
  console.log("db-stamp-baseline: ok");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});