import { config } from "dotenv";
import { resolve } from "path";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { poolConfigForUrl, resolveMigrateDatabaseUrl } from "../src/lib/database-url";

config({ path: resolve(process.cwd(), ".env") });

async function main() {
  const url = resolveMigrateDatabaseUrl();
  if (!url) {
    console.error("DATABASE_URL or POSTGRES_URL is required");
    process.exit(1);
  }
  process.env.DATABASE_URL = url;
  const pool = new Pool(poolConfigForUrl(url));
  const db = drizzle(pool);
  await migrate(db, { migrationsFolder: resolve(process.cwd(), "drizzle") });
  await pool.end();
  console.log("db-migrate: ok");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});