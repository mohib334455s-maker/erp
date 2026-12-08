import { config } from "dotenv";
import { resolve } from "path";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

config({ path: resolve(process.cwd(), ".env") });

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error("DATABASE_URL is required");
    process.exit(1);
  }
  const pool = new Pool({ connectionString: url });
  const db = drizzle(pool);
  await migrate(db, { migrationsFolder: resolve(process.cwd(), "drizzle") });
  await pool.end();
  console.log("db-migrate: ok");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});